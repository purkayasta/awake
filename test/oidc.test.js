'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
// Load the CLI internals at runtime so checkJs does not check upstream compiled JS.
const { getOIDCCredential } = require(require.resolve('@vscode/vsce/out/oidc'));

test('publishing tool sends the versioned Marketplace OIDC contract', async () => {
  let exchanged = false;
  const credential = await getOIDCCredential(require('../package.json').publisher, {
    environment: { GITHUB_ACTIONS: 'true', ACTIONS_ID_TOKEN_REQUEST_URL: 'https://github.invalid/token', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'test-request' },
    /** @param {string} url @param {{method: string, headers: Record<string, string>, body?: string}} request */
    async request(url, request) {
      if (request.method === 'GET') {
        assert.equal(new URL(url).searchParams.get('audience'), 'marketplace.visualstudio.com');
        return { statusCode: 200, readBody: async () => JSON.stringify({ value: 'test-jwt' }) };
      }
      assert.equal(url, 'https://marketplace.visualstudio.com/_apis/gallery/token?api-version=7.2-preview.1');
      assert.equal(request.headers.Authorization, 'FederatedToken test-jwt');
      assert.deepEqual(JSON.parse(request.body || '{}'), { publisherName: 'pritompurkayasta' });
      exchanged = true;
      return { statusCode: 200, readBody: async () => JSON.stringify({ credential: 'test-session' }) };
    }
  });
  assert.ok(exchanged);
  assert.equal(credential, 'test-session');
});
