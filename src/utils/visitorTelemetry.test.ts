import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSENT_FIELD_LIMITS,
  buildSanitizedConsentPayload,
  createConsentDocumentId,
  escapeCsvCell,
  formatConsentsCsv,
  isPrivateOrLoopbackIp,
  normalizeClientIp,
  parseDeviceInfo,
} from './visitorTelemetry';

test('normalizeClientIp extracts first proxy hop and strips IPv4-mapped IPv6 prefix', () => {
  assert.equal(normalizeClientIp('::ffff:203.0.113.10'), '203.0.113.10');
  assert.equal(normalizeClientIp('198.51.100.7, 10.0.0.1'), '198.51.100.7');
  assert.equal(normalizeClientIp('198.51.100.9:51234'), '198.51.100.9');
  assert.equal(normalizeClientIp('2001:db8::1'), '2001:db8::1');
  assert.equal(normalizeClientIp('http://evil.com/ssrf'), 'Unknown');
  assert.equal(normalizeClientIp(''), 'Unknown');
});

test('isPrivateOrLoopbackIp blocks localhost, RFC1918, link-local, and ULA addresses', () => {
  assert.equal(isPrivateOrLoopbackIp('127.0.0.1'), true);
  assert.equal(isPrivateOrLoopbackIp('::1'), true);
  assert.equal(isPrivateOrLoopbackIp('10.24.0.8'), true);
  assert.equal(isPrivateOrLoopbackIp('172.16.5.2'), true);
  assert.equal(isPrivateOrLoopbackIp('192.168.1.44'), true);
  assert.equal(isPrivateOrLoopbackIp('169.254.169.254'), true);
  assert.equal(isPrivateOrLoopbackIp('203.0.113.42'), false);
  assert.equal(isPrivateOrLoopbackIp('8.8.8.8'), false);
});

test('parseDeviceInfo detects desktop, mobile, tablet, and model client hints', () => {
  const mac = parseDeviceInfo(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  );
  assert.equal(mac.deviceType, 'Desktop');
  assert.equal(mac.deviceName, 'MacBook / Mac');
  assert.match(mac.os, /^macOS/);
  assert.equal(mac.browser, 'Chrome 131');

  const pixel = parseDeviceInfo(
    'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
    { model: '"Pixel 8 Pro"', mobile: true },
  );
  assert.equal(pixel.deviceType, 'Mobile');
  assert.equal(pixel.deviceName, 'Pixel 8 Pro');
  assert.equal(pixel.os, 'Android 14');

  const ipad = parseDeviceInfo(
    'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  );
  assert.equal(ipad.deviceType, 'Tablet');
  assert.equal(ipad.deviceName, 'Apple iPad');
  assert.equal(ipad.browser, 'Safari 17');
});

test('buildSanitizedConsentPayload redacts IP/location/device telemetry on reject and clamps fields on accept', () => {
  const rejected = buildSanitizedConsentPayload({
    decision: 'rejected',
    visitorName: 'Private Visitor',
    serverContext: {
      ip: '203.0.113.99',
      city: 'Mumbai',
      country: 'India',
    },
    landingPath: '/#projects',
  });

  assert.equal(rejected.decision, 'rejected');
  assert.equal(rejected.ip, 'Not collected (rejected)');
  assert.equal(rejected.city, 'Not collected (rejected)');
  assert.equal(rejected.country, 'Not collected (rejected)');
  assert.equal(rejected.deviceType, 'Redacted');
  assert.equal(rejected.userAgent, 'Not collected (rejected)');

  const accepted = buildSanitizedConsentPayload({
    decision: 'accepted',
    visitorName: 'X'.repeat(120),
    serverContext: {
      ip: '203.0.113.42',
      city: 'Noida',
      region: 'Uttar Pradesh',
      country: 'India',
      countryCode: 'in',
      isp: 'Airtel',
    },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 ' + 'Z'.repeat(500),
    screenResolution: '1920x1080',
    timezone: 'Asia/Kolkata',
    language: 'en-US',
    referrer: 'https://linkedin.com',
    landingPath: '/',
  });

  assert.equal(accepted.decision, 'accepted');
  assert.equal(accepted.visitorName.length, CONSENT_FIELD_LIMITS.visitorName);
  assert.equal(accepted.userAgent.length, CONSENT_FIELD_LIMITS.userAgent);
  assert.equal(accepted.countryCode, 'IN');
  assert.equal(accepted.deviceName, 'Windows PC');
});

test('createConsentDocumentId produces Firestore-safe alphanumeric IDs', () => {
  const id = createConsentDocumentId(1730000000000, 'ab-12_CD!@#');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.ok(id.length <= 128);
});

test('formatConsentsCsv escapes quotes and neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD()'), `"'=CMD()"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), `"'+SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('Hello "World"'), `"Hello ""World"""`);

  const csv = formatConsentsCsv([
    {
      id: 'c1',
      createdAtIso: '2026-11-27T10:00:00.000Z',
      ...buildSanitizedConsentPayload({
        decision: 'accepted',
        visitorName: '=1+1',
        serverContext: {
          ip: '203.0.113.42',
          city: 'Noida',
          region: 'UP',
          country: 'India',
          countryCode: 'IN',
          isp: 'Airtel',
        },
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0',
      }),
    },
  ]);

  assert.match(csv, /^"Timestamp \(UTC\)","Decision",/);
  assert.match(csv, /"'=1\+1"/);
  assert.match(csv, /"203\.0\.113\.42"/);
});
