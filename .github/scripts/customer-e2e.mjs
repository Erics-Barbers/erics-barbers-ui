import { appendFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { request } from '@playwright/test';

const repository = 'Erics-Barbers/erics-barbers-ui';
const testApiOrigin = 'https://test-api.erics-barbers-luton.co.uk';
const requestTimeout = 15_000;

function requiredEnv(name, env) {
  if (!env[name]) throw new Error(`Missing ${name}.`);
  return env[name];
}

async function readGitHub(path, token) {
  const response = await fetch(
    `https://api.github.com/repos/${repository}${path}`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
      },
      redirect: 'error',
      signal: AbortSignal.timeout(requestTimeout),
    },
  );
  if (!response.ok) {
    throw new Error(`GitHub deployments API returned HTTP ${response.status}.`);
  }
  return response.json();
}

function getDeploymentOrigin(value) {
  if (typeof value !== 'string') return null;
  // Only the verified Vercel project may receive the bypass secret. The
  // deployment-specific URL remains pinned when the test alias moves.
  const valid = /^https:\/\/erics-barbers-[a-z0-9]+-fahmid-haques-projects\.vercel\.app\/?$/.test(value);
  return valid ? new URL(value).origin : null;
}

async function checkDeployment(origin, commit, bypassSecret, newContext) {
  const bootstrapContext = await newContext();
  const readinessUrl = `${origin}/api/test-ci/ready`;
  const options = { maxRedirects: 0, timeout: requestTimeout };

  try {
    await bootstrapContext.get(readinessUrl, {
      ...options,
      headers: {
        'x-vercel-protection-bypass': bypassSecret,
        'x-vercel-set-bypass-cookie': 'true',
      },
    });

    const { cookies } = await bootstrapContext.storageState();
    const hostname = new URL(origin).hostname;
    const storageState = {
      cookies: cookies.filter((cookie) => cookie.domain.replace(/^\./, '') === hostname),
      origins: [],
    };

    // Verify with exactly the host-scoped cookies the browser will receive.
    const browserContext = await newContext({ storageState });
    try {
      const response = await browserContext.get(readinessUrl, options);
      if (!response.ok()) {
        return { status: `UI readiness returned HTTP ${response.status()}` };
      }
      if ((await response.json()).commit !== commit) {
        return { status: 'UI commit did not match' };
      }
      return { origin, storageState };
    } finally {
      await browserContext.dispose();
    }
  } catch {
    // Playwright errors may include request headers. Keep them out of CI logs.
    return { status: 'UI readiness could not be checked' };
  } finally {
    await bootstrapContext.dispose();
  }
}

export async function findTestDeployment({
  commit,
  bypassSecret,
  github,
  newContext = (options) => request.newContext(options),
}) {
  const deployments = await github(
    `/deployments?sha=${commit}&environment=Preview&per_page=30`,
  );
  let status = 'No successful Vercel preview deployment for this commit';

  for (const deployment of deployments) {
    if (
      deployment.sha !== commit ||
      deployment.environment !== 'Preview' ||
      deployment.production_environment !== false ||
      deployment.creator?.login !== 'vercel[bot]' ||
      !Number.isSafeInteger(deployment.id)
    ) {
      continue;
    }

    const [latest] = await github(`/deployments/${deployment.id}/statuses?per_page=1`);
    if (latest?.state !== 'success' || latest.environment !== 'Preview') continue;

    const origin = getDeploymentOrigin(latest.environment_url);
    if (!origin) continue;

    const candidate = await checkDeployment(origin, commit, bypassSecret, newContext);
    if (candidate.origin) return candidate;
    status = candidate.status;
  }

  return { status };
}

async function waitFor(label, timeout, check) {
  const deadline = Date.now() + timeout;
  let result;
  do {
    result = await check();
    if (!result.status) return result;
    await delay(Math.min(10_000, Math.max(0, deadline - Date.now())));
  } while (Date.now() < deadline);

  throw new Error(`${label} timed out. ${result.status}.`);
}

export async function resetTestData(token, fetchRequest = fetch) {
  const response = await fetchRequest(`${testApiOrigin}/internal/automation/reset`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error',
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) throw new Error(`Test API reset returned HTTP ${response.status}.`);
  if ((await response.json()).fixtureVersion !== 'customer-e2e-v1') {
    throw new Error('The test API did not confirm the expected fixture version.');
  }
}

async function run(mode, env) {
  if (
    env.GITHUB_REPOSITORY?.toLowerCase() !== repository.toLowerCase() ||
    env.GITHUB_REF !== 'refs/heads/test'
  ) {
    throw new Error('Customer E2E setup must run on the canonical UI test branch.');
  }

  if (mode === 'reset') {
    await resetTestData(requiredEnv('AUTOMATION_RESET_TOKEN', env));
    console.log('Isolated test data reset and fixtures verified.');
    return;
  }
  if (mode !== 'prepare') throw new Error('Expected prepare or reset.');

  const commit = requiredEnv('GITHUB_SHA', env);
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error('Invalid GITHUB_SHA.');
  const token = requiredEnv('GH_TOKEN', env);
  const bypassSecret = requiredEnv('VERCEL_AUTOMATION_BYPASS_SECRET', env);
  const stateFile = requiredEnv('CUSTOMER_E2E_STORAGE_STATE', env);
  const outputFile = requiredEnv('GITHUB_OUTPUT', env);

  const deployment = await waitFor('Vercel test deployment', 12 * 60_000, () =>
    findTestDeployment({ commit, bypassSecret, github: (path) => readGitHub(path, token) }),
  );
  await waitFor('Railway test API readiness', 3 * 60_000, async () => {
    try {
      const response = await fetch(`${testApiOrigin}/health/ready`, {
        redirect: 'error',
        signal: AbortSignal.timeout(requestTimeout),
      });
      return response.ok ? {} : { status: `Test API returned HTTP ${response.status}` };
    } catch {
      return { status: 'Test API could not be reached' };
    }
  });

  await writeFile(stateFile, JSON.stringify(deployment.storageState), { mode: 0o600 });
  await appendFile(outputFile, `base_url=${deployment.origin}\n`);
  console.log(`Verified the Vercel test deployment for ${commit} and the isolated API.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await run(process.argv[2], process.env);
  } catch (error) {
    // Report known status messages without dumping error objects or causes.
    console.error(error instanceof SyntaxError ? 'A service returned invalid JSON.' : error.message);
    process.exitCode = 1;
  }
}
