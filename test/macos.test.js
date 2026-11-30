'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { invocation, launch } = require('../src/power');

test('macOS caffeinate creates an idle-sleep assertion and releases it on stop', { skip: process.platform !== 'darwin' }, async () => {
  const helper = await launch(invocation('.'), () => {});
  const marker = `pid ${helper.pid}(caffeinate)`;
  try {
    const assertions = execFileSync('/usr/bin/pmset', ['-g', 'assertions'], { encoding: 'utf8', timeout: 3000 });
    const line = assertions.split('\n').find(line => line.includes(marker));
    assert.ok(line, 'caffeinate should hold a visible OS assertion');
    assert.match(line, /PreventUserIdleSystemSleep/);
  } finally { await helper.stop(); }
  const after = execFileSync('/usr/bin/pmset', ['-g', 'assertions'], { encoding: 'utf8', timeout: 3000 });
  assert.equal(after.includes(marker), false, 'helper assertion must disappear after stop');
});
