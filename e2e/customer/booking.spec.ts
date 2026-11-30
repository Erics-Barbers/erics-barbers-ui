import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Europe/London' });

test('customer can create a guest booking and see the confirmation', async ({
  page,
}, testInfo) => {
  const barberName = 'Automation Eric';
  const serviceName = 'Automation Haircut';
  const customerName = 'Automation Booking Guest';
  const customerEmail = `e2e.booking.${testInfo.project.name}@example.test`;

  await page.goto('/');
  await page.getByRole('link', { name: 'Book Now', exact: true }).click();
  await page.getByRole('link', { name: 'Start booking' }).click();
  await expect(
    page.getByRole('heading', { name: 'Create a booking' }),
  ).toBeVisible();

  await page.getByRole('button', { name: barberName }).click();
  const firstAvailableTime = page
    .getByRole('button', { name: /^\d{2}:\d{2}$/ })
    .first();
  const selectedTime = await firstAvailableTime.innerText();
  await firstAvailableTime.click();

  await page
    .getByRole('button')
    .filter({ has: page.getByText(serviceName, { exact: true }) })
    .click();
  await page.getByLabel('Name', { exact: true }).fill(customerName);
  await page.getByLabel('Email', { exact: true }).fill(customerEmail);
  await page.getByLabel('Phone', { exact: true }).fill('07700900123');
  await page.getByRole('button', { name: 'Confirm booking' }).click();

  const confirmation = page.getByRole('main');
  await expect(
    confirmation.getByRole('heading', { name: 'Booking created' }),
  ).toBeVisible();
  await expect(confirmation.getByText('CONFIRMED', { exact: true })).toBeVisible();
  await expect(confirmation.getByText(barberName, { exact: true })).toBeVisible();
  await expect(confirmation.getByText(serviceName, { exact: true })).toBeVisible();
  await expect(confirmation.getByText(customerName, { exact: true })).toBeVisible();
  await expect(
    confirmation.getByText(customerEmail, { exact: true }),
  ).toBeVisible();
  await expect(confirmation.getByText(selectedTime)).toBeVisible();
  await expect(
    confirmation.getByText(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i),
  ).toBeVisible();
});
