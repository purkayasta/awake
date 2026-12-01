'use strict';

const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { randomBytes, createHash } = require('node:crypto');
const { readMessages, send } = require('./protocol');
const { PowerController } = require('./power');

/** @param {unknown} error @param {string} code */
function isCode(error, code) { return !!error && typeof error === 'object' && 'code' in error && error.code === code; }
/** @param {number} pid */
function alive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { return !isCode(error, 'ESRCH'); }
}
/** @param {string} directory */
function privateDirectory(directory) {
  try { fs.mkdirSync(directory, { mode: 0o700 }); }
  catch (error) { if (!isCode(error, 'EEXIST')) throw error; }
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink() || (process.getuid && stat.uid !== process.getuid())) {
    throw new Error('Code Awake session directory is not owned by this user or is not a real directory.');
  }
  if (process.platform !== 'win32') fs.chmodSync(directory, 0o700);
}
/** @param {string} identity */
function sessionDirectory(identity) {
  const key = createHash('sha256').update(identity).digest('hex').slice(0, 24);
  const base = process.platform === 'darwin' ? '/tmp' : os.tmpdir();
  return path.join(base, `vscode-awake-${process.getuid?.() ?? 'user'}-${key}`);
}

/** @typedef {{pid: number, token: string, endpoint: string}} Owner */
/** @param {string} directory @returns {Owner | undefined} */
function readOwner(directory) {
  try {
    const filename = path.join(directory, 'owner.json');
    const stat = fs.lstatSync(filename);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2048) throw new Error('Invalid Code Awake owner file.');
    const owner = JSON.parse(fs.readFileSync(filename, 'utf8'));
    if (!Number.isSafeInteger(owner.pid) || owner.pid <= 0 || !/^[a-f0-9]{64}$/.test(owner.token)) {
      throw new Error('Invalid Code Awake owner metadata. Close VS Code and remove the Code Awake session directory.');
    }
    const expected = process.platform === 'win32'
      ? `\\\\.\\pipe\\vscode-awake-${owner.token}` : path.join(directory, 'socket');
    if (owner.endpoint !== expected) throw new Error('Invalid Code Awake IPC endpoint.');
    return owner;
  } catch (error) {
    if (isCode(error, 'ENOENT')) return undefined;
    throw error;
  }
}

/** One elected server lives inside a participating extension host. */
class Host {
  /** @param {string} directory @param {Owner} owner @param {() => import('./power').Invocation} invocation @param {(message: string) => void} log */
  constructor(directory, owner, invocation, log) {
    this.directory = directory;
    this.owner = owner;
    this.log = log;
    this.closing = false;
    /** @type {Set<import('node:net').Socket>} */
    this.clients = new Set();
    /** @type {Set<import('node:net').Socket>} */
    this.connections = new Set();
    this.queue = Promise.resolve();
    this.power = new PowerController(invocation, state => {
      log(`Power: ${state.phase}${state.error ? `: ${state.error}` : ''}`);
      for (const client of this.clients) send(client, { type: 'state', ...state });
    });
    this.server = net.createServer(socket => this.accept(socket));
  }
  async listen() {
    await new Promise((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(this.owner.endpoint, () => {
        this.server.removeListener('error', reject);
        this.server.on('error', error => this.log(`IPC server: ${error.message}`));
        resolve(undefined);
      });
    });
    if (process.platform !== 'win32') fs.chmodSync(this.owner.endpoint, 0o600);
  }
  /** @param {import('node:net').Socket} socket */
  accept(socket) {
    if (this.closing || this.connections.size >= 128) { socket.destroy(); return; }
    this.connections.add(socket);
    let authorized = false;
    let outstanding = 0;
    const authTimeout = setTimeout(() => socket.destroy(), 3000);
    socket.on('error', () => {});
    socket.once('close', () => { clearTimeout(authTimeout); this.clients.delete(socket); this.connections.delete(socket); });
    readMessages(socket, message => {
      if (!message || typeof message !== 'object') { socket.destroy(); return; }
      if (!authorized) {
        if (message.type !== 'hello' || message.token !== this.owner.token || typeof message.resume !== 'boolean') {
          socket.destroy(); return;
        }
        authorized = true;
        clearTimeout(authTimeout);
        this.clients.add(socket);
        if (message.resume) this.enqueue(async () => { await this.power.set(true); });
        send(socket, { type: 'state', ...this.power.state });
        return;
      }
      if (outstanding >= 16 || !Number.isSafeInteger(message.id) || message.id < 1 ||
          !['toggle', 'set'].includes(message.type) ||
          (message.type === 'set' && typeof message.enabled !== 'boolean')) {
        socket.destroy(); return;
      }
      outstanding++;
      this.enqueue(async () => {
        try {
          await this.power.set(message.type === 'toggle' ? !this.power.state.enabled : message.enabled);
          send(socket, { type: 'result', id: message.id });
        } catch (error) {
          send(socket, { type: 'result', id: message.id, error: error instanceof Error ? error.message : String(error) });
        } finally { outstanding--; }
      });
    });
  }
  /** @param {() => Promise<void>} operation */
  enqueue(operation) {
    this.queue = this.queue.then(async () => { if (!this.closing) await operation(); }).catch(error => this.log(String(error)));
  }
  async close() {
    this.closing = true;
    for (const socket of this.connections) socket.destroy();
    const closed = new Promise(resolve => this.server.close(() => resolve(undefined)));
    await this.queue;
    await this.power.set(false);
    await closed;
    // Only this host may delete its lease; a stale reaper never touches a live PID.
    if (readOwner(this.directory)?.token === this.owner.token) fs.rmSync(this.directory, { recursive: true, force: true });
  }
}

class Coordinator {
  /** @param {string} identity @param {() => import('./power').Invocation} invocation
   * @param {(state: import('./power').State) => void} changed @param {(message: string) => void} [log]
   */
  constructor(identity, invocation, changed, log = () => {}) {
    this.root = sessionDirectory(identity);
    this.directory = path.join(this.root, 'owner');
    this.invocation = invocation;
    this.changed = changed;
    this.log = log;
    /** @type {Host | undefined} */
    this.host = undefined;
    /** @type {import('node:net').Socket | undefined} */
    this.socket = undefined;
    /** @type {import('./power').State} */
    this.state = { phase: 'off', enabled: false };
    this.resume = false;
    this.disposed = false;
    this.nextId = 1;
    /** @type {Map<number, {resolve: () => void, reject: (error: Error) => void, timer: NodeJS.Timeout}>} */
    this.pending = new Map();
    /** @type {Promise<void> | undefined} */
    this.connecting = undefined;
    /** @type {NodeJS.Timeout | undefined} */
    this.retry = undefined;
  }
  async start() {
    privateDirectory(this.root);
    await this.connect();
  }
  /** @returns {Promise<void>} */
  connect() {
    if (!this.connecting) this.connecting = this.reconnect().finally(() => { this.connecting = undefined; });
    return this.connecting;
  }
  async reconnect() {
    let lastError = new Error('Code Awake coordinator is unavailable.');
    for (let attempt = 0; attempt < 40 && !this.disposed; attempt++) {
      try {
        let owner = readOwner(this.directory);
        if (!owner) {
          try {
            fs.mkdirSync(this.directory, { mode: 0o700 });
            owner = { pid: process.pid, token: randomBytes(32).toString('hex'), endpoint: '' };
            owner.endpoint = process.platform === 'win32'
              ? `\\\\.\\pipe\\vscode-awake-${owner.token}` : path.join(this.directory, 'socket');
            fs.writeFileSync(path.join(this.directory, 'owner.json'), JSON.stringify(owner), { mode: 0o600, flag: 'wx' });
            this.host = new Host(this.directory, owner, this.invocation, this.log);
            await this.host.listen();
          } catch (error) {
            if (!isCode(error, 'EEXIST')) {
              if (this.host) { await this.host.close(); this.host = undefined; }
              throw error;
            }
          }
          owner = readOwner(this.directory);
        }
        if (owner && !alive(owner.pid)) {
          // One reaper per old token prevents concurrent stale-owner replacement.
          const claim = path.join(this.directory, `reap-${owner.token}`);
          try {
            fs.mkdirSync(claim);
            if (readOwner(this.directory)?.token === owner.token) {
              const retired = path.join(this.root, `retired-${owner.token}`);
              fs.renameSync(this.directory, retired);
              fs.rmSync(retired, { recursive: true, force: true });
            }
          } catch (error) { if (!isCode(error, 'EEXIST') && !isCode(error, 'ENOENT')) throw error; }
          continue;
        }
        if (owner) { await this.attach(owner); return; }
      } catch (error) { lastError = error instanceof Error ? error : new Error(String(error)); }
      await new Promise(resolve => { this.retry = setTimeout(resolve, 75 + Math.floor(Math.random() * 50)); });
    }
    if (this.disposed) return;
    throw new Error(`${lastError.message} Close VS Code and retry. If recovery remains blocked, remove ${this.root} with VS Code closed.`);
  }
  /** @param {Owner} owner */
  attach(owner) {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection(owner.endpoint);
      let connected = false;
      const timeout = setTimeout(() => socket.destroy(new Error('Code Awake IPC handshake timed out.')), 1000);
      socket.on('error', error => { if (!connected) reject(error); else this.log(`IPC: ${error.message}`); });
      socket.once('connect', () => {
        if (this.disposed) { socket.destroy(); return; }
        send(socket, { type: 'hello', token: owner.token, resume: this.resume });
      });
      readMessages(socket, message => {
        if (this.disposed) { socket.destroy(); return; }
        if (message?.type === 'state' && ['off', 'starting', 'on', 'stopping', 'error'].includes(message.phase) &&
            typeof message.enabled === 'boolean' && (message.error === undefined || typeof message.error === 'string')) {
          if (!connected) { connected = true; clearTimeout(timeout); this.socket = socket; resolve(undefined); }
          this.state = { phase: message.phase, enabled: message.enabled, ...(message.error ? { error: message.error } : {}) };
          // A replacement owner's initial Off must not erase a surviving session's On intent.
          if (!(this.resume && message.phase === 'off')) this.resume = message.enabled;
          this.changed(this.state);
        } else if (message?.type === 'result' && Number.isSafeInteger(message.id)) {
          const request = this.pending.get(message.id);
          if (!request) return;
          clearTimeout(request.timer);
          this.pending.delete(message.id);
          if (message.error) request.reject(new Error(String(message.error)));
          else request.resolve();
        } else { socket.destroy(new Error('Invalid Code Awake IPC response.')); }
      });
      socket.once('close', () => {
        clearTimeout(timeout);
        if (!connected) { reject(new Error('Code Awake IPC connection closed.')); return; }
        if (this.socket === socket) this.socket = undefined;
        this.rejectPending(new Error('Code Awake coordinator disconnected. Retry the command after reconnection.'));
        if (!this.disposed) {
          this.changed({ phase: 'starting', enabled: this.resume });
          // Let an in-flight attach finish before electing a replacement.
          this.retry = setTimeout(() => { void this.connect().catch(error => this.report(error)); }, 100);
        }
      });
    });
  }
  /** @param {unknown} error */
  report(error) {
    const message = error instanceof Error ? error.message : String(error);
    this.state = { phase: 'error', enabled: false, error: message };
    this.changed(this.state);
    this.log(message);
  }
  /** @param {'toggle'|'set'} type @param {boolean} [enabled] */
  async command(type, enabled) {
    if (this.disposed) throw new Error('Code Awake has stopped.');
    if (!this.socket) await this.connect();
    if (!this.socket) throw new Error('Code Awake coordinator is unavailable.');
    const socket = this.socket;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Code Awake command timed out. Check logs before retrying.')); }, 10000);
      this.pending.set(id, { resolve: () => resolve(undefined), reject, timer });
      send(socket, { type, id, ...(type === 'set' ? { enabled } : {}) });
    });
  }
  /** @param {Error} error */
  rejectPending(error) {
    for (const entry of this.pending.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.pending.clear();
  }
  async dispose() {
    this.disposed = true;
    this.rejectPending(new Error('Code Awake has stopped.'));
    this.socket?.destroy();
    await this.connecting?.catch(error => this.log(String(error)));
    if (this.host) await this.host.close();
  }
}

module.exports = { Coordinator, sessionDirectory, readOwner };
