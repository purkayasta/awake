'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { Duplex } = require('node:stream');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Transport double covers coordinator logic when the sandbox prohibits real sockets.
function memoryNet() {
  /** @type {Map<string, any>} */
  const servers = new Map();
  return {
    /** @param {(socket: import('node:stream').Duplex) => void} accept */
    createServer(accept) {
      const server = new EventEmitter();
      /** @type {Set<Duplex>} */
      const connections = new Set();
      return Object.assign(server, {
        /** @param {string} endpoint @param {() => void} ready */
        listen(endpoint, ready) { servers.set(endpoint, { accept, connections }); queueMicrotask(ready); },
        /** @param {() => void} done */
        close(done) {
          for (const [key, value] of servers) if (value.connections === connections) servers.delete(key);
          queueMicrotask(done);
        }
      });
    },
    /** @param {string} endpoint */
    createConnection(endpoint) {
      const server = servers.get(endpoint);
      /** @type {Duplex} */
      let peer;
      const client = new Duplex({
        read() {},
        write(chunk, encoding, done) { queueMicrotask(() => { if (!peer.destroyed) peer.push(chunk); }); done(); },
        destroy(error, done) { if (peer && !peer.destroyed) peer.destroy(); done(error); }
      });
      peer = new Duplex({
        read() {},
        write(chunk, encoding, done) { queueMicrotask(() => { if (!client.destroyed) client.push(chunk); }); done(); },
        destroy(error, done) { if (!client.destroyed) client.destroy(); done(error); }
      });
      queueMicrotask(() => {
        if (!server) { client.destroy(Object.assign(new Error('Not listening'), { code: 'ECONNREFUSED' })); return; }
        server.connections.add(peer);
        peer.once('close', () => server.connections.delete(peer));
        server.accept(peer);
        client.emit('connect');
      });
      return client;
    }
  };
}

function loadCoordinator() {
  const source = fs.readFileSync(path.join(__dirname, '../src/coordinator.js'), 'utf8');
  const network = memoryNet();
  const module = { exports: {} };
  const context = vm.createContext({ module, exports: module.exports, process, Buffer, console, setTimeout, clearTimeout,
    /** @param {string} name */
    require(name) {
      if (name === 'node:net') return network;
      if (name === 'node:fs') return { ...fs, chmodSync() {} }; // Fake transport has no socket inode.
      if (name.startsWith('./')) return require(path.join(__dirname, '../src', name));
      return require(name);
    }
  });
  new vm.Script(source, { filename: 'coordinator.js' }).runInContext(context);
  return Object.assign(/** @type {typeof import('../src/coordinator')} */ (module.exports), { network });
}
/** @param {() => boolean} predicate */
async function until(predicate) {
  for (let n = 0; n < 100; n++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.fail('Coordinator did not converge');
}

test('shared toggles serialize, a joining window mirrors On, and owner handover preserves intent', async t => {
  const { Coordinator } = loadCoordinator();
  const identity = randomUUID();
  const spec = () => ({ command: process.execPath, args: [path.join(__dirname, 'fixtures/helper.js')], ready: true });
  const a = new Coordinator(identity, spec, () => {});
  const b = new Coordinator(identity, spec, () => {});
  const c = new Coordinator(identity, spec, () => {});
  t.after(async () => { await Promise.all([a.dispose(), b.dispose(), c.dispose()]); fs.rmSync(a.root, { recursive: true, force: true }); });
  await Promise.all([a.start(), b.start()]);
  assert.equal(Number(!!a.host) + Number(!!b.host), 1);
  assert.equal(a.state.phase, 'off');
  await Promise.all([a.command('toggle'), b.command('toggle')]);
  await until(() => a.state.phase === 'off' && b.state.phase === 'off');
  await a.command('set', true);
  await c.start();
  await until(() => c.state.phase === 'on');
  const owner = a.host ? a : b;
  const survivor = a.host ? b : a;
  await owner.dispose();
  await until(() => survivor.state.phase === 'on' && !!(survivor.host || c.host));
  await survivor.command('set', false);
  await until(() => c.state.phase === 'off');
});

test('same-window rapid toggles are queued instead of disconnecting', async t => {
  const { Coordinator } = loadCoordinator();
  const a = new Coordinator(randomUUID(), () => ({ command: process.execPath, args: [path.join(__dirname, 'fixtures/helper.js')], ready: true }), () => {});
  t.after(async () => { await a.dispose(); fs.rmSync(a.root, { recursive: true, force: true }); });
  await a.start();
  await Promise.all([a.command('toggle'), a.command('toggle'), a.command('toggle')]);
  assert.equal(a.state.phase, 'on');
});

test('an unauthenticated connection cannot activate the backend', async t => {
  const { Coordinator, readOwner, network } = loadCoordinator();
  let starts = 0;
  const a = new Coordinator(randomUUID(), () => { starts++; throw new Error('Must not execute'); }, () => {});
  t.after(async () => { await a.dispose(); fs.rmSync(a.root, { recursive: true, force: true }); });
  await a.start();
  const owner = readOwner(a.directory);
  assert.ok(owner);
  await new Promise(resolve => {
    const client = network.createConnection(owner.endpoint);
    client.once('connect', () => client.write(JSON.stringify({ type: 'hello', token: 'wrong', resume: true }) + '\n'));
    client.once('close', () => resolve(undefined));
  });
  assert.equal(starts, 0);
  assert.equal(a.state.phase, 'off');
});

test('concurrent windows replace a dead owner with one coordinator', async t => {
  const { Coordinator } = loadCoordinator();
  const identity = randomUUID();
  const a = new Coordinator(identity, () => { throw new Error('Must remain Off'); }, () => {});
  const b = new Coordinator(identity, () => { throw new Error('Must remain Off'); }, () => {});
  fs.mkdirSync(a.directory, { recursive: true, mode: 0o700 });
  const token = 'a'.repeat(64);
  const endpoint = process.platform === 'win32' ? `\\\\.\\pipe\\vscode-awake-${token}` : path.join(a.directory, 'socket');
  fs.writeFileSync(path.join(a.directory, 'owner.json'), JSON.stringify({ pid: 2147483647, token, endpoint }));
  t.after(async () => { await Promise.all([a.dispose(), b.dispose()]); fs.rmSync(a.root, { recursive: true, force: true }); });
  await Promise.all([a.start(), b.start()]);
  assert.equal(Number(!!a.host) + Number(!!b.host), 1);
  assert.equal(a.state.phase, 'off');
  assert.equal(b.state.phase, 'off');
});

test('pending handshakes count toward the connection limit and close with the host', async t => {
  const { Coordinator, readOwner, network } = loadCoordinator();
  const a = new Coordinator(randomUUID(), () => { throw new Error('Must remain Off'); }, () => {});
  /** @type {Duplex[]} */
  const clients = [];
  t.after(async () => {
    for (const client of clients) client.destroy();
    await a.dispose();
    fs.rmSync(a.root, { recursive: true, force: true });
  });
  await a.start();
  const owner = readOwner(a.directory);
  assert.ok(owner);
  for (let n = 0; n < 128; n++) clients.push(network.createConnection(owner.endpoint));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(clients.filter(client => !client.destroyed).length, 127, 'the owner plus pending handshakes must stay within 128 connections');
  await a.dispose();
  assert.ok(clients.every(client => client.destroyed), 'shutdown must close unauthenticated sockets too');
});

test('disposing during the first state response cannot retain a connection', async t => {
  const { Coordinator, network } = loadCoordinator();
  /** @type {Duplex | undefined} */
  let peer;
  let hello = false;
  const server = network.createServer(socket => {
    peer = socket;
    socket.on('data', () => { hello = true; });
  });
  server.listen('delayed-state', () => {});
  /** @type {import('../src/power').State[]} */
  const states = [];
  const a = new Coordinator(randomUUID(), () => { throw new Error('Must remain Off'); }, state => states.push(state));
  t.after(async () => { peer?.destroy(); await a.dispose(); server.close(() => {}); });
  const attaching = a.attach({ pid: process.pid, token: 'a'.repeat(64), endpoint: 'delayed-state' });
  a.connecting = attaching;
  await until(() => hello);
  const disposing = a.dispose();
  peer?.write(JSON.stringify({ type: 'state', phase: 'off', enabled: false }) + '\n');
  await assert.rejects(attaching, /connection closed/);
  await disposing;
  assert.equal(a.socket, undefined);
  assert.equal(states.length, 0, 'disposed windows must not receive state callbacks');
  assert.equal(peer?.destroyed, true);
});
