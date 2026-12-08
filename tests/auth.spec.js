import { test, expect } from '@playwright/test';

const user = { id: 'u-test', name: 'کاربر آزمایشی', email: 'test@example.com', country: 'IR', currency: 'IRT' };

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname.split('/').pop();
    if (path === 'me' && route.request().method() === 'GET') {
      return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'برای ادامه وارد حساب خود شوید.', reasonCode: 'UNAUTHORIZED', requestId: 'test-request-id' }) });
    }
    const responses = {
      register: { success: true },
      verify: { user },
      login: { user },
      resend: { success: true },
      forgot: { success: true },
      'resend-reset': { success: true },
      'verify-reset': { success: true, resetToken: 'one-time-test-token' },
      reset: { success: true },
      logout: { success: true },
    };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(responses[path] || { success: true }) });
  });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => window.HomaReady === true && window.HomaRegionalReady === true)).toBe(true);
});

test('registration reaches the email verification screen', async ({ page }) => {
  await page.locator('#go-register').click();
  await page.locator('#reg-name').fill('کاربر آزمایشی');
  await page.locator('#reg-email').fill('test@example.com');
  await page.locator('#regpass').fill('StrongPass123');
  await page.locator('#regconfirm').fill('StrongPass123');
  await page.locator('#register-step1 button[type=submit]').click();
  await page.locator('#country-search').fill('ایران');
  await page.locator('#country-options [data-country="IR"]').click();
  await page.locator('#register-step2 button[type=submit]').click();
  await expect(page.locator('#verify')).toBeVisible();
  await expect(page.locator('#verify-code')).toBeVisible();
});

test('email verification submits the six digit code', async ({ page }) => {
  await page.locator('#go-register').click();
  await page.locator('#reg-name').fill('کاربر آزمایشی');
  await page.locator('#reg-email').fill('test@example.com');
  await page.locator('#regpass').fill('StrongPass123');
  await page.locator('#regconfirm').fill('StrongPass123');
  await page.locator('#register-step1 button[type=submit]').click();
  await page.locator('#country-search').fill('ایران');
  await page.locator('#country-options [data-country="IR"]').click();
  await page.locator('#register-step2 button[type=submit]').click();
  await page.locator('#verify-code').fill('123456');
  await page.locator('#verify button[type=submit]').click();
  await expect(page.locator('#welcome')).toBeVisible();
});

test('login submits email and password', async ({ page }) => {
  await page.locator('#login-email').fill('test@example.com');
  await page.locator('#loginpass').fill('StrongPass123');
  await page.locator('#login button[type=submit]').click();
  await expect(page.locator('#welcome')).toBeVisible();
});

test('password recovery uses email, code verification, then new password', async ({ page }) => {
  await page.locator('#go-forgot').click();
  await page.locator('#forgot-email').fill('test@example.com');
  await page.locator('#forgot button[type=submit]').click();
  await expect(page.locator('#reset-verify')).toBeVisible();
  const digits = page.locator('#reset-verify .otp-digit');
  for (let i = 0; i < 6; i++) await digits.nth(i).fill(String(i + 1));
  await page.locator('#reset-verify button[type=submit]').click();
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset-password').fill('NewStrongPass123');
  await page.locator('#reset-confirm').fill('NewStrongPass123');
  await page.locator('#reset button[type=submit]').click();
  await expect(page.locator('#login')).toBeVisible();
});

test('country selection applies regional defaults', async ({ page }) => {
  await page.locator('#go-register').click();
  await page.locator('#reg-name').fill('کاربر آزمایشی');
  await page.locator('#reg-email').fill('test@example.com');
  await page.locator('#regpass').fill('StrongPass123');
  await page.locator('#regconfirm').fill('StrongPass123');
  await page.locator('#register-step1 button[type=submit]').click();
  await page.locator('#country-search').fill('Germany');
  await page.locator('#country-options [data-country="DE"]').click();
  await expect(page.locator('#country')).toHaveValue('DE');
  await expect(page.locator('#language')).toHaveValue('de');
  await expect(page.locator('#currency')).toHaveValue('EUR');
  await expect(page.locator('#calendar')).toHaveValue('gregory');
  await expect(page.locator('#locale')).toHaveValue('de-DE');
  await expect(page.locator('#date-format')).not.toHaveValue('');
  await expect(page.locator('#number-format')).not.toHaveValue('');
  await expect(page.locator('#week-start')).toHaveValue('1');
  await expect(page.locator('#numbering-system')).toHaveValue('latn');
});


test('business account onboarding requires and submits business name', async ({ page }) => {
  let registrationBody;
  page.on('request', request => {
    if (request.url().endsWith('/api/auth/register')) registrationBody = JSON.parse(request.postData() || '{}');
  });
  await page.locator('#go-register').click();
  await page.locator('#reg-name').fill('کاربر آزمایشی');
  await page.locator('#reg-email').fill('business@example.com');
  await page.locator('#regpass').fill('StrongPass123');
  await page.locator('#regconfirm').fill('StrongPass123');
  await page.locator('#register-step1 button[type=submit]').click();
  await page.locator('#account-type').selectOption('business');
  await expect(page.locator('#business-name-field')).toBeVisible();
  await page.locator('#business-name').fill('Acme Studio');
  await page.locator('#country-search').fill('Germany');
  await page.locator('#country-options [data-country="DE"]').click();
  await page.locator('#register-step2 button[type=submit]').click();
  await expect(page.locator('#verify')).toBeVisible();
  expect(registrationBody.account_type).toBe('business');
  expect(registrationBody.business_name).toBe('Acme Studio');
});


test('country directory contains all 249 ISO countries with local SVG flag references', async ({ page }) => {
  const result = await page.evaluate(() => {
    const countries = window.HomaRegional.getCountries('fa');
    const failures = countries.filter(country => { try { return window.HomaRegional.resolveCountry(country.code).country !== country.code; } catch { return true; } });
    return { count: countries.length, unique: new Set(countries.map(x => x.code)).size, flags: countries.every(x => x.flagUrl.startsWith('/assets/flags/flags-') && x.flagUrl.includes('#flag-')), failures: failures.map(x => x.code) };
  });
  expect(result.count).toBe(249);
  expect(result.unique).toBe(249);
  expect(result.flags).toBe(true);
  expect(result.failures).toEqual([]);
  const sprites = await Promise.all(Array.from({ length: 21 }, (_, i) => page.request.get('/assets/flags/flags-' + String(i + 1).padStart(2, '0') + '.svg')));
  expect(sprites.every(response => response.status() === 200)).toBe(true);
  const symbols = await Promise.all(sprites.map(response => response.text()));
  expect(symbols.reduce((sum, svg) => sum + (svg.match(/<symbol id=/g) || []).length, 0)).toBe(249);
});

test('Iran defaults to toman, Persian calendar, Saturday and Persian digits', async ({ page }) => {
  await page.locator('#go-register').click();
  await page.locator('#reg-name').fill('کاربر آزمایشی');
  await page.locator('#reg-email').fill('iran@example.com');
  await page.locator('#regpass').fill('StrongPass123');
  await page.locator('#regconfirm').fill('StrongPass123');
  await page.locator('#register-step1 button[type=submit]').click();
  await page.locator('#country-search').fill('Iran');
  await page.locator('#country-options [data-country="IR"]').click();
  await expect(page.locator('#currency')).toHaveValue('IRT');
  await expect(page.locator('#language')).toHaveValue('fa');
  await expect(page.locator('#calendar')).toHaveValue('persian');
  await expect(page.locator('#locale')).toHaveValue('fa-IR');
  await expect(page.locator('#date-format')).not.toHaveValue('');
  await expect(page.locator('#number-format')).not.toHaveValue('');
  await expect(page.locator('#week-start')).toHaveValue('6');
  await expect(page.locator('#numbering-system')).toHaveValue('arabext');
});


test('business account blocks registration with an empty business name and personal account clears it', async ({ page }) => {
  let registerCalls = 0;
  let registrationBody;
  page.on('request', request => {
    if (request.url().endsWith('/api/auth/register')) { registerCalls++; registrationBody = JSON.parse(request.postData() || '{}'); }
  });
  await page.locator('#go-register').click();
  await page.locator('#reg-name').fill('کاربر آزمایشی');
  await page.locator('#reg-email').fill('business-required@example.com');
  await page.locator('#regpass').fill('StrongPass123');
  await page.locator('#regconfirm').fill('StrongPass123');
  await page.locator('#register-step1 button[type=submit]').click();
  await page.locator('#account-type').selectOption('business');
  await page.locator('#country-search').fill('Iran');
  await page.locator('#country-options [data-country="IR"]').click();
  await page.locator('#register-step2 button[type=submit]').click();
  await expect(page.locator('[data-error-for="business-name"]')).toHaveText('نام کسب‌وکار را وارد کنید.');
  expect(registerCalls).toBe(0);
  await page.locator('#business-name').fill('نام موقت');
  await page.locator('#account-type').selectOption('personal');
  await expect(page.locator('#business-name-field')).toBeHidden();
  await expect(page.locator('#business-name')).toBeDisabled();
  await expect(page.locator('#business-name')).toHaveValue('');
  await page.locator('#register-step2 button[type=submit]').click();
  await expect(page.locator('#verify')).toBeVisible();
  expect(registerCalls).toBe(1);
  expect(registrationBody.account_type).toBe('personal');
  expect(registrationBody.business_name).toBe('');
});


test('network failures show a Persian retry message instead of browser English', async ({ page }) => {
  await page.route('**/api/auth/login', route => route.abort());
  await page.locator('#login-email').fill('offline@example.com');
  await page.locator('#loginpass').fill('StrongPass123');
  await page.locator('#login button[type=submit]').click();
  await expect(page.locator('#notice')).toContainText('ارتباط با سرور برقرار نشد.');
});
