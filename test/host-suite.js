'use strict';

const assert = require('node:assert/strict');
const vscode = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { Coordinator, readOwner } = require('../src/coordinator');

async function run() {
  const { publisher, name } = require('../package.json');
  const extension = vscode.extensions.getExtension(`${publisher}.${name}`);
  assert.ok(extension, 'Code Awake must be discoverable');
  await extension.activate();
  assert.ok(process.env.AWAKE_TEST_RESULT);
  const storage = path.join(path.dirname(process.env.AWAKE_TEST_RESULT), 'User', 'globalStorage', extension.id.toLowerCase());
  const observer = new Coordinator(`${vscode.env.appName}:${storage}`, () => {
    throw new Error('The smoke-test observer must not start a backend.');
  }, () => {});
  // Activation catches errors, so inspect its real session before accepting a pass.
  assert.ok(readOwner(observer.directory), 'Activation must create a working shared session');
  try {
    await observer.start();
    assert.equal(observer.host, undefined, 'Activation must already own the session');
    assert.equal(observer.state.phase, 'off', 'A fresh session must actually start Off');
    const commands = await vscode.commands.getCommands(true);
    for (const name of ['toggle', 'enable', 'disable', 'showLogs']) assert.ok(commands.includes(`awake.${name}`));
    await vscode.commands.executeCommand('awake.disable');
    const { presentation } = require(path.join(extension.extensionPath, 'src/extension.js'));
    assert.match(presentation({ phase: 'off', enabled: false }).text, /^\$\(awake-power\) Code Awake: Off$/);
    assert.equal(presentation({ phase: 'on', enabled: true }).text, '$(awake-power) Code Awake: On');
    for (const phase of /** @type {const} */ (['starting', 'stopping', 'error'])) {
      const view = presentation({ phase, enabled: phase === 'starting', error: 'Helper unavailable' });
      assert.equal(view.text, '$(awake-power) Code Awake: Off');
      if (phase === 'error') assert.match(view.tooltip, /Helper unavailable/);
    }
    assert.match(presentation({ phase: 'on', enabled: true }).tooltip, /display may turn off and lock/);
    if (process.platform === 'darwin') {
      /** @param {import('../src/power').State['phase']} expected */
      async function waitForPhase(expected) {
        for (let n = 0; n < 100; n++) {
          if (observer.state.phase === expected) return;
          await new Promise(resolve => setTimeout(resolve, 30));
        }
        assert.equal(observer.state.phase, expected);
      }
      /** @param {number} pid */
      function hasAssertion(pid) {
        return execFileSync('/usr/bin/pmset', ['-g', 'assertions'], { encoding: 'utf8', timeout: 3000 })
          .split('\n').some(line => line.includes(`pid ${pid}(caffeinate)`) && line.includes('PreventUserIdleSystemSleep'));
      }
      await vscode.commands.executeCommand('awake.enable');
      await waitForPhase('on');
      const owner = readOwner(observer.directory);
      assert.ok(owner);
      const pids = execFileSync('/usr/bin/pgrep', ['-P', String(owner.pid), '-x', 'caffeinate'], { encoding: 'utf8', timeout: 3000 }).trim().split('\n');
      assert.equal(pids.length, 1, 'The shared session must own exactly one inhibitor');
      const pid = Number(pids[0]);
      assert.ok(hasAssertion(pid), 'Enable must hold a real macOS idle-sleep assertion');
      await vscode.commands.executeCommand('awake.disable');
      await waitForPhase('off');
      assert.equal(hasAssertion(pid), false, 'Disable must release the assertion');
      await vscode.commands.executeCommand('awake.toggle');
      await waitForPhase('on');
      const helper = Number(execFileSync('/usr/bin/pgrep', ['-P', String(owner.pid), '-x', 'caffeinate'], { encoding: 'utf8', timeout: 3000 }).trim());
      assert.ok(Number.isSafeInteger(helper) && helper > 0 && hasAssertion(helper));
      process.kill(helper, 'SIGTERM');
      await waitForPhase('error');
      assert.equal(observer.state.enabled, false, 'A lost helper must clear the On state');
      assert.equal(hasAssertion(helper), false);
      await vscode.commands.executeCommand('awake.enable');
      await waitForPhase('on');
      await vscode.commands.executeCommand('awake.toggle');
      await waitForPhase('off');
    }
    await vscode.commands.executeCommand('awake.showLogs');
  } finally {
    try { await vscode.commands.executeCommand('awake.disable'); }
    finally { await observer.dispose(); }
  }
  fs.writeFileSync(process.env.AWAKE_TEST_RESULT, JSON.stringify({ passed: true }));
}

module.exports = { run };
