'use strict';

const { test } = require('node:test');
const probePath = pathForProbe();
function pathForProbe() { return process.platform === 'win32' ? '\\\\.\\pipe\\awake-test-' + process.pid : '/tmp/awake-test-' + process.pid; }
const ipcAvailable = new Promise(resolve => {
  const server = require('node:net').createServer();
  server.once('error', error => {
    if ('code' in error && (error.code === 'EPERM' || error.code === 'EACCES')) resolve(false);
    else throw error;
  });
  server.listen(probePath, () => server.close(() => resolve(true)));
});
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { fork } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const net = require('node:net');
const { Coordinator, sessionDirectory, readOwner } = require('../src/coordinator');

/** @param {string} identity */
function windowProcess(identity) {
  const child = fork(path.join(__dirname, 'fixtures/window.js'), [identity], { stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
  /** @type {any[]} */
  const messages = [];
  child.on('message', message => messages.push(message));
  /** @param {(message: any) => boolean} predicate */
  async function wait(predicate) {
    const existing = messages.find(predicate);
    if (existing) return existing;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { child.off('message', receive); reject(new Error('Timed out waiting for window: ' + JSON.stringify(messages))); }, 10000);
      /** @param {any} message */
      function receive(message) {
        if (message.type === 'failure') { clearTimeout(timer); child.off('message', receive); reject(new Error(message.error)); }
        else if (predicate(message)) { clearTimeout(timer); child.off('message', receive); resolve(message); }
      }
      child.on('message', receive);
    });
  }
  return { child, wait, messages };
}

test('shared state, orderly owner transfer, and default Off after final close', async t => {
  if (!await ipcAvailable) { assert.ok(!process.env.CI, 'CI must permit IPC integration tests'); t.skip('Sandbox denies local socket creation; run IPC integration tests in CI.'); return; }
  const identity = randomUUID();
  const a = windowProcess(identity);
  const b = windowProcess(identity);
  t.after(() => { a.child.kill(); b.child.kill(); fs.rmSync(sessionDirectory(identity), { recursive: true, force: true }); });
  const [aReady, bReady] = await Promise.all([a.wait(m => m.type === 'ready'), b.wait(m => m.type === 'ready')]);
  assert.notEqual(aReady.owner, bReady.owner);
  const owner = aReady.owner ? a : b;
  const survivor = aReady.owner ? b : a;
  survivor.child.send({ type: 'command', command: 'set', enabled: true, id: 1 });
  await Promise.all([a.wait(m => m.state?.phase === 'on'), b.wait(m => m.state?.phase === 'on')]);
  owner.child.send({ type: 'close' });
  await owner.wait(m => m.type === 'closed');
  survivor.messages.length = 0;
  await survivor.wait(m => m.state?.phase === 'on');
  survivor.child.send({ type: 'command', command: 'set', enabled: false, id: 2 });
  await survivor.wait(m => m.type === 'done' && m.id === 2);
  survivor.child.send({ type: 'close' });
  await survivor.wait(m => m.type === 'closed');
  const states = [];
  const fresh = new Coordinator(identity, () => { throw new Error('Must not start while Off'); }, state => states.push(state));
  await fresh.start();
  assert.equal(fresh.state.phase, 'off');
  await fresh.dispose();
});

test('owner crash is recovered and a surviving On session is restored', async t => {
  if (!await ipcAvailable) { assert.ok(!process.env.CI, 'CI must permit IPC integration tests'); t.skip('Sandbox denies local socket creation; run IPC integration tests in CI.'); return; }
  const identity = randomUUID();
  const a = windowProcess(identity);
  await a.wait(m => m.type === 'ready');
  const b = windowProcess(identity);
  t.after(() => { a.child.kill(); b.child.kill(); fs.rmSync(sessionDirectory(identity), { recursive: true, force: true }); });
  await b.wait(m => m.type === 'ready');
  b.child.send({ type: 'command', command: 'set', enabled: true, id: 1 });
  await b.wait(m => m.state?.phase === 'on');
  await b.wait(m => m.type === 'done' && m.id === 1);
  b.messages.length = 0;
  a.child.kill('SIGKILL');
  await b.wait(m => m.state?.phase === 'on');
  b.child.send({ type: 'close' });
  await b.wait(m => m.type === 'closed');
});

test('profile isolation and unauthenticated clients cannot toggle power', async t => {
  if (!await ipcAvailable) { assert.ok(!process.env.CI, 'CI must permit IPC integration tests'); t.skip('Sandbox denies local socket creation; run IPC integration tests in CI.'); return; }
  const identity = randomUUID();
  const otherIdentity = randomUUID();
  const a = new Coordinator(identity, () => { throw new Error('Unexpected backend'); }, () => {});
  const b = new Coordinator(otherIdentity, () => { throw new Error('Unexpected backend'); }, () => {});
  t.after(async () => { await a.dispose(); await b.dispose(); fs.rmSync(a.root, { recursive: true, force: true }); fs.rmSync(b.root, { recursive: true, force: true }); });
  await Promise.all([a.start(), b.start()]);
  assert.notEqual(a.root, b.root);
  const owner = readOwner(a.directory);
  assert.ok(owner);
  await new Promise((resolve, reject) => {
    const socket = net.createConnection(owner.endpoint);
    socket.on('error', reject);
    socket.on('connect', () => socket.write(JSON.stringify({ type: 'hello', token: 'wrong', resume: true }) + '\n'));
    socket.on('close', () => resolve(undefined));
  });
  assert.equal(a.state.phase, 'off');
  assert.equal(b.state.phase, 'off');
});
