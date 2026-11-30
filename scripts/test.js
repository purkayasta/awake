'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
// Expand test paths without relying on the Windows command shell to expand globs.
const directory = path.resolve(__dirname, '../test');
const files = fs.readdirSync(directory).filter(name => name.endsWith('.test.js')).sort().map(name => path.join(directory, name));
if (!files.length) throw new Error('No test files found.');
const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', timeout: 60000 });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
