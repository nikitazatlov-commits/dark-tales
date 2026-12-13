import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { JsonRpcProvider, ContractFactory, ZeroAddress } from 'ethers';
import { compileContract } from '../scripts/compile.mjs';
import { root } from '../scripts/compile.mjs';

const collectionURI = 'https://example.test/collection.json';
const artworkURIs = [1, 2, 3, 4].map(id => `https://example.test/artwork-${id}.json`);

async function fixture(t) {
  const port = await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const selected = server.address().port;
      server.close(() => selected === 50002 ? reject(new Error('Reserved port selected; retry the test.')) : resolve(selected));
    });
  });
  // npm versions differ in linking the wrapper and its optional platform binary.
  // Invoke the pinned wrapper directly instead of relying on the .bin symlink.
  const wrapper = path.join(root, 'node_modules/@foundry-rs/anvil/bin.mjs');
  const chain = spawn(process.execPath, [wrapper, '--host', '127.0.0.1', '--port', String(port), '--chain-id', '1337', '--accounts', '3', '--silent'], { stdio: 'ignore' });
  let spawnError;
  chain.once('error', error => { spawnError = error; });
  const provider = new JsonRpcProvider(`http://127.0.0.1:${port}`, 1337, { staticNetwork: true });
  provider.pollingInterval = 30;
  t.after(async () => {
    provider.destroy();
    if (chain.exitCode === null) chain.kill('SIGTERM');
  });
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (spawnError) throw spawnError;
    if (chain.exitCode !== null) throw new Error('The local Anvil process exited before starting.');
    try { if (await provider.send('eth_chainId', []) === '0x539') { ready = true; break; } } catch {}
    await pause(50);
  }
  if (!ready) throw new Error('Local test EVM did not start.');
  const deployer = await provider.getSigner(0);
  const owner = await provider.getSigner(1);
  const stranger = await provider.getSigner(2);
  const artifact = compileContract();
  const factory = new ContractFactory(artifact.abi, artifact.bytecode, deployer);
  return { provider, deployer, owner, stranger, factory };
}

async function deploy(t) {
  const f = await fixture(t);
  f.contract = await f.factory.deploy(await f.owner.getAddress(), collectionURI, artworkURIs);
  await f.contract.waitForDeployment();
  return f;
}

test('deployment mints only the first artwork to the intended owner', async t => {
  const { contract, owner, deployer } = await deploy(t);
  assert.equal(await contract.name(), 'Dark Tales');
  assert.equal(await contract.symbol(), 'DTALES');
  assert.equal(await contract.MAX_SUPPLY(), 4n);
  assert.equal(await contract.totalMinted(), 1n);
  assert.equal(await contract.owner(), await owner.getAddress());
  assert.equal(await contract.ownerOf(1), await owner.getAddress());
  assert.equal(await contract.balanceOf(await deployer.getAddress()), 0n);
  assert.equal(await contract.tokenURI(1), artworkURIs[0]);
  assert.equal(await contract.contractURI(), collectionURI);
  await assert.rejects(() => contract.tokenURI(2));
});

test('unauthorized accounts cannot mint the remaining artworks', async t => {
  const { contract, stranger } = await deploy(t);
  await assert.rejects(() => contract.connect(stranger).mintNext.staticCall());
  assert.equal(await contract.totalMinted(), 1n);
});

test('each remaining artwork is minted once in order and the series stops at four', async t => {
  const { contract, owner } = await deploy(t);
  for (let id = 2; id <= 4; id++) {
    await (await contract.connect(owner).mintNext()).wait();
    assert.equal(await contract.ownerOf(id), await owner.getAddress());
    assert.equal(await contract.tokenURI(id), artworkURIs[id - 1]);
  }
  assert.equal(await contract.totalMinted(), 4n);
  await assert.rejects(() => contract.connect(owner).mintNext.staticCall());
  assert.equal(await contract.totalMinted(), 4n);
});

test('ownership transfer requires acceptance and does not change existing NFT ownership or metadata', async t => {
  const { contract, owner, stranger } = await deploy(t);
  await (await contract.connect(owner).transferOwnership(await stranger.getAddress())).wait();
  assert.equal(await contract.owner(), await owner.getAddress());
  await assert.rejects(() => contract.connect(owner).acceptOwnership.staticCall());
  await (await contract.connect(stranger).acceptOwnership()).wait();
  assert.equal(await contract.owner(), await stranger.getAddress());
  assert.equal(await contract.ownerOf(1), await owner.getAddress());
  assert.equal(await contract.tokenURI(1), artworkURIs[0]);
  await assert.rejects(() => contract.connect(owner).mintNext.staticCall());
  await (await contract.connect(stranger).mintNext()).wait();
  assert.equal(await contract.ownerOf(2), await stranger.getAddress());
});

test('invalid owners and missing metadata are rejected before deployment', async t => {
  const { factory, owner } = await fixture(t);
  await assert.rejects(() => factory.deploy(ZeroAddress, collectionURI, artworkURIs));
  await assert.rejects(() => factory.deploy(owner.getAddress(), '', artworkURIs));
  const missingLast = [...artworkURIs]; missingLast[3] = '';
  await assert.rejects(() => factory.deploy(owner.getAddress(), collectionURI, missingLast));
});
