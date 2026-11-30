'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const { readMessages } = require('../src/protocol');

/** @param {import('node:stream').PassThrough} stream */
function socket(stream) { return /** @type {import('node:net').Socket} */ (/** @type {unknown} */ (stream)); }

test('protocol handles fragmented and multiple JSON frames', () => {
  const stream = new PassThrough();
  /** @type {unknown[]} */
  const messages = [];
  readMessages(socket(stream), value => messages.push(value));
  stream.write('{"value":');
  stream.write('1}\n{"value":2}\n');
  assert.deepEqual(messages, [{ value: 1 }, { value: 2 }]);
  stream.destroy();
});
test('protocol rejects malformed JSON and oversized partial frames', () => {
  for (const data of ['not json\n', 'x'.repeat(8193), 'x'.repeat(8193) + '\n']) {
    const stream = new PassThrough();
    readMessages(socket(stream), () => assert.fail('Invalid data must not reach the handler'));
    stream.write(data);
    assert.equal(stream.destroyed, true);
  }
});
