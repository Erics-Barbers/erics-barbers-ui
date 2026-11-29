import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findTestDeployment, resetTestData } from './customer-e2e.mjs';

const commit = 'a'.repeat(40);
const origin = 'https://erics-barbers-abc123-fahmid-haques-projects.vercel.app';
const host = new URL(origin).hostname;
const bypassSecret = 'synthetic-bypass-secret';
const preview = {
  id: 12,
  sha: commit,
  environment: 'Preview',
  production_environment: false,
  creator: { login: 'vercel[bot]' },
};

function githubStub(deployments, status) {
  return async (path) => path.startsWith('/deployments?') ? deployments : [status];
}

test('ignores production, stale builds, other integrations and unexpected deployment URLs', async () => {
  const github = githubStub([
    { ...preview, id: 1, environment: 'Production' },
    { ...preview, id: 2, production_environment: true },
    { ...preview, id: 3, sha: 'b'.repeat(40) },
    { ...preview, id: 4, creator: { login: 'other[bot]' } },
    preview,
  ], { state: 'success', environment: 'Preview', environment_url: `${origin}.example.net` });

  const result = await findTestDeployment({
    commit,
    bypassSecret,
    github,
    newContext: () => assert.fail('An unexpected deployment received the bypass secret'),
  });

  assert.match(result.status, /No successful Vercel preview/);
});

test('uses the bypass only on the verified host and passes only host-scoped cookies to Playwright', async () => {
  const calls = [];
  const contexts = [];
  const goodCookie = { name: 'bypass', value: 'synthetic', domain: host };
  const github = githubStub([preview], { state: 'success', environment: 'Preview', environment_url: origin });
  const newContext = async (contextOptions) => {
    contexts.push(contextOptions);
    return {
      async get(url, options) {
        calls.push({ url, options });
        return { ok: () => true, json: async () => ({ commit }) };
      },
      storageState: async () => ({ cookies: [goodCookie, { domain: '.vercel.app' }] }),
      dispose: async () => {},
    };
  };

  const result = await findTestDeployment({ commit, bypassSecret, github, newContext });

  assert.deepEqual(result, { origin, storageState: { cookies: [goodCookie], origins: [] } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, `${origin}/api/test-ci/ready`);
  assert.equal(calls[0].options.headers['x-vercel-protection-bypass'], bypassSecret);
  assert.equal(calls[0].options.maxRedirects, 0);
  assert.equal(calls[1].options.headers, undefined);
  assert.deepEqual(contexts, [undefined, { storageState: result.storageState }]);
});

test('requires the readiness endpoint to confirm the exact commit', async () => {
  const github = githubStub([preview], { state: 'success', environment: 'Preview', environment_url: origin });
  const newContext = async () => ({
    get: async () => ({ ok: () => true, json: async () => ({ commit: 'b'.repeat(40) }) }),
    storageState: async () => ({ cookies: [] }),
    dispose: async () => {},
  });

  const result = await findTestDeployment({ commit, bypassSecret, github, newContext });

  assert.equal(result.status, 'UI commit did not match');
});

test('resets only the isolated test host and requires the expected fixture version', async () => {
  const token = 'synthetic-reset-token';
  const fetchRequest = async (url, options) => {
    assert.equal(url, 'https://test-api.erics-barbers-luton.co.uk/internal/automation/reset');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    return Response.json({ fixtureVersion: 'customer-e2e-v1' });
  };

  await resetTestData(token, fetchRequest);
  await assert.rejects(resetTestData(token, async () => new Response(null, { status: 401 })), /HTTP 401/);
  await assert.rejects(resetTestData(token, async () => Response.json({})), /expected fixture version/);
});
