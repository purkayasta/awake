'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const release = process.argv.includes('--release');
const metadataOnly = process.argv.includes('--metadata-only');
const requireBinaries = release || process.argv.includes('--require-binaries');
for (const arch of (metadataOnly ? [] : ['x64', 'arm64'])) {
  const file = path.join(root, 'native', 'bin', arch, 'awake-helper.exe');
  if (!fs.existsSync(file)) {
    if (requireBinaries) throw new Error(`Missing ${arch} Windows helper. Build both architectures before release packaging.`);
    console.warn(`PREVIEW ONLY: ${arch} Windows helper missing. This VSIX cannot support that Windows architecture.`);
    continue;
  }
  const data = fs.readFileSync(file);
  if (data.length < 64 || data.toString('ascii', 0, 2) !== 'MZ') throw new Error(`Invalid helper: ${arch}`);
  const pe = data.readUInt32LE(0x3c);
  if (pe + 6 > data.length || data.readUInt32LE(pe) !== 0x4550 || data.readUInt16LE(pe + 4) !== (arch === 'x64' ? 0x8664 : 0xaa64)) {
    throw new Error(`Wrong PE architecture: ${arch}`);
  }
  console.log(`${arch} helper: ${data.length} bytes`);
}
if (release || metadataOnly) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (!manifest.repository?.url || !manifest.bugs?.url || !manifest.homepage) throw new Error('Set verified repository/issue URLs before release. Marketplace identity and publisher must also be verified.');
}
