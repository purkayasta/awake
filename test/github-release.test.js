'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../scripts/github-release.js'), 'utf8');

/** @param {object | null} release @param {string} [fail] @param {string} [sha] */
function run(release, fail = '', sha = 'a'.repeat(40)) {
  /** @type {string[][]} */
  const calls = [];
  const context = vm.createContext({ process: { env: { RELEASE_SHA: sha } },
    /** @param {string} name */
    require(name) {
      if (name === '../package.json') return { version: '0.1.0' };
      assert.equal(name, 'node:child_process');
      return {
        spawnSync: () => ({ status: release ? 0 : 1, stdout: JSON.stringify(release) }),
        /** @param {string} command @param {string[]} args */
        execFileSync(command, args) {
          assert.equal(command, 'gh');
          calls.push(Array.from(args));
          if (args[1] === fail) throw new Error('GitHub request failed');
          return '';
        }
      };
    }
  });
  return { calls, execute: () => new vm.Script(source).runInContext(context) };
}

test('GitHub Release uses the CI revision and uploads before publishing', () => {
  const check = run(null);
  check.execute();
  assert.deepEqual(check.calls, [
    ['release', 'create', 'v0.1.0', '--target', 'a'.repeat(40), '--title', 'Code Awake 0.1.0', '--generate-notes', '--draft'],
    ['release', 'upload', 'v0.1.0', 'artifacts/awake.vsix'],
    ['release', 'edit', 'v0.1.0', '--draft=false']
  ]);
});

test('GitHub Release reruns finish a draft and leave existing assets intact', () => {
  for (const assets of [[], [{ name: 'awake.vsix' }]]) {
    const check = run({ assets, isDraft: true });
    check.execute();
    assert.equal(check.calls.filter(args => args[1] === 'upload').length, assets.length ? 0 : 1);
    assert.equal(check.calls.at(-1)?.[1], 'edit');
  }
  const check = run({ assets: [{ name: 'awake.vsix' }], isDraft: false });
  check.execute();
  assert.deepEqual(check.calls, []);
});

test('GitHub Release stays hidden after upload failure and rejects a missing revision', () => {
  const check = run(null, 'upload');
  assert.throws(check.execute, /GitHub request failed/);
  assert.ok(check.calls.every(args => args[1] !== 'edit'));
  assert.throws(run(null, '', '').execute, /RELEASE_SHA/);
});
