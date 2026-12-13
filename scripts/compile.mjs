import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import solc from 'solc';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let compiledArtifact;

export function compileContract() {
  if (compiledArtifact) return compiledArtifact;
  const sourceName = 'contracts/DarkTales.sol';
  const settings = {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'paris',
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } },
  };
  const input = {
    language: 'Solidity',
    sources: { [sourceName]: { content: fs.readFileSync(path.join(root, sourceName), 'utf8') } },
    settings,
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input), {
    import(name) {
      if (!name.startsWith('@openzeppelin/contracts/') || name.includes('..')) {
        return { error: 'Import is outside the pinned OpenZeppelin dependency.' };
      }
      try { return { contents: fs.readFileSync(path.join(root, 'node_modules', name), 'utf8') }; }
      catch { return { error: `Import not found: ${name}` }; }
    },
  }));
  const errors = (output.errors ?? []).filter(x => x.severity === 'error');
  if (errors.length) throw new Error(errors.map(x => x.formattedMessage).join('\n'));
  const contract = output.contracts[sourceName].DarkTales;
  compiledArtifact = {
    contractName: 'DarkTales',
    compiler: solc.version(),
    settings,
    abi: contract.abi,
    bytecode: `0x${contract.evm.bytecode.object}`,
    deployedBytecode: `0x${contract.evm.deployedBytecode.object}`,
  };
  return compiledArtifact;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const artifact = compileContract();
  fs.mkdirSync(path.join(root, 'build'), { recursive: true });
  fs.writeFileSync(path.join(root, 'build/DarkTales.json'), JSON.stringify(artifact, null, 2) + '\n');
  console.log(JSON.stringify({ contract: artifact.contractName, compiler: artifact.compiler, bytecode_bytes: (artifact.bytecode.length - 2) / 2 }));
}
