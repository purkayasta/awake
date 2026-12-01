'use strict';

const vscode = require('vscode');
const { Coordinator } = require('./coordinator');
const { invocation } = require('./power');

/** @type {Coordinator | undefined} */
let coordinator;

/** @param {import('./power').State} state */
function presentation(state) {
  const labels = { off: 'Off', starting: 'Starting…', on: 'On', stopping: 'Stopping…', error: 'Error' };
  return {
    text: `$(awake-power) Code Awake: ${state.phase === 'on' ? 'On' : 'Off'}`,
    tooltip: state.phase === 'error'
      ? `Sleep prevention is unavailable. ${state.error || ''}\nClick to retry; run Code Awake: Show Logs for details.`
      : `${state.phase === 'on' ? 'System sleep prevention is enabled. The display may turn off and lock.' : 'System sleep prevention is ' + labels[state.phase].toLowerCase() + '.'}\nShared across windows in this VS Code profile. Click to ${state.enabled ? 'disable' : 'enable'}.`
  };
}

/** @param {import('vscode').ExtensionContext} context */
async function activate(context) {
  const output = vscode.window.createOutputChannel('Code Awake', { log: true });
  const status = vscode.window.createStatusBarItem('awake.status', vscode.StatusBarAlignment.Right, 10);
  status.name = 'Code Awake';
  status.command = 'awake.toggle';
  let lastError = '';
  /** @param {import('./power').State} state */
  function render(state) {
    const view = presentation(state);
    status.text = view.text;
    status.tooltip = view.tooltip;
    status.accessibilityInformation = { label: `Code Awake ${state.phase}. ${state.enabled ? 'Disable' : 'Enable'} system sleep prevention.`, role: 'button' };
    if (state.phase === 'error' && state.error && state.error !== lastError) {
      lastError = state.error;
      output.error(state.error);
      void vscode.window.showErrorMessage(`Code Awake: ${state.error}`, 'Show Logs').then(action => { if (action) output.show(); });
    } else if (state.phase !== 'error') lastError = '';
  }
  render({ phase: 'off', enabled: false });
  status.show();
  coordinator = new Coordinator(`${vscode.env.appName}:${context.globalStorageUri.fsPath}`, () => invocation(context.extensionPath), render, message => output.info(message));
  /** @param {'toggle'|'set'} type @param {boolean} [enabled] */
  async function command(type, enabled) {
    try { await coordinator?.command(type, enabled); }
    catch (error) { coordinator?.report(error); }
  }
  context.subscriptions.push(output, status,
    vscode.commands.registerCommand('awake.toggle', () => command('toggle')),
    vscode.commands.registerCommand('awake.enable', () => command('set', true)),
    vscode.commands.registerCommand('awake.disable', () => command('set', false)),
    vscode.commands.registerCommand('awake.showLogs', () => output.show())
  );
  try { await coordinator.start(); }
  catch (error) { coordinator.report(error); }
}

async function deactivate() {
  await coordinator?.dispose();
  coordinator = undefined;
}

module.exports = { activate, deactivate, presentation };
