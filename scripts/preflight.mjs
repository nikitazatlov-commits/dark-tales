import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { formatEther, getCreateAddress, keccak256 } from 'ethers';
import { root } from './compile.mjs';
import { buildDeployment } from './launch-plan.mjs';

function rpc(calls) {
  const raw = execFileSync('python3', [path.join(root, 'automation/rpc_read.py')], {
    input: JSON.stringify(calls), encoding: 'utf8', timeout: 30000,
  });
  const results = JSON.parse(raw);
  if (!Array.isArray(results)) throw new Error('No usable read-only RPC response.');
  return new Map(results.map(x => [x.id, x]));
}

function call(id, method, params) { return { jsonrpc: '2.0', id, method, params }; }
function required(results, id) {
  const item = results.get(id);
  if (!item || item.error || item.result === undefined) throw new Error(`RPC simulation/read failed for request ${id}.`);
  return item.result;
}

export async function preflight(plan) {
  const deployment = await buildDeployment(plan);
  const owner = deployment.plan.initialOwner;
  const metadata = JSON.parse(execFileSync('python3', [path.join(root, 'automation/metadata_read.py')], {
    input: JSON.stringify([deployment.plan.collectionURI, ...deployment.plan.artworkURIs]),
    encoding: 'utf8', timeout: 120000,
  }));
  if (!Array.isArray(metadata) || metadata.length !== 5) throw new Error('Public metadata could not be verified.');
  const reads = rpc([
    call(1, 'eth_chainId', []), call(2, 'eth_getBlockByNumber', ['latest', false]),
    call(3, 'eth_getBalance', [owner, 'latest']), call(4, 'eth_getTransactionCount', [owner, 'pending']),
    call(5, 'eth_gasPrice', []), call(6, 'eth_getCode', [owner, 'latest']),
  ]);
  if (Number(BigInt(required(reads, 1))) !== 137) throw new Error('RPC chain does not match Polygon.');
  const block = required(reads, 2);
  const blockAge = Date.now() / 1000 - Number(BigInt(block.timestamp));
  if (blockAge < -30 || blockAge > 120) throw new Error('RPC block is stale.');
  const balance = BigInt(required(reads, 3));
  const nonce = Number(BigInt(required(reads, 4)));
  const gasPrice = BigInt(required(reads, 5));
  if (gasPrice <= 0n) throw new Error('No usable gas price.');
  const accountCode = required(reads, 6);
  if (accountCode !== '0x') throw new Error('The account has code; a dedicated smart-account signing path must be reviewed first.');
  const tx = { from: owner, data: deployment.data, value: '0x0' };
  let estimation = rpc([call(7, 'eth_estimateGas', [{ ...tx, gasPrice: '0x0' }, 'latest'])]);
  let estimateMethod = 'zero_gas_price_simulation';
  if (estimation.get(7)?.error || !estimation.get(7)?.result) {
    estimation = rpc([call(7, 'eth_estimateGas', [
      { ...tx, gasPrice: `0x${gasPrice.toString(16)}` }, 'latest',
      { [owner]: { balance: '0x56bc75e2d63100000' } },
    ])]);
    estimateMethod = 'balance_override_simulation_only';
  }
  const estimate = BigInt(required(estimation, 7));
  const gasLimit = (estimate * 125n + 99n) / 100n;
  const maxGasPrice = gasPrice * 2n;
  const costAtCurrentPrice = estimate * gasPrice;
  const maximumFee = gasLimit * maxGasPrice;
  let price = null;
  try {
    const data = JSON.parse(execFileSync('python3', [path.join(root, 'automation/pol_price.py')], { encoding: 'utf8', timeout: 30000 }));
    if (data.price_usdt && Number(data.price_usdt) > 0) price = data;
  } catch { /* Native POL estimate remains valid without a USD reference. */ }
  const feeReference = price ? Number(formatEther(maximumFee)) * Number(price.price_usdt) : null;
  const now = new Date();
  const report = {
    status: 'prepared_only', checked_at_utc: now.toISOString(),
    valid_until_utc: new Date(now.getTime() + 10 * 60000).toISOString(),
    chain_id: 137, source_rpc: 'https://polygon-bor-rpc.publicnode.com',
    block_number: Number(BigInt(block.number)), block_age_seconds: blockAge,
    initial_owner: owner, predicted_contract: getCreateAddress({ from: owner, nonce }),
    pending_nonce: nonce, compiler: deployment.artifact.compiler,
    creation_bytecode_keccak256: keccak256(deployment.data),
    max_supply: 4, minted_on_deployment: 1, first_artwork: 'Firebird: Garden of Ash',
    metadata_uris: deployment.plan.artworkURIs, collection_uri: deployment.plan.collectionURI,
    metadata_documents_verified: metadata,
    estimation_method: estimateMethod,
    estimated_gas: estimate.toString(), gas_limit_with_buffer: gasLimit.toString(),
    current_gas_price_wei: gasPrice.toString(), maximum_gas_price_wei: maxGasPrice.toString(),
    estimated_POL_at_current_gas: formatEther(costAtCurrentPrice), maximum_fee_POL: formatEther(maximumFee),
    can_pay_maximum_fee: balance >= maximumFee,
    POL_USDT_reference: price, maximum_fee_USDT_reference: feeReference,
    within_proposed_reference_budget: feeReference === null ? null : feeReference <= Number(deployment.plan.proposedNetworkFeeBudgetUSDT),
    wallet_signer_configured: false, broadcast_allowed: false, sale_orders_allowed: false,
    transaction_broadcast: false, contract_deployed: false,
  };
  const unsigned = {
    chainId: 137, from: owner, nonce, value: '0x0', data: deployment.data,
    gasLimit: `0x${gasLimit.toString(16)}`, gasPrice: `0x${maxGasPrice.toString(16)}`,
  };
  fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(root, 'reports/preflight.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(root, 'reports/unsigned-deploy.json'), JSON.stringify(unsigned, null, 2) + '\n');
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const plan = JSON.parse(fs.readFileSync(path.join(root, 'config/launch-plan.json'), 'utf8'));
    const report = await preflight(plan);
    console.log(JSON.stringify({ status: report.status, estimated_gas: report.estimated_gas, maximum_fee_POL: report.maximum_fee_POL, maximum_fee_USDT_reference: report.maximum_fee_USDT_reference, can_pay_maximum_fee: report.can_pay_maximum_fee, broadcast: false }));
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      `## Dark Tales — preparation only\n\n- Max supply: 4; minted on deployment: 1.\n- Estimated gas: ${report.estimated_gas}\n- Buffered maximum fee: ${report.maximum_fee_POL} POL\n- Fee reference: ${report.maximum_fee_USDT_reference === null ? 'unavailable' : report.maximum_fee_USDT_reference.toFixed(4) + ' USDT'}\n- Account can pay the buffered fee: ${report.can_pay_maximum_fee}\n- Signed or broadcast: **no**.\n`);
  } catch {
    fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
    fs.writeFileSync(path.join(root, 'reports/preflight-error.json'), JSON.stringify({ status: 'unavailable', transaction_broadcast: false }) + '\n');
    console.error('PREPARATION_FAILED: no fee estimate or execution was confirmed.');
    process.exitCode = 1;
  }
}
