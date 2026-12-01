'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('host smoke test rejects missing or non-Off sessions before writing a pass marker', async () => {
  const source = fs.readFileSync(path.join(__dirname, 'host-suite.js'), 'utf8');
  const { publisher, name } = require('../package.json');
  for (const ownerExists of [false, true]) {
    let written = false;
    const module = { exports: {} };
    const context = vm.createContext({ module, process: { env: { AWAKE_TEST_RESULT: '/isolated/smoke-result.json' } },
      /** @param {string} request */
      require(request) {
        if (request === 'vscode') return { env: { appName: 'Code' }, commands: { executeCommand: async () => {} }, extensions: {
          /** @param {string} id */
          getExtension: (id) => id === `${publisher}.${name}` ? { id, activate: async () => {} } : undefined
        } };
        if (request === 'node:fs') return { writeFileSync() { written = true; } };
        if (request === '../src/coordinator') return {
          readOwner: () => ownerExists ? {} : undefined,
          Coordinator: class {
            directory = '/isolated/session';
            host = undefined;
            state = { phase: 'on' };
            async start() {}
            async dispose() {}
          }
        };
        return require(request);
      }
    });
    new vm.Script(source, { filename: 'host-suite.js' }).runInContext(context);
    const suite = /** @type {{run: () => Promise<void>}} */ (module.exports);
    await assert.rejects(suite.run(), ownerExists ? /actually start Off/ : /must create a working shared session/);
    assert.equal(written, false);
  }
});
