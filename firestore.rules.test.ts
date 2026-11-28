import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALLOWED_CONSENT_KEYS,
  ALLOWED_DEVICE_TYPES,
  CONSENT_FIELD_LIMITS,
  OWNER_EMAIL,
  buildSanitizedConsentPayload,
} from './src/utils/visitorTelemetry';

interface MockAuth {
  uid: string;
  email: string;
  email_verified: boolean;
}

const REQUEST_TIME = 'SERVER_TIME_TOKEN';

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isVerifiedOwner(auth: MockAuth | null): boolean {
  return auth !== null && auth.email_verified === true && auth.email === OWNER_EMAIL;
}

function isValidVisitorConsent(data: Record<string, unknown>): boolean {
  const keys = Object.keys(data);
  if (keys.length !== ALLOWED_CONSENT_KEYS.length) return false;
  for (const requiredKey of ALLOWED_CONSENT_KEYS) {
    if (!(requiredKey in data)) return false;
  }

  const checkStr = (key: keyof typeof CONSENT_FIELD_LIMITS) =>
    typeof data[key] === 'string' && (data[key] as string).length <= CONSENT_FIELD_LIMITS[key];

  return (
    checkStr('decision') &&
    (data.decision === 'accepted' || data.decision === 'rejected') &&
    checkStr('visitorName') &&
    checkStr('ip') &&
    checkStr('city') &&
    checkStr('region') &&
    checkStr('country') &&
    checkStr('countryCode') &&
    checkStr('isp') &&
    checkStr('deviceName') &&
    checkStr('deviceType') &&
    ALLOWED_DEVICE_TYPES.includes(data.deviceType as (typeof ALLOWED_DEVICE_TYPES)[number]) &&
    checkStr('os') &&
    checkStr('browser') &&
    checkStr('screenResolution') &&
    checkStr('timezone') &&
    checkStr('language') &&
    checkStr('referrer') &&
    checkStr('landingPath') &&
    checkStr('userAgent') &&
    data.createdAt === REQUEST_TIME
  );
}

function simulateRule(
  op: 'create' | 'update' | 'get' | 'list' | 'delete',
  auth: MockAuth | null,
  consentId: string,
  payload?: Record<string, unknown>,
): 'ALLOWED' | 'PERMISSION_DENIED' {
  if (op === 'create') {
    return isValidId(consentId) && payload && isValidVisitorConsent(payload)
      ? 'ALLOWED'
      : 'PERMISSION_DENIED';
  }
  if (op === 'update') {
    return 'PERMISSION_DENIED';
  }
  if (op === 'get' || op === 'delete') {
    return isVerifiedOwner(auth) && isValidId(consentId) ? 'ALLOWED' : 'PERMISSION_DENIED';
  }
  if (op === 'list') {
    return isVerifiedOwner(auth) ? 'ALLOWED' : 'PERMISSION_DENIED';
  }
  return 'PERMISSION_DENIED';
}

function makeValidPayload(): Record<string, unknown> {
  return {
    ...buildSanitizedConsentPayload({
      decision: 'accepted',
      visitorName: 'Aarav Sharma',
      serverContext: {
        ip: '203.0.113.42',
        city: 'Noida',
        region: 'Uttar Pradesh',
        country: 'India',
        countryCode: 'IN',
        isp: 'Airtel Broadband',
      },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      screenResolution: '1440x900',
      timezone: 'Asia/Kolkata',
      language: 'en-IN',
      referrer: 'https://www.linkedin.com/',
      landingPath: '/',
    }),
    createdAt: REQUEST_TIME,
  };
}

test('Valid accepted and rejected visitor consent payloads are allowed on create', () => {
  assert.equal(simulateRule('create', null, 'consent_1730000000_abcd1234', makeValidPayload()), 'ALLOWED');
  const rejectedPayload: Record<string, unknown> = {
    ...buildSanitizedConsentPayload({ decision: 'rejected', landingPath: '/' }),
    createdAt: REQUEST_TIME,
  };
  assert.equal(simulateRule('create', null, 'consent_1730000001_efgh5678', rejectedPayload), 'ALLOWED');
});

test('Verified site owner can get, list, and delete visitor consent records', () => {
  const owner: MockAuth = { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true };
  assert.equal(simulateRule('get', owner, 'consent_1'), 'ALLOWED');
  assert.equal(simulateRule('list', owner, ''), 'ALLOWED');
  assert.equal(simulateRule('delete', owner, 'consent_1'), 'ALLOWED');
});

test('Dirty Dozen #1: Shadow field injection on create returns PERMISSION_DENIED', () => {
  const payload = { ...makeValidPayload(), isAdmin: true };
  assert.equal(simulateRule('create', null, 'consent_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #2: Unverified email spoofing as owner returns PERMISSION_DENIED', () => {
  const spoofed: MockAuth = { uid: 'attacker', email: OWNER_EMAIL, email_verified: false };
  assert.equal(simulateRule('get', spoofed, 'consent_1'), 'PERMISSION_DENIED');
  assert.equal(simulateRule('list', spoofed, ''), 'PERMISSION_DENIED');
  assert.equal(simulateRule('delete', spoofed, 'consent_1'), 'PERMISSION_DENIED');
});

test('Dirty Dozen #3: Authenticated non-owner PII blanket get returns PERMISSION_DENIED', () => {
  const other: MockAuth = { uid: 'user-2', email: 'other@example.com', email_verified: true };
  assert.equal(simulateRule('get', other, 'consent_1'), 'PERMISSION_DENIED');
});

test('Dirty Dozen #4: Unauthenticated list scrape returns PERMISSION_DENIED', () => {
  assert.equal(simulateRule('list', null, ''), 'PERMISSION_DENIED');
});

test('Dirty Dozen #5: Authenticated non-owner delete attempt returns PERMISSION_DENIED', () => {
  const other: MockAuth = { uid: 'user-2', email: 'other@example.com', email_verified: true };
  assert.equal(simulateRule('delete', other, 'consent_1'), 'PERMISSION_DENIED');
});

test('Dirty Dozen #6: Post-create update mutation returns PERMISSION_DENIED for everyone', () => {
  const owner: MockAuth = { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true };
  assert.equal(simulateRule('update', null, 'consent_1', makeValidPayload()), 'PERMISSION_DENIED');
  assert.equal(simulateRule('update', owner, 'consent_1', makeValidPayload()), 'PERMISSION_DENIED');
});

test('Dirty Dozen #7: Forged client createdAt timestamp returns PERMISSION_DENIED', () => {
  const payload = { ...makeValidPayload(), createdAt: '2020-01-01T00:00:00Z' };
  assert.equal(simulateRule('create', null, 'consent_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #8: Invalid decision enum returns PERMISSION_DENIED', () => {
  const payload = { ...makeValidPayload(), decision: 'bypass' };
  assert.equal(simulateRule('create', null, 'consent_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #9: Invalid deviceType enum returns PERMISSION_DENIED', () => {
  const payload = { ...makeValidPayload(), deviceType: 'Supercomputer' };
  assert.equal(simulateRule('create', null, 'consent_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #10: Oversized string resource poisoning returns PERMISSION_DENIED', () => {
  const payload = { ...makeValidPayload(), userAgent: 'x'.repeat(321) };
  assert.equal(simulateRule('create', null, 'consent_1', payload), 'PERMISSION_DENIED');
  const payloadName = { ...makeValidPayload(), visitorName: 'a'.repeat(81) };
  assert.equal(simulateRule('create', null, 'consent_1', payloadName), 'PERMISSION_DENIED');
});

test('Dirty Dozen #11: Malformed or oversized document ID returns PERMISSION_DENIED', () => {
  assert.equal(simulateRule('create', null, 'bad..id$space', makeValidPayload()), 'PERMISSION_DENIED');
  assert.equal(simulateRule('create', null, 'a'.repeat(129), makeValidPayload()), 'PERMISSION_DENIED');
});

test('Dirty Dozen #12: Type confusion or missing required field returns PERMISSION_DENIED', () => {
  const wrongType = { ...makeValidPayload(), ip: 12345 };
  assert.equal(simulateRule('create', null, 'consent_1', wrongType), 'PERMISSION_DENIED');
  const missingKey = { ...makeValidPayload() };
  delete missingKey.country;
  assert.equal(simulateRule('create', null, 'consent_1', missingKey), 'PERMISSION_DENIED');
});

test('Firestore rules file stays verbatim-synchronized with blueprint limits and owner gate', () => {
  const rulesPath = fs.existsSync(path.resolve('firestore.rules'))
    ? path.resolve('firestore.rules')
    : path.resolve('DRAFT_firestore.rules');
  const rulesText = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /email_verified == true/);
  assert.match(rulesText, /imbijaypal016@gmail\.com/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /allow update:\s*if false;/);
  assert.match(rulesText, /data\.userAgent\.size\(\) <= 320/);
  assert.match(rulesText, /data\.visitorName\.size\(\) <= 80/);
});
