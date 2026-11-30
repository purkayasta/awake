'use strict';

// Synthetic helper only; never changes OS power state.
if (process.argv[2] === 'crlf') {
  process.stdout.write('AWAKE_READY\r\n');
  process.stdin.resume();
} else if (process.argv[2] === 'fail') {
  process.stderr.write('Permission denied by test fixture\n');
  process.exitCode = 2;
} else if (process.argv[2] === 'exit') {
  process.stdout.write('AWAKE_READY\n');
  setTimeout(() => process.exit(3), 100);
} else if (process.argv[2] === 'never-ready') {
  require('node:fs').writeFileSync(process.argv[3], String(process.pid));
  process.on('SIGTERM', () => {});
  process.stdin.resume();
  process.stdin.on('end', () => { setInterval(() => {}, 1000); });
} else if (process.argv[2] === 'stuck') {
  process.on('SIGTERM', () => {});
  process.stdout.write('AWAKE_READY\n');
  process.stdin.resume();
  process.stdin.on('end', () => { setInterval(() => {}, 1000); });
} else {
  process.stdout.write('AWAKE_READY\n');
  process.stdin.resume();
}
