'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('host runner waits on the macOS app and accepts a packaged extension path', () => {
  const source = fs.readFileSync(path.join(__dirname, '../scripts/test-host.js'), 'utf8');
  for (const override of ['', '/custom/Code']) {
    let ran = false;
    let cleaned = false;
    const context = vm.createContext({ __dirname: path.join(__dirname, '../scripts'), console: { log() {} },
      process: { platform: 'darwin', env: { VSCODE_EXECUTABLE: override, AWAKE_EXTENSION_PATH: '/isolated/package/extension' } },
      /** @param {string} name */
      require(name) {
        if (name === 'node:fs') return {
          mkdtempSync: () => '/isolated/profile', existsSync: () => true,
          readFileSync: () => '{"passed":true}', rmSync() { cleaned = true; }
        };
        if (name === 'node:child_process') return {
          /** @param {string} command @param {string[]} args */
          spawnSync(command, args) {
            assert.equal(command, override || '/Applications/Visual Studio Code.app/Contents/MacOS/Code');
            assert.ok(args.includes('--extensionDevelopmentPath=' + path.resolve('/isolated/package/extension')));
            ran = true;
            return { status: 0 };
          }
        };
        return require(name);
      }
    });
    new vm.Script(source, { filename: 'test-host.js' }).runInContext(context);
    assert.ok(ran && cleaned);
  }
});
