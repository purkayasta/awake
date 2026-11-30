'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { launch, invocation, PowerController } = require('../src/power');
const fixture = path.join(__dirname, 'fixtures/helper.js');
/** @param {string} [mode] */
const spec = (mode = 'normal') => ({ command: process.execPath, args: [fixture, mode], ready: true });

test('macOS uses only idle system sleep inhibition and owner PID binding', () => {
  assert.deepEqual(invocation('.', 'darwin').args, ['-i', '-w', String(process.pid)]);
});
test('unsupported platforms and missing Windows helpers fail clearly', () => {
  assert.throws(() => invocation('.', 'freebsd'), /does not support/);
  assert.throws(() => invocation('.', 'win32', 'ia32'), /not supported/);
  assert.throws(() => invocation('/nonexistent-awake', 'win32', 'x64'), /helper is missing/);
});
test('pipe closure stops a ready helper without a loss callback', async () => {
  const errors = [];
  const helper = await launch(spec(), error => errors.push(error));
  assert.ok(helper.pid);
  await helper.stop();
  assert.equal(errors.length, 0);
});
test('startup failures include bounded stderr', async () => {
  await assert.rejects(launch(spec('fail'), () => {}), /Permission denied/);
  await assert.rejects(launch({ command: '/nonexistent-awake', args: [], ready: true }, () => {}), /ENOENT/);
});
test('unexpected helper exit reaches the caller', async () => {
  await new Promise((resolve, reject) => {
    void launch(spec('exit'), error => { assert.match(error.message, /exited \(3\)/); resolve(undefined); }).catch(reject);
  });
});
test('controller starts once and reports Off after cleanup', async () => {
  /** @type {string[]} */
  const states = [];
  const controller = new PowerController(() => spec(), state => states.push(state.phase));
  await controller.set(true);
  const pid = controller.helper?.pid;
  await controller.set(true);
  assert.equal(controller.helper?.pid, pid);
  await controller.set(false);
  assert.deepEqual(states, ['starting', 'on', 'stopping', 'off']);
});
test('controller reports startup errors and permits retry', async () => {
  let failing = true;
  const controller = new PowerController(() => spec(failing ? 'fail' : 'normal'), () => {});
  await assert.rejects(controller.set(true));
  assert.equal(controller.state.phase, 'error');
  failing = false;
  await controller.set(true);
  assert.equal(controller.state.phase, 'on');
  await controller.set(false);
});
test('stuck helper is forcibly stopped', { skip: process.platform === 'win32' }, async () => {
  const helper = await launch(spec('stuck'), () => {});
  await helper.stop();
});

test('startup timeout terminates an unresponsive helper', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'awake-timeout-'));
  const pidFile = path.join(directory, 'pid');
  try {
    await assert.rejects(launch({ command: process.execPath, args: [fixture, 'never-ready', pidFile], ready: true }, () => {}), /within 5 seconds/);
    const pid = Number(fs.readFileSync(pidFile, 'utf8'));
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('Windows CRLF readiness is accepted', async () => {
  const helper = await launch(spec('crlf'), () => {});
  await helper.stop();
});
