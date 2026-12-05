import { expect, test } from '@playwright/test';

test('customer can reach password recovery from login', async ({ page }) => {
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Log in to your account' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test('customer can reveal and hide the login password', async ({ page }) => {
  await page.goto('/login');

  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toHaveAttribute('type', 'password');
  await password.fill('ExamplePassword1!');

  const showPassword = page.getByRole('button', { name: 'Show password' });
  await expect(showPassword).toHaveAttribute('type', 'button');
  await showPassword.click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('ExamplePassword1!');

  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue('ExamplePassword1!');
});

test('customer can reveal and hide each reset password field independently', async ({
  page,
}) => {
  await page.goto('/reset-password?token=example-test-token');

  const newPassword = page.getByLabel('New password', { exact: true });
  const confirmPassword = page.getByLabel('Confirm password', { exact: true });
  await expect(newPassword).toHaveAttribute('type', 'password');
  await expect(confirmPassword).toHaveAttribute('type', 'password');
  await newPassword.fill('ExamplePassword1!');
  await confirmPassword.fill('ExamplePassword1!');

  await page.getByRole('button', { name: 'Show new password' }).click();
  await expect(newPassword).toHaveAttribute('type', 'text');
  await expect(confirmPassword).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Hide new password' }).click();

  await page.getByRole('button', { name: 'Show confirm password' }).click();
  await expect(newPassword).toHaveAttribute('type', 'password');
  await expect(confirmPassword).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide confirm password' }).click();
  await expect(confirmPassword).toHaveAttribute('type', 'password');
  await expect(confirmPassword).toHaveValue('ExamplePassword1!');
});
