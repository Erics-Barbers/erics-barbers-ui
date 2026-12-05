import { expect, test, type Page } from '@playwright/test';

async function signInCustomer(page: Page) {
  await page.goto('/login');
  // This account belongs to the isolated customer-e2e-v1 fixture set.
  await page
    .getByLabel('Email', { exact: true })
    .fill('e2e.customer@example.test');
  await page
    .getByLabel('Password', { exact: true })
    .fill('AutomationPassword1!');
  const [login] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/auth/login' &&
        response.request().method() === 'POST',
    ),
    page.getByRole('button', { name: 'Log in', exact: true }).click(),
  ]);
  expect(login.status()).toBe(200);
  await expect(
    page.getByRole('heading', { name: 'Personal Details' }),
  ).toBeVisible();
}

test('customer sees login when opening Account after logout', async ({
  page,
  isMobile,
}) => {
  await signInCustomer(page);

  const homepage = new URL('/', page.url()).href;
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() === homepage &&
        response.request().resourceType() === 'document' &&
        response.ok(),
    ),
    page.getByRole('button', { name: 'Logout', exact: true }).click(),
  ]);
  await expect(page).toHaveURL(homepage);

  const accountLink = page.getByRole('link', { name: 'Account', exact: true });
  if (isMobile) {
    // The fresh document can show the menu button before React handles clicks.
    const openMenu = page.getByRole('button', { name: 'Open menu' });
    await expect(async () => {
      if (!(await accountLink.isVisible())) await openMenu.click();
      await expect(accountLink).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10000 });
  }
  await accountLink.click();
  await expect(
    page.getByRole('heading', { name: 'Log in to your account' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'My Account' })).toHaveCount(
    0,
  );
  await expect(
    page.getByText('Could not load your account details.'),
  ).toHaveCount(0);
});

test('customer returns to login when the profile endpoint expires the session', async ({
  page,
  context,
}) => {
  await signInCustomer(page);
  await page.route('**/api/auth/profile', async (route) => {
    await context.clearCookies({ name: /^(accessToken|refreshToken)$/ });
    await route.fulfill({ status: 401, json: { message: 'Session expired' } });
  });

  const login = new URL('/login', page.url()).href;
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() === login &&
        response.request().resourceType() === 'document' &&
        response.ok(),
    ),
    page.reload({ waitUntil: 'commit' }),
  ]);
  await expect(
    page.getByRole('heading', { name: 'Log in to your account' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'My Account' })).toHaveCount(
    0,
  );
  await expect(
    page.getByText('Could not load your account details.'),
  ).toHaveCount(0);
});
