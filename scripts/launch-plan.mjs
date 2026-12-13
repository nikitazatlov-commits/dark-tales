import { getAddress, ZeroAddress, ContractFactory } from 'ethers';
import { compileContract } from './compile.mjs';

const PREFIX = 'https://raw.githubusercontent.com/nikitazatlov-commits/dark-tales/';
const tokenFiles = ['01-firebird.json', '02-hut.json', '03-princess.json', '04-koschei.json'];

function pinnedUri(uri, suffix) {
  if (typeof uri !== 'string' || !uri.startsWith(PREFIX)) return false;
  const tail = uri.slice(PREFIX.length);
  return new RegExp(`^[a-f0-9]{40}/metadata/${suffix.replaceAll('.', '\\.')}$`).test(tail);
}

export function validatePlan(plan) {
  if (plan.mode !== 'prepare_only' || plan.broadcastAllowed !== false || plan.saleOrdersAllowed !== false) {
    throw new Error('This tool supports preparation only; execution flags must remain false.');
  }
  if (plan.chainId !== 137 || plan.network !== 'polygon') throw new Error('Only Polygon chain 137 is supported.');
  if (plan.maxSupply !== 4 || plan.mintedOnDeployment !== 1) throw new Error('The approved draft series is four works, with only the first minted on deployment.');
  const initialOwner = getAddress(plan.initialOwner);
  if (initialOwner === ZeroAddress) throw new Error('Initial owner cannot be zero.');
  if (!pinnedUri(plan.collectionURI, 'collection.json')) throw new Error('Collection metadata must use a pinned project commit URL.');
  if (!Array.isArray(plan.artworkURIs) || plan.artworkURIs.length !== 4) throw new Error('Exactly four artwork URIs are required.');
  if (!plan.artworkURIs.every((uri, i) => pinnedUri(uri, tokenFiles[i]))) throw new Error('Artwork URIs must follow the fixed four-work order and use pinned project commits.');
  const budget = Number(plan.proposedNetworkFeeBudgetUSDT);
  if (!Number.isFinite(budget) || budget <= 0 || budget > 5) throw new Error('The preparation reference budget must be positive and no greater than 5 USDT.');
  return { ...plan, initialOwner };
}

export async function buildDeployment(plan) {
  const valid = validatePlan(plan);
  const artifact = compileContract();
  const factory = new ContractFactory(artifact.abi, artifact.bytecode);
  const unsigned = await factory.getDeployTransaction(valid.initialOwner, valid.collectionURI, valid.artworkURIs);
  return { plan: valid, artifact, data: unsigned.data, value: '0x0' };
}
