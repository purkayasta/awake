'use strict';

const path = require('node:path');
const { Coordinator } = require('../../src/coordinator');
const coordinator = new Coordinator(process.argv[2], () => ({ command: process.execPath,
  args: [path.join(__dirname, 'helper.js')], ready: true }), state => process.send?.({ type: 'state', state }));
/** @param {any} message */
async function receive(message) {
  try {
    if (message.type === 'close') {
      await coordinator.dispose();
      process.send?.({ type: 'closed' });
      process.disconnect();
    } else if (message.type === 'command') {
      await coordinator.command(message.command, message.enabled);
      process.send?.({ type: 'done', id: message.id });
    }
  } catch (error) { process.send?.({ type: 'failure', error: String(error) }); }
}
process.on('message', receive);
process.once('disconnect', () => { void coordinator.dispose(); });
void coordinator.start().then(() => process.send?.({ type: 'ready', owner: !!coordinator.host })).catch(error => {
  process.send?.({ type: 'failure', error: String(error) });
});
