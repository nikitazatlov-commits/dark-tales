import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePlan, buildDeployment } from '../scripts/launch-plan.mjs';

const prefix = 'https://raw.githubusercontent.com/nikitazatlov-commits/dark-tales/' + 'a'.repeat(40) + '/metadata/';
function plan() {
  return {
    mode: 'prepare_only', broadcastAllowed: false, saleOrdersAllowed: false,
    chainId: 137, network: 'polygon', maxSupply: 4, mintedOnDeployment: 1,
    initialOwner: '0x0531a9e470828301bf8547b8c4ad0821d6ed7b65',
    collectionURI: prefix + 'collection.json',
    artworkURIs: ['01-firebird', '02-hut', '03-princess', '04-koschei'].map(name => prefix + name + '.json'),
    proposedNetworkFeeBudgetUSDT: '5',
  };
}

test('preparation builds a zero-value deployment without a signer', async () => {
  const output = await buildDeployment(plan());
  assert.equal(output.value, '0x0');
  assert.ok(output.data.startsWith(output.artifact.bytecode));
  assert.equal(output.plan.broadcastAllowed, false);
});

test('configuration cannot enable execution or change the chain and issuance limits', () => {
  for (const change of [{ mode: 'execute' }, { broadcastAllowed: true }, { saleOrdersAllowed: true },
    { chainId: 1 }, { network: 'ethereum' }, { maxSupply: 5 }, { mintedOnDeployment: 4 }]) {
    assert.throws(() => validatePlan({ ...plan(), ...change }));
  }
});

test('mutable, foreign, reordered and incomplete metadata plans are rejected', () => {
  const changes = [
    { collectionURI: prefix.replace('a'.repeat(40), 'main') + 'collection.json' },
    { collectionURI: 'https://example.invalid/collection.json' },
    { artworkURIs: plan().artworkURIs.slice(0, 3) },
    { artworkURIs: [...plan().artworkURIs].reverse() },
    { artworkURIs: Array(4).fill(plan().artworkURIs[0]) },
  ];
  for (const change of changes) assert.throws(() => validatePlan({ ...plan(), ...change }));
});

test('a zero owner or an enlarged preparation reference budget is rejected', () => {
  assert.throws(() => validatePlan({ ...plan(), initialOwner: '0x' + '0'.repeat(40) }));
  assert.throws(() => validatePlan({ ...plan(), proposedNetworkFeeBudgetUSDT: '100' }));
});
