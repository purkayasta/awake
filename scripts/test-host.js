'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'awake-host-'));
try {
  const args = ['--extensionDevelopmentPath=' + path.resolve(process.env.AWAKE_EXTENSION_PATH || path.join(__dirname, '..')),
    '--extensionTestsPath=' + path.resolve(__dirname, '../test/host-suite.js'),
    '--user-data-dir=' + profile, ...(process.env.CI ? ['--no-sandbox', '--disable-gpu'] : []), '--disable-extensions', '--skip-welcome', '--skip-release-notes', '--new-window'];
  const command = process.env.VSCODE_EXECUTABLE || (process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Microsoft VS Code', 'Code.exe')
    : process.platform === 'darwin' ? '/Applications/Visual Studio Code.app/Contents/MacOS/Code' : 'code');
  const resultFile = path.join(profile, 'smoke-result.json');
  const result = spawnSync(command, args, { stdio: 'inherit', timeout: 60000,
    env: { ...process.env, AWAKE_TEST_RESULT: resultFile } });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`VS Code exited with status ${result.status}.`);
  if (!fs.existsSync(resultFile)) throw new Error('VS Code exited without reporting smoke-test completion. GUI execution may be blocked by the environment.');
  const report = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
  if (report.passed !== true) throw new Error('Extension-host smoke test did not pass.');
  console.log('Extension-host smoke test passed.');
} finally { fs.rmSync(profile, { recursive: true, force: true }); }
