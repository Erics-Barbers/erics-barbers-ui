const testApiOrigin = 'https://test-api.erics-barbers-luton.co.uk';
const headers = { 'Cache-Control': 'no-store' };

export const dynamic = 'force-dynamic';

export function GET() {
  if (
    process.env.VERCEL_ENV !== 'preview' ||
    process.env.VERCEL_GIT_COMMIT_REF !== 'test'
  ) {
    return new Response(null, { status: 404, headers });
  }

  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '');

  if (!commit || !/^[a-f0-9]{40}$/.test(commit) || apiUrl !== testApiOrigin) {
    return new Response(null, { status: 503, headers });
  }

  return Response.json({ commit }, { headers });
}
