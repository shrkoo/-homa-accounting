import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/**', async route => {
    const path = new URL(route.request().url()).pathname.split('/').pop();
    const body = route.request().postDataJSON?.() || {};
    if (path === 'forgot' || path === 'resend-reset') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    }
    if (path === 'verify-reset') {
      if (body.code !== '123456') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'کد واردشده درست نیست. ۴ تلاش باقی مانده است.' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, resetToken: 'test-short-lived-token' }) });
    }
    if (path === 'reset') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    if (path === 'me') return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Unauthorized' }) });
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'Not found' }) });
  });
  await page.goto('/');
});

for (const width of [360, 393, 430]) {
  test('three-step reset flow fits mobile width ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.locator('#go-forgot').click();
    await expect(page.locator('#forgot')).toBeVisible();
    await expect(page.locator('#forgot input[name="email"]')).toBeVisible();
    await page.locator('#forgot-email').fill('sample@gmail.com');
    await page.locator('#forgot button[type="submit"]').click();
    await expect(page.locator('#reset-verify')).toBeVisible();
    await expect(page.locator('#reset-password')).not.toBeVisible();
    await expect(page.locator('#reset-confirm')).not.toBeVisible();
    await expect(page.locator('#change-email')).toHaveText('تغییر ایمیل');
    await expect(page.locator('#reset-email-hint')).toContainText('sa***@gmail.com');
    await expect(page.locator('.otp-digit')).toHaveCount(6);
    for (const [i, digit] of ['1','2','3','4','5','6'].entries()) await page.locator('.otp-digit').nth(i).fill(digit);
    await page.locator('#reset-verify button[type="submit"]').click();
    await expect(page.locator('#reset')).toBeVisible();
    await expect(page.locator('#reset input[name="password"]')).toBeVisible();
    await expect(page.locator('#reset input[name="confirm"]')).toBeVisible();
    await page.locator('#reset-password').fill('StrongPass123');
    await page.locator('#reset-confirm').fill('StrongPass123');
    await page.locator('#reset button[type="submit"]').click();
    await expect(page.locator('#login')).toBeVisible();
    await expect(page.locator('#notice')).toContainText('رمز با موفقیت تغییر کرد');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('wrong code stays on the verification screen and shows an error', async ({ page }) => {
  await page.locator('#go-forgot').click();
  await page.locator('#forgot-email').fill('sample@gmail.com');
  await page.locator('#forgot button[type="submit"]').click();
  for (const [i, digit] of ['9','9','9','9','9','9'].entries()) await page.locator('.otp-digit').nth(i).fill(digit);
  await page.locator('#reset-verify button[type="submit"]').click();
  await expect(page.locator('#reset-verify')).toBeVisible();
  await expect(page.locator('#notice')).toContainText('کد واردشده درست نیست');
});

test('full one-time-code autofill populates all six boxes and resend waits 60 seconds', async ({ page }) => {
  await page.clock.install();
  await page.locator('#go-forgot').click();
  await page.locator('#forgot-email').fill('sample@gmail.com');
  await page.locator('#forgot button[type="submit"]').click();
  const first = page.locator('.otp-digit').first();
  await first.fill('123456');
  await expect(page.locator('.otp-digit').nth(0)).toHaveValue('1');
  await expect(page.locator('.otp-digit').nth(5)).toHaveValue('6');
  await expect(page.locator('#resend')).toBeDisabled();
  await page.clock.runFor(60000);
  await expect(page.locator('#resend')).toBeEnabled();
  await page.locator('#resend').click();
  await expect(page.locator('#resend')).toBeDisabled();
});
