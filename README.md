# Eric's Barbers Web App

The Next.js customer, staff, and administration web client for Eric's Barbers. The application uses host-aware routing and a browser backend-for-frontend (BFF) for authentication.

This repository remains the production web experience alongside the separate React Native customer app. Responsive web support does not make this repository the mobile application's codebase.

## Current capabilities

- customer registration, email verification, login, email MFA, password recovery, profile, and logout
- HttpOnly access/refresh cookie handling through Next.js route handlers
- public services, barbers, availability, guest booking, and booking-management foundations
- authenticated customer booking-management foundations
- staff interface foundations, with some operational workflows still backed by sample/static data
- generated OpenAPI client and model types

## Technology

- Next.js 16 and React 19
- TypeScript
- Material UI and Tailwind CSS
- Jest and Testing Library
- OpenAPI-generated API code

## Architecture boundary

Browser authentication calls local Next.js routes under `/api/auth/*`. Those route handlers communicate with NestJS and own browser HttpOnly cookies, refresh retries, same-origin checks, and logout cleanup. Browser auth code must not bypass this boundary by calling NestJS auth endpoints directly.

The React Native app has a separate native authentication contract and communicates directly with NestJS. Business rules remain shared and are enforced by the API.

## Prerequisites

- Node.js 22
- npm
- a running Eric's Barbers API for integrated flows

## Install and run

```bash
npm install
npm run dev
```

The local customer site is normally available at [http://localhost:3000](http://localhost:3000).

## Important commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Regenerate the API client and build the application. |
| `npm run lint` | Run ESLint. |
| `npm run test` | Run the test suite. |
| `npm run test:e2e` | Run customer Playwright tests in desktop and mobile Chromium. |
| `npm run generate:api-client` | Generate client code from `api/api-spec.json`. |

The canonical contract belongs to the API repository at `openapi/openapi.json`. The web copy must be synchronized from that artifact rather than edited independently.

## Customer browser checks

For local checks, start the UI and its API, install Chromium with
`npx playwright install chromium`, then run `npm run test:e2e`. Set `BASE_URL`
to point at a different running customer UI. The guest booking test creates a
booking. It and the customer account checks require the `customer-e2e-v1`
synthetic fixtures in an isolated API database. CI prepares these fixtures before
running the suite. Local Playwright
reports retain failure traces, screenshots, and videos. Run
`node --test .github/scripts/customer-e2e.test.mjs` to verify the deployment
selection and reset logic with test doubles.

The **Customer E2E** check runs on pushes to the canonical `test` branch. It
uses the exact Vercel deployment URL from GitHub's deployment status, verifies
the UI commit and isolated API target, waits for Railway readiness, and resets
the synthetic fixtures before running Playwright. The job uses a single shared
concurrency group. Use that group for any additional workflow that resets this
test database.

Once the workflow file reaches `main`, open **Customer E2E on demand** in
GitHub Actions, choose **Run workflow**, and select `test`. From the CLI, run
`gh workflow run customer-e2e-on-demand.yml --ref test`. This starts the same
suite against the current test deployment and uses the same concurrency group
as the automatic run. Pushes to `test` supply the **Customer E2E** check required
for promotion to `main`.

Before the first run, configure the `customer-e2e-test` GitHub Actions
environment for the `test` branch with these secrets:

| Secret | Value |
| --- | --- |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Dedicated Vercel Protection Bypass for Automation secret for browser CI. |
| `AUTOMATION_RESET_TOKEN` | The bearer token configured on the isolated Railway test API. |

Vercel must expose its system environment variables to `test` previews and set
`NEXT_PUBLIC_API_BASE_URL` to `https://test-api.erics-barbers-luton.co.uk` for
that branch. The CI report contains source locations, browser profiles, test
outcomes, and durations. Raw browser logs, screenshots, videos, and network
traces may contain protected deployment cookies or booking references, so the
job publishes only the HTML summary.

## Structure

```text
app/                 routes, UI, and Next.js BFF route handlers
api/api-spec.json    synchronized copy of the API-owned OpenAPI contract
api/generated/       generated API client
api/repositories/    web data-access wrappers
test/                focused web and BFF tests
proxy.ts             host routing, route protection, and refresh behavior
```

See [authentication notes](docs/authentication.md) for the implemented browser flow and the central [architecture documentation](https://github.com/Erics-Barbers/erics-barbers-docs) for shared requirements, roadmaps, and ADRs.
