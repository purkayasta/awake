'use strict';

const assert = require('node:assert/strict');
const vscode = require('vscode');
const fs = require('node:fs');

async function run() {
  const extension = vscode.extensions.getExtension('purkayasta.awake');
  assert.ok(extension, 'Awake must be discoverable');
  await extension.activate();
  const commands = await vscode.commands.getCommands(true);
  for (const name of ['toggle', 'enable', 'disable', 'showLogs']) assert.ok(commands.includes(`awake.${name}`));
  await vscode.commands.executeCommand('awake.disable');
  const { presentation } = require('../src/extension');
  assert.match(presentation({ phase: 'off', enabled: false }).text, /^\$\(awake-power\) Awake: Off$/);
  assert.equal(presentation({ phase: 'on', enabled: true }).text, '$(awake-power) Awake: On');
  for (const phase of /** @type {const} */ (['starting', 'stopping', 'error'])) {
    const view = presentation({ phase, enabled: phase === 'starting', error: 'Helper unavailable' });
    assert.equal(view.text, '$(awake-power) Awake: Off');
    if (phase === 'error') assert.match(view.tooltip, /Helper unavailable/);
  }
  assert.match(presentation({ phase: 'on', enabled: true }).tooltip, /display may turn off and lock/);
  await vscode.commands.executeCommand('awake.showLogs');
  assert.ok(process.env.AWAKE_TEST_RESULT);
  fs.writeFileSync(process.env.AWAKE_TEST_RESULT, JSON.stringify({ passed: true }));
}

module.exports = { run };
