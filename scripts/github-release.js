'use strict';

const { execFileSync, spawnSync } = require('node:child_process');
const { version } = require('../package.json');
const tag = `v${version}`;
const sha = process.env.RELEASE_SHA;
if (!sha || !/^[a-f0-9]{40}$/.test(sha)) throw new Error('RELEASE_SHA must be the successful CI revision.');
/** @param {string[]} args */
const gh = args => execFileSync('gh', args, { encoding: 'utf8' });
const result = spawnSync('gh', ['release', 'view', tag, '--json', 'assets,isDraft'], { encoding: 'utf8' });
if (result.error) throw result.error;
if (result.status !== 0 && result.status !== 1) throw new Error(result.stderr || 'Cannot inspect GitHub Release.');
// Keep a new release hidden until its download is available.
if (result.status === 1) {
  gh(['release', 'create', tag, '--target', sha, '--title', `Code Awake ${version}`, '--generate-notes', '--draft']);
}
const release = result.status === 0 ? JSON.parse(result.stdout) : { assets: [], isDraft: true };
if (!release.assets.some(/** @param {{name: string}} asset */ asset => asset.name === 'awake.vsix')) {
  gh(['release', 'upload', tag, 'artifacts/awake.vsix']);
}
if (release.isDraft) gh(['release', 'edit', tag, '--draft=false']);
