import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ContactRateLimiter,
  buildInquiryEmailContent,
  escapeHtml,
  validateServerContactPayload,
} from './contactServer.ts';

test('validateServerContactPayload accepts clean valid inquiries', () => {
  const res = validateServerContactPayload({
    name: 'Ananya Verma',
    email: 'ananya@company.com',
    topic: 'Training & Capability Building',
    message: 'We would love to discuss a Power BI and TNI program for our global team.',
  });
  assert.equal(res.valid, true);
  assert.equal(res.data?.isBotTrap, false);
  assert.equal(res.data?.name, 'Ananya Verma');
  assert.equal(res.data?.email, 'ananya@company.com');
});

test('validateServerContactPayload blocks CRLF header injection and invalid email', () => {
  const injected = validateServerContactPayload({
    name: 'Attacker\r\nBcc: victim@example.com',
    email: 'bad-email',
    topic: 'Role\nX-Injected: 1',
    message: 'Short',
  });
  assert.equal(injected.valid, false);
  assert.ok(injected.errors.name);
  assert.ok(injected.errors.email);
  assert.ok(injected.errors.topic);
  assert.ok(injected.errors.message);
});

test('validateServerContactPayload flags hidden honeypot submissions cleanly', () => {
  const bot = validateServerContactPayload({
    name: 'Spam Bot',
    email: 'spam@example.com',
    topic: 'Spam',
    message: 'Buy links right now please click here',
    website: 'https://spam.example',
  });
  assert.equal(bot.valid, true);
  assert.equal(bot.data?.isBotTrap, true);
});

test('buildInquiryEmailContent escapes untrusted HTML tags safely', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  const email = buildInquiryEmailContent(
    {
      name: '<b>Bijay</b>',
      email: 'visitor@example.com',
      topic: 'BI & <Dashboards>',
      message: 'Hello <img src=x onerror=alert(1)>\nSecond line',
    },
    '2026-11-27T11:00:00.000Z',
  );
  assert.ok(!email.html.includes('<script>'));
  assert.ok(!email.html.includes('<img '));
  assert.ok(email.html.includes('&lt;b&gt;Bijay&lt;/b&gt;'));
  assert.ok(email.html.includes('Second line'));
});

test('ContactRateLimiter enforces max requests per window and recovers after window expiry', () => {
  const limiter = new ContactRateLimiter(2, 60_000);
  assert.equal(limiter.check('1.2.3.4', 1_000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 2_000).allowed, true);

  const blocked = limiter.check('1.2.3.4', 3_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 50);

  // Separate IP still allowed
  assert.equal(limiter.check('5.6.7.8', 3_000).allowed, true);

  // Original IP allowed again after window expires
  assert.equal(limiter.check('1.2.3.4', 65_000).allowed, true);
});
