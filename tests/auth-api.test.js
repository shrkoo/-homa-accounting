import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/auth/[[path]].js';

const enc = value => new TextEncoder().encode(value);
const sha = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc(value)))].map(x => x.toString(16).padStart(2, '0')).join('');

function makeEnv() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,country TEXT,language TEXT,currency TEXT,calendar TEXT,verified INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL,auth_provider TEXT NOT NULL DEFAULT 'password');
    CREATE TABLE auth_codes(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,code_hash TEXT NOT NULL,purpose TEXT NOT NULL,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,link_hash TEXT);
    CREATE TABLE auth_locks(email_hash TEXT PRIMARY KEY,failed_count INTEGER NOT NULL DEFAULT 0,window_start INTEGER NOT NULL,locked_until INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE rate_limits(rate_key TEXT PRIMARY KEY,window_start INTEGER NOT NULL,count INTEGER NOT NULL);
    CREATE TABLE sessions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL);
  `);
  const DB = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            first() { return sqlite.prepare(sql).get(...params) || null; },
            run() { return sqlite.prepare(sql).run(...params); },
          };
        },
      };
    },
    batch(operations) {
      sqlite.exec('BEGIN');
      try {
        const result = operations.map(operation => operation.run());
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { DB, EMAIL_BRIDGE_URL: 'https://email-bridge.invalid/exec', EMAIL_BRIDGE_SECRET: 'test-secret', GOOGLE_CLIENT_ID: 'test-google-client' , sqlite };
}

async function addUser(env, { id = 'user-1', email = 'sample@gmail.com', provider = 'password' } = {}) {
  await env.DB.prepare('INSERT INTO users(id,name,email,password_hash,password_salt,verified,created_at,auth_provider) VALUES(?,?,?,?,?,1,?,?)')
    .bind(id, 'Test User', email, 'old-hash', 'old-salt', Date.now(), provider).run();
  return id;
}

async function call(env, path, body, ip = '198.51.100.10') {
  const request = new Request('https://homa.test/api/auth/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify(body),
  });
  const response = await onRequest({ request, env, params: { path } });
  return { status: response.status, body: await response.json(), headers: response.headers };
}

function mockMail(t) {
  t.mailCalls = [];
  const previous = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    t.mailCalls.push({ url: String(url), body: JSON.parse(options.body) });
    return new Response(JSON.stringify({ success: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = previous; });
}

test('existing and unknown emails receive the same forgot-password response', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close()); mockMail(t);
  await addUser(env);
  const known = await call(env, 'forgot', { email: 'sample@gmail.com' });
  const unknown = await call(env, 'forgot', { email: 'missing@gmail.com' });
  assert.equal(known.status, 200);
  assert.deepEqual(known.body, unknown.body);
  assert.deepEqual(known.body, { success: true });
  assert.equal(t.mailCalls.length, 1);
  assert.match(t.mailCalls[0].body.html, /کد یک‌بارمصرف/);
  assert.match(t.mailCalls[0].body.html, />\d{6}<\/strong>/);
});

test('five wrong codes invalidate the code; the sixth attempt cannot verify it', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  await addUser(env);
  await env.DB.prepare('INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)')
    .bind('code-1', 'user-1', await sha('654321'), 'reset', Date.now() + 600000, Date.now()).run();
  for (let i = 1; i <= 5; i++) {
    const result = await call(env, 'verify-reset', { email: 'sample@gmail.com', code: '000000' });
    assert.equal(result.status, 400);
    if (i === 5) assert.match(result.body.error, /۵ بار/);
  }
  assert.equal(env.sqlite.prepare('SELECT COUNT(*) AS n FROM auth_codes').get().n, 0);
  assert.equal(env.sqlite.prepare('SELECT failed_count FROM auth_locks').get().failed_count, 5);
  const sixth = await call(env, 'verify-reset', { email: 'sample@gmail.com', code: '654321' });
  assert.equal(sixth.status, 429);
  assert.match(sixth.body.error, /بررسی کد بازیابی موقتاً قفل شده/);
  assert.equal(sixth.body.reasonCode, 'RESET_CODE_LOCKED');
  assert.ok(sixth.body.requestId);
});

test('expired code cannot issue a reset token', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  await addUser(env);
  await env.DB.prepare('INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)')
    .bind('expired', 'user-1', await sha('123456'), 'reset', Date.now() - 1, Date.now() - 700000).run();
  const result = await call(env, 'verify-reset', { email: 'sample@gmail.com', code: '123456' });
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'کد بازیابی نامعتبر است یا اعتبار آن پایان یافته است. کد تازه درخواست کنید.');
  assert.equal(result.body.reasonCode, 'INVALID_OR_EXPIRED_RESET_CODE');
  assert.ok(result.body.requestId);
  assert.equal(result.body.resetToken, undefined);
});

test('valid code issues a short-lived one-time token; reset invalidates sessions and new password logs in', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  await addUser(env);
  await env.DB.prepare('INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)')
    .bind('code-2', 'user-1', await sha('123456'), 'reset', Date.now() + 600000, Date.now()).run();
  await env.DB.prepare('INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)')
    .bind('old-session', 'user-1', 'old-session-hash', Date.now() + 86400000, Date.now()).run();
  const verified = await call(env, 'verify-reset', { email: 'sample@gmail.com', code: '123456' });
  assert.equal(verified.status, 200);
  assert.ok(verified.body.resetToken);
  const token = verified.body.resetToken;
  const mismatch = await call(env, 'reset', { resetToken: token, password: 'StrongPass123', confirm: 'DifferentPass123' });
  assert.equal(mismatch.status, 400);
  assert.match(mismatch.body.error, /یکسان نیستند/);
  const saved = await call(env, 'reset', { resetToken: token, password: 'StrongPass123', confirm: 'StrongPass123' });
  assert.equal(saved.status, 200);
  assert.equal(env.sqlite.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 0);
  assert.equal(env.sqlite.prepare('SELECT COUNT(*) AS n FROM auth_codes').get().n, 0);
  const login = await call(env, 'login', { email: 'sample@gmail.com', password: 'StrongPass123' });
  assert.equal(login.status, 200);
  assert.ok(login.headers.get('set-cookie'));
  const reused = await call(env, 'reset', { resetToken: token, password: 'AnotherPass123', confirm: 'AnotherPass123' });
  assert.equal(reused.status, 400);
});

test('Google-only accounts receive the Google sign-in guidance email', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close()); mockMail(t);
  await addUser(env, { provider: 'google' });
  const result = await call(env, 'forgot', { email: 'sample@gmail.com' });
  assert.equal(result.status, 200);
  assert.match(t.mailCalls[0].body.subject, /راهنمای ورود/);
  assert.match(t.mailCalls[0].body.html, /ورود با گوگل/);
});

test('email sending is limited to three requests per hour and IP limiting is independent of email', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close()); mockMail(t);
  await addUser(env);
  for (let i = 0; i < 4; i++) {
    const result = await call(env, 'forgot', { email: 'sample@gmail.com' });
    assert.equal(result.status, 200);
  }
  assert.equal(t.mailCalls.length, 3);
  const ipEnv = makeEnv(); t.after(() => ipEnv.sqlite.close());
  for (let i = 0; i < 8; i++) {
    const result = await call(ipEnv, 'forgot', { email: 'unknown' + i + '@gmail.com' }, '203.0.113.5');
    assert.equal(result.status, 200);
  }
  const ninth = await call(ipEnv, 'forgot', { email: 'another@gmail.com' }, '203.0.113.5');
  assert.equal(ninth.status, 429);
});


test('resend-reset rotates the code and the previous code can no longer verify', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close()); mockMail(t);
  await addUser(env);
  await call(env, 'forgot', { email: 'sample@gmail.com' });
  const firstCode = t.mailCalls[0].body.html.match(/>(\d{6})<\/strong>/)[1];
  const resent = await call(env, 'resend-reset', { email: 'sample@gmail.com' });
  assert.equal(resent.status, 200);
  assert.equal(t.mailCalls.length, 2);
  const secondCode = t.mailCalls[1].body.html.match(/>(\d{6})<\/strong>/)[1];
  assert.notEqual(firstCode, secondCode);
  assert.equal(env.sqlite.prepare("SELECT COUNT(*) AS n FROM auth_codes WHERE purpose='reset'").get().n, 1);
  const old = await call(env, 'verify-reset', { email: 'sample@gmail.com', code: firstCode });
  assert.equal(old.status, 400);
  const current = await call(env, 'verify-reset', { email: 'sample@gmail.com', code: secondCode });
  assert.equal(current.status, 200);
  assert.ok(current.body.resetToken);
});

test('Google sign-in still verifies the ID token and marks a new account as Google-only', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  const previous = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    aud: 'test-google-client', email: 'google-only@gmail.com', email_verified: 'true', name: 'Google User',
  }), { status: 200, headers: { 'content-type': 'application/json' } });
  t.after(() => { globalThis.fetch = previous; });
  const result = await call(env, 'google', {
    credential: 'mock-google-id-token', country: 'US', language: 'en', currency: 'USD', calendar: 'gregory', remember: true,
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.user.email, 'google-only@gmail.com');
  assert.equal(env.sqlite.prepare('SELECT auth_provider FROM users WHERE email=?').get('google-only@gmail.com').auth_provider, 'google');
  assert.ok(result.headers.get('set-cookie'));
});


test('registration persists personal and business account profiles and requires a business name', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close()); mockMail(t);
  const base = { name: 'Test User', password: 'StrongPass123', confirm: 'StrongPass123', country: 'US', language: 'en', currency: 'USD', calendar: 'gregory', locale: 'en-US', date_format: 'M/d/yy', number_format: '{\"group\":\",\",\"decimal\":\".\",\"numberingSystem\":\"latn\"}', week_start: 0, numbering_system: 'latn' };
  const missingName = await call(env, 'register', { ...base, email: 'missing-name@example.com', account_type: 'business' });
  assert.equal(missingName.status, 400);
  const blankName = await call(env, 'register', { ...base, email: 'blank-name@example.com', account_type: 'business', business_name: '   ' });
  assert.equal(blankName.status, 400);
  const personal = await call(env, 'register', { ...base, email: 'personal@example.com', account_type: 'personal' });
  assert.equal(personal.status, 200);
  const business = await call(env, 'register', { ...base, email: 'business@example.com', account_type: 'business', business_name: 'Acme Studio' });
  assert.equal(business.status, 200);
  const p = env.sqlite.prepare('SELECT account_type,business_name,locale,date_format,number_format,week_start,numbering_system FROM users WHERE email=?').get('personal@example.com');
  const b = env.sqlite.prepare('SELECT account_type,business_name,locale,date_format,number_format,week_start,numbering_system FROM users WHERE email=?').get('business@example.com');
  assert.equal(p.account_type, 'personal');
  assert.equal(p.business_name, '');
  assert.equal(p.locale, 'en-US');
  assert.equal(p.date_format, 'M/d/yy');
  assert.equal(p.number_format, '{\"group\":\",\",\"decimal\":\".\",\"numberingSystem\":\"latn\"}');
  assert.equal(p.week_start, 0);
  assert.equal(p.numbering_system, 'latn');
  assert.equal(b.account_type, 'business');
  assert.equal(b.business_name, 'Acme Studio');
  assert.equal(b.locale, 'en-US');
  assert.equal(b.date_format, 'M/d/yy');
  assert.equal(b.week_start, 0);
});


test('smoke registration on example.test skips external email delivery', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close()); mockMail(t);
  const email = 'smoke+123456789@example.test';
  const result = await call(env, 'register', { name: 'Smoke Test', email, password: 'SmokePass1234!', confirm: 'SmokePass1234!', country: 'US', language: 'en', currency: 'USD', calendar: 'gregory' });
  assert.equal(result.status, 200);
  assert.equal(result.body.testMode, true);
  assert.equal(t.mailCalls.length, 0);
  assert.equal(env.sqlite.prepare('SELECT verified FROM users WHERE email=?').get(email).verified, 0);
});


test('server failures return a safe reason code and requestId when D1 is missing', async () => {
  const request = new Request('https://homa.test/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
  const response = await onRequest({ request, env: {}, params: { path: 'register' } });
  const body = await response.json();
  assert.equal(response.status, 500);
  assert.equal(body.reasonCode, 'DB_BINDING_MISSING');
  assert.match(body.requestId, /^[a-f0-9]{10}$/);
  assert.equal(body.stack, undefined);
});

test('login distinguishes unknown email, wrong password, and Google-only accounts with exact Persian messages', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  await addUser(env, { id: 'password-user', email: 'password@example.com' });
  await addUser(env, { id: 'google-user', email: 'google@example.com', provider: 'google' });
  const missing = await call(env, 'login', { email: 'missing@example.com', password: 'AnyPass123' });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, 'حسابی با این ایمیل پیدا نشد. ابتدا ثبت‌نام کنید.');
  assert.equal(missing.body.reasonCode, 'EMAIL_NOT_FOUND');
  assert.ok(missing.body.requestId);
  const wrong = await call(env, 'login', { email: 'password@example.com', password: 'WrongPass123' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error, 'رمز درست نیست.');
  assert.equal(wrong.body.reasonCode, 'WRONG_PASSWORD');
  assert.ok(wrong.body.requestId);
  const google = await call(env, 'login', { email: 'google@example.com', password: 'AnyPass123' });
  assert.equal(google.status, 400);
  assert.match(google.body.error, /فقط با Google ساخته شده است/);
  assert.equal(google.body.reasonCode, 'GOOGLE_ONLY_ACCOUNT');
  assert.ok(google.body.requestId);
});

test('login locks an email after five failed password attempts and blocks further attempts', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  await addUser(env, { email: 'locked@example.com' });
  for (let i = 1; i <= 4; i++) {
    const result = await call(env, 'login', { email: 'locked@example.com', password: 'WrongPass123' }, '198.51.100.' + (i + 1));
    assert.equal(result.status, 401);
    assert.equal(result.body.error, 'رمز درست نیست.');
  }
  const fifth = await call(env, 'login', { email: 'locked@example.com', password: 'WrongPass123' }, '198.51.100.20');
  assert.equal(fifth.status, 429);
  assert.match(fifth.body.error, /۱۵ دقیقه دیگر/);
  assert.equal(fifth.body.reasonCode, 'LOGIN_LOCKED');
  assert.ok(fifth.body.requestId);
  const sixth = await call(env, 'login', { email: 'locked@example.com', password: 'old-password' }, '198.51.100.21');
  assert.equal(sixth.status, 429);
});


test('authentication validation errors are Persian and carry request ids and reason codes', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  const invalidEmail = await call(env, 'register', { name: 'Test', email: 'not-an-email', password: 'StrongPass123', confirm: 'StrongPass123' }, '198.51.100.31');
  assert.equal(invalidEmail.status, 400);
  assert.equal(invalidEmail.body.error, 'ایمیل معتبر وارد کنید.');
  assert.equal(invalidEmail.body.reasonCode, 'INVALID_EMAIL');
  assert.ok(invalidEmail.body.requestId);
  const mismatch = await call(env, 'register', { name: 'Test', email: 'mismatch@example.com', password: 'StrongPass123', confirm: 'Different123' }, '198.51.100.32');
  assert.equal(mismatch.body.error, 'تکرار رمز با رمز عبور یکسان نیست.');
  assert.equal(mismatch.body.reasonCode, 'PASSWORD_MISMATCH');
  assert.ok(mismatch.body.requestId);
  const business = await call(env, 'register', { name: 'Test User', email: 'business-no-name@example.com', password: 'StrongPass123', confirm: 'StrongPass123', country: 'US', language: 'en', currency: 'USD', calendar: 'gregory', locale: 'en-US', date_format: 'M/d/yy', number_format: '{\"group\":\",\",\"decimal\":\".\",\"numberingSystem\":\"latn\"}', week_start: 0, numbering_system: 'latn', account_type: 'business', business_name: '   ' }, '198.51.100.33');
  assert.equal(business.body.error, 'برای حساب کسب‌وکار، وارد کردن نام کسب‌وکار الزامی است.');
  assert.equal(business.body.reasonCode, 'BUSINESS_NAME_REQUIRED');
  assert.ok(business.body.requestId);
  const missingEmail = await call(env, 'login', { password: 'StrongPass123' }, '198.51.100.34');
  assert.equal(missingEmail.body.error, 'ایمیل را وارد کنید.');
  assert.equal(missingEmail.body.reasonCode, 'EMAIL_REQUIRED');
  assert.ok(missingEmail.body.requestId);
  const missingPassword = await call(env, 'login', { email: 'test@example.com' }, '198.51.100.35');
  assert.equal(missingPassword.body.error, 'رمز عبور را وارد کنید.');
  assert.equal(missingPassword.body.reasonCode, 'PASSWORD_REQUIRED');
  assert.ok(missingPassword.body.requestId);
});


test('verification and Google setup errors use Persian messages and stable reason codes', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  await addUser(env);
  const invalidCode = await call(env, 'verify', { email: 'sample@gmail.com', code: '000000' }, '198.51.100.41');
  assert.equal(invalidCode.body.error, 'کد تأیید نادرست است یا اعتبار آن پایان یافته است. کد تازه درخواست کنید.');
  assert.equal(invalidCode.body.reasonCode, 'INVALID_OR_EXPIRED_VERIFICATION_CODE');
  assert.ok(invalidCode.body.requestId);
  const alreadyVerified = await call(env, 'resend', { email: 'sample@gmail.com' }, '198.51.100.42');
  assert.equal(alreadyVerified.body.error, 'این ایمیل قبلاً تأیید شده است. اکنون می‌توانید وارد شوید.');
  assert.equal(alreadyVerified.body.reasonCode, 'EMAIL_ALREADY_VERIFIED');
  assert.ok(alreadyVerified.body.requestId);
  const missingCredential = await call(env, 'google', {}, '198.51.100.43');
  assert.equal(missingCredential.body.error, 'اطلاعات ورود گوگل دریافت نشد. دوباره تلاش کنید.');
  assert.equal(missingCredential.body.reasonCode, 'GOOGLE_CREDENTIAL_MISSING');
  assert.ok(missingCredential.body.requestId);
  const unconfigured = makeEnv(); t.after(() => unconfigured.sqlite.close());
  delete unconfigured.GOOGLE_CLIENT_ID;
  const noGoogle = await call(unconfigured, 'google', { credential: 'not-used' }, '198.51.100.44');
  assert.equal(noGoogle.status, 503);
  assert.equal(noGoogle.body.error, 'ورود با گوگل در حال حاضر فعال نیست. لطفاً با ایمیل و رمز وارد شوید.');
  assert.equal(noGoogle.body.reasonCode, 'GOOGLE_NOT_CONFIGURED');
  assert.ok(noGoogle.body.requestId);
});


test('duplicate registration and request throttling return Persian messages with trace fields', async t => {
  const env = makeEnv(); t.after(() => env.sqlite.close());
  await addUser(env);
  const duplicate = await call(env, 'register', { name: 'Test User', email: 'sample@gmail.com', password: 'StrongPass123', confirm: 'StrongPass123', country: 'US', language: 'en', currency: 'USD', calendar: 'gregory', locale: 'en-US', date_format: 'M/d/yy', number_format: '{\"group\":\",\",\"decimal\":\".\",\"numberingSystem\":\"latn\"}', week_start: 0, numbering_system: 'latn' }, '198.51.100.51');
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error, 'با این ایمیل قبلاً حسابی ساخته شده است. وارد شوید یا از ایمیل دیگری استفاده کنید.');
  assert.equal(duplicate.body.reasonCode, 'EMAIL_ALREADY_REGISTERED');
  assert.ok(duplicate.body.requestId);
  for (let i = 0; i < 8; i++) {
    const result = await call(env, 'login', { email: 'missing-' + i + '@example.com', password: 'StrongPass123' }, '198.51.100.52');
    assert.equal(result.status, 404);
  }
  const limited = await call(env, 'login', { email: 'another-missing@example.com', password: 'StrongPass123' }, '198.51.100.52');
  assert.equal(limited.status, 429);
  assert.equal(limited.body.error, 'تعداد تلاش‌های ورود بیش از حد مجاز است. ۱۵ دقیقه دیگر دوباره تلاش کنید.');
  assert.equal(limited.body.reasonCode, 'LOGIN_RATE_LIMITED');
  assert.ok(limited.body.requestId);
});
