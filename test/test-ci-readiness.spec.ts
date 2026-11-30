import { GET } from '@/app/api/test-ci/ready/route';

const commit = 'a'.repeat(40);
const testEnvironment = {
  NODE_ENV: 'test' as const,
  VERCEL_ENV: 'preview',
  VERCEL_GIT_COMMIT_REF: 'test',
  VERCEL_GIT_COMMIT_SHA: commit,
  NEXT_PUBLIC_API_BASE_URL: 'https://test-api.erics-barbers-luton.co.uk',
};

afterEach(() => jest.restoreAllMocks());

test('reports the commit for the test deployment without caching it', async () => {
  jest.replaceProperty(process, 'env', {
    ...testEnvironment,
    NEXT_PUBLIC_API_BASE_URL: `${testEnvironment.NEXT_PUBLIC_API_BASE_URL}/`,
  });

  const response = GET();

  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual({ commit });
});

test.each([
  { VERCEL_ENV: 'production' },
  { VERCEL_GIT_COMMIT_REF: 'dev' },
])('is unavailable outside the test preview (%j)', (overrides) => {
  jest.replaceProperty(process, 'env', { ...testEnvironment, ...overrides });
  expect(GET().status).toBe(404);
});

test.each([
  { VERCEL_GIT_COMMIT_SHA: 'missing' },
  { NEXT_PUBLIC_API_BASE_URL: 'https://api.erics-barbers-luton.co.uk' },
  { NEXT_PUBLIC_API_BASE_URL: `${testEnvironment.NEXT_PUBLIC_API_BASE_URL}/wrong-path` },
])('fails readiness for an invalid commit or API target (%j)', (overrides) => {
  jest.replaceProperty(process, 'env', { ...testEnvironment, ...overrides });
  expect(GET().status).toBe(503);
});
