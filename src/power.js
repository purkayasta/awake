'use strict';

const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');

/** @typedef {{command: string, args: string[], ready: boolean}} Invocation */

/** @param {string} root @param {NodeJS.Platform} [platform] @param {string} [arch] @returns {Invocation} */
function invocation(root, platform = process.platform, arch = process.arch) {
  if (platform === 'darwin') {
    return { command: '/usr/bin/caffeinate', args: ['-i', '-w', String(process.pid)], ready: false };
  }
  if (platform === 'win32') {
    if (!['x64', 'arm64'].includes(arch)) throw new Error(`Windows ${arch} is not supported. Use x64 or ARM64 VS Code.`);
    const command = path.join(root, 'native', 'bin', arch, 'awake-helper.exe');
    if (!existsSync(command)) throw new Error('The Windows helper is missing. Install an official release containing the native binaries.');
    return { command, args: [], ready: true };
  }
  if (platform === 'linux') {
    const command = ['/usr/bin/systemd-inhibit', '/bin/systemd-inhibit'].find(existsSync);
    if (!command) throw new Error('systemd-inhibit is missing. Awake needs a systemd/logind Linux desktop.');
    return {
      command,
      args: ['--what=sleep', '--mode=block', '--who=Awake', '--why=VS Code Awake is enabled',
        '--no-ask-password', '/bin/sh', '-c', "printf 'AWAKE_READY\\n'; exec /bin/cat >/dev/null"],
      ready: true
    };
  }
  throw new Error(`Awake does not support ${platform}. Use desktop VS Code on macOS, Windows, or Linux.`);
}

/** Start a single pipe-bound helper, with bounded startup and shutdown.
 * @param {Invocation} spec
 * @param {(error: Error) => void} lost
 * @returns {Promise<{stop: () => Promise<void>, pid: number | undefined}>}
 */
function launch(spec, lost) {
  return new Promise((resolve, reject) => {
    const child = spawn(spec.command, spec.args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let ready = false;
    let stopping = false;
    let settled = false;
    let diagnostic = '';
    let output = '';
    /** @type {NodeJS.Timeout | undefined} */
    let grace;
    let exited = false;
    /** @type {() => void} */
    let finishExit;
    const exit = new Promise(resolveExit => { finishExit = () => resolveExit(undefined); });
    const timer = setTimeout(() => fail(new Error('Sleep prevention did not start within 5 seconds. See Awake logs.')), 5000);
    function cleanupTimers() { clearTimeout(timer); clearTimeout(grace); }
    /** @param {Error} error */
    function fail(error) {
      cleanupTimers();
      if (!settled) { settled = true; reject(error); }
      stopping = true;
      child.stdin.destroy();
      if (!exited) child.kill('SIGKILL');
    }
    async function stop() {
      stopping = true;
      cleanupTimers();
      if (exited) return;
      child.stdin.end();
      // caffeinate waits for the owner PID rather than stdin.
      if (!spec.ready) child.kill();
      const force = setTimeout(() => child.kill('SIGKILL'), 1500);
      let deadline;
      const timedOut = new Promise((_, rejectStop) => {
        deadline = setTimeout(() => rejectStop(new Error('Helper did not exit after termination.')), 3000);
      });
      try { await Promise.race([exit, timedOut]); }
      finally { clearTimeout(force); clearTimeout(deadline); }
    }
    function accept() {
      if (settled || exited) return;
      ready = true;
      settled = true;
      cleanupTimers();
      resolve({ stop, pid: child.pid });
    }
    child.stderr.on('data', data => { diagnostic = (diagnostic + data.toString()).slice(-4096); });
    child.stdout.on('data', data => {
      output = (output + data.toString()).slice(-4096);
      if (spec.ready && /^AWAKE_READY\r?\n/.test(output)) accept();
    });
    child.stdin.on('error', () => {}); // Exit/error below supplies the useful diagnostic.
    child.once('spawn', () => {
      // caffeinate has no readiness protocol; catch immediate utility failures.
      if (!spec.ready) grace = setTimeout(accept, 150);
    });
    child.on('error', error => {
      if (!settled) fail(error);
      else if (!stopping) lost(error);
    });
    child.once('exit', (code, signal) => {
      exited = true;
      finishExit();
      cleanupTimers();
      const error = new Error(`Sleep prevention exited (${signal || code}). ${diagnostic.trim() || 'Check OS permissions and power policy.'}`);
      if (!ready) fail(error);
      else if (!stopping) lost(error);
    });
  });
}

/** @typedef {{phase: 'off'|'starting'|'on'|'stopping'|'error', enabled: boolean, error?: string}} State */

class PowerController {
  /** @param {() => Invocation} getInvocation @param {(state: State) => void} changed */
  constructor(getInvocation, changed) {
    this.getInvocation = getInvocation;
    this.changed = changed;
    /** @type {State} */
    this.state = { phase: 'off', enabled: false };
    /** @type {Awaited<ReturnType<typeof launch>> | undefined} */
    this.helper = undefined;
  }
  /** @param {State} state */
  update(state) { this.state = state; this.changed(state); }
  /** Commands are serialized by the coordinator. @param {boolean} enabled */
  async set(enabled) {
    if (enabled && this.state.phase === 'on') return;
    if (!enabled && this.state.phase === 'off') return;
    this.update({ phase: enabled ? 'starting' : 'stopping', enabled });
    try {
      if (enabled) {
        // A failed stop must not allow a second backend to start.
        await this.helper?.stop();
        this.helper = undefined;
        this.helper = await launch(this.getInvocation(), error => {
          this.update({ phase: 'error', enabled: false, error: error.message });
        });
        this.update({ phase: 'on', enabled: true });
      } else {
        await this.helper?.stop();
        this.helper = undefined;
        this.update({ phase: 'off', enabled: false });
      }
    } catch (error) {
      this.update({ phase: 'error', enabled: false, error: error instanceof Error ? error.message : String(error) });
      throw error;
    }
  }
}

module.exports = { invocation, launch, PowerController };
