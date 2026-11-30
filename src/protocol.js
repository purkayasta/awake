'use strict';

const MAX_FRAME = 8192;

/** Bounded newline-delimited JSON; byte limits also cover partial frames.
 * @param {import('node:net').Socket} socket
 * @param {(value: any) => void} receive
 */
function readMessages(socket, receive) {
  let pending = Buffer.alloc(0);
  socket.on('data', chunk => {
    pending = Buffer.concat([pending, chunk]);
    let end;
    while ((end = pending.indexOf(10)) !== -1) {
      if (end > MAX_FRAME) { socket.destroy(); return; }
      const frame = pending.subarray(0, end);
      pending = pending.subarray(end + 1);
      try { receive(JSON.parse(frame.toString('utf8'))); }
      catch { socket.destroy(); return; }
      if (socket.destroyed) return;
    }
    if (pending.length > MAX_FRAME) socket.destroy();
  });
}

/** @param {import('node:net').Socket} socket @param {unknown} value */
function send(socket, value) {
  if (socket.destroyed) return;
  // Slow or unresponsive clients must not grow an unbounded write queue.
  if (socket.writableLength > MAX_FRAME * 4) { socket.destroy(); return; }
  socket.write(JSON.stringify(value) + '\n');
}

module.exports = { readMessages, send };
