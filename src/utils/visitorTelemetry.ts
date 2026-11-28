export type ConsentDecision = 'accepted' | 'rejected';

export type DeviceType = 'Desktop' | 'Mobile' | 'Tablet' | 'Bot' | 'Unknown' | 'Redacted';

export interface VisitorConsentPayload {
  decision: ConsentDecision;
  visitorName: string;
  ip: string;
  city: string;
  region: string;
  country: string;
  countryCode: string;
  isp: string;
  deviceName: string;
  deviceType: DeviceType;
  os: string;
  browser: string;
  screenResolution: string;
  timezone: string;
  language: string;
  referrer: string;
  landingPath: string;
  userAgent: string;
}

export interface VisitorConsentDocument extends VisitorConsentPayload {
  id: string;
  createdAtIso: string | null;
}

export interface ClientHintsInput {
  model?: string | null;
  platform?: string | null;
  platformVersion?: string | null;
  mobile?: boolean | null;
  brands?: string | null;
}

export interface ParsedDeviceInfo {
  deviceName: string;
  deviceType: Exclude<DeviceType, 'Redacted'>;
  os: string;
  browser: string;
}

export interface ServerVisitorContext {
  ip: string;
  city: string;
  region: string;
  country: string;
  countryCode: string;
  isp: string;
  userAgent: string;
  chModel: string;
  chPlatform: string;
  chUa: string;
}

// Verbatim limits synchronized with firebase-blueprint.json and firestore.rules
export const CONSENT_FIELD_LIMITS = {
  decision: 16,
  visitorName: 80,
  ip: 64,
  city: 80,
  region: 80,
  country: 80,
  countryCode: 8,
  isp: 120,
  deviceName: 100,
  deviceType: 24,
  os: 64,
  browser: 64,
  screenResolution: 32,
  timezone: 64,
  language: 32,
  referrer: 256,
  landingPath: 128,
  userAgent: 320,
} as const;

export const ALLOWED_CONSENT_KEYS = [
  'decision',
  'visitorName',
  'ip',
  'city',
  'region',
  'country',
  'countryCode',
  'isp',
  'deviceName',
  'deviceType',
  'os',
  'browser',
  'screenResolution',
  'timezone',
  'language',
  'referrer',
  'landingPath',
  'userAgent',
  'createdAt',
] as const;

export const ALLOWED_DEVICE_TYPES: readonly DeviceType[] = [
  'Desktop',
  'Mobile',
  'Tablet',
  'Bot',
  'Unknown',
  'Redacted',
];

export const OWNER_EMAIL = 'imbijaypal016@gmail.com';

const REDACTED_MARKER = 'Not collected (rejected)';

export function clampText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback.slice(0, maxLen);
  const cleaned = value.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback.slice(0, maxLen);
  return cleaned.slice(0, maxLen);
}

/**
 * Extracts a single clean client IP from x-forwarded-for or socket remoteAddress.
 */
export function normalizeClientIp(rawIp: string | undefined | null): string {
  if (!rawIp || typeof rawIp !== 'string') return 'Unknown';
  const firstHop = rawIp.split(',')[0]?.trim() || '';
  if (!firstHop) return 'Unknown';

  // Strip IPv4-mapped IPv6 prefix ::ffff:1.2.3.4
  const unmapped = firstHop.toLowerCase().startsWith('::ffff:')
    ? firstHop.slice(7)
    : firstHop;

  // Strip optional port on IPv4 like 1.2.3.4:54321
  const ipv4WithPort = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(unmapped);
  const candidate = ipv4WithPort ? ipv4WithPort[1] : unmapped.replace(/^\[|\]$/g, '');

  // Strictly permit only IPv4/IPv6 characters to guard against header injection
  if (!/^[0-9a-fA-F:.]+$/.test(candidate) || candidate.length > 45) {
    return 'Unknown';
  }
  return candidate;
}

/**
 * Returns true if the IP is loopback, link-local, or private RFC1918/ULA space
 * so server-side geolocation never sends internal addresses to external lookups.
 */
export function isPrivateOrLoopbackIp(ip: string): boolean {
  const lower = ip.trim().toLowerCase();
  if (!lower || lower === 'unknown' || lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) return true;

  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (!ipv4) return false;
  const a = Number(ipv4[1]);
  const b = Number(ipv4[2]);
  if (a > 255 || b > 255 || Number(ipv4[3]) > 255 || Number(ipv4[4]) > 255) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

/**
 * Parses User-Agent and optional Client Hints into clean human-readable device info.
 */
export function parseDeviceInfo(userAgent: string, hints?: ClientHintsInput): ParsedDeviceInfo {
  const ua = (userAgent || '').trim();
  const modelHint = clampText(hints?.model?.replace(/^"|"$/g, '') || '', 60);
  const platformHint = clampText(hints?.platform?.replace(/^"|"$/g, '') || '', 40);

  if (!ua && !platformHint) {
    return { deviceName: 'Unknown Device', deviceType: 'Unknown', os: 'Unknown OS', browser: 'Unknown Browser' };
  }

  // Bot detection
  if (/(bot|crawler|spider|headlesschrome|lighthouse|curl|wget)/i.test(ua) && !/chrome-headless-shell/i.test(ua)) {
    const isHeadless = /headlesschrome/i.test(ua);
    if (!isHeadless) {
      return {
        deviceName: 'Automated Client',
        deviceType: 'Bot',
        os: 'Automated',
        browser: 'Crawler / Bot',
      };
    }
  }

  // OS detection
  let os = 'Unknown OS';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    const ver = /OS (\d+[_\d]*)/i.exec(ua)?.[1]?.replace(/_/g, '.');
    os = ver ? `iOS ${ver}` : 'iOS';
  } else if (/Android/i.test(ua)) {
    const ver = /Android\s+([\d.]+)/i.exec(ua)?.[1];
    os = ver ? `Android ${ver}` : 'Android';
  } else if (/Windows NT 10\.0/i.test(ua)) {
    os = 'Windows 10/11';
  } else if (/Windows NT 6\.3/i.test(ua)) {
    os = 'Windows 8.1';
  } else if (/Windows/i.test(ua) || /^windows$/i.test(platformHint)) {
    os = 'Windows';
  } else if (/Mac OS X/i.test(ua) || /^macos$/i.test(platformHint)) {
    const ver = /Mac OS X (\d+[_\d]*)/i.exec(ua)?.[1]?.replace(/_/g, '.');
    os = ver ? `macOS ${ver}` : 'macOS';
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua) || /^linux$/i.test(platformHint)) {
    os = 'Linux';
  } else if (platformHint) {
    os = platformHint;
  }

  // Browser detection
  let browser = 'Unknown Browser';
  let m: RegExpExecArray | null;
  if ((m = /Edg(?:A|iOS)?\/([\d.]+)/.exec(ua))) {
    browser = `Microsoft Edge ${m[1].split('.')[0]}`;
  } else if ((m = /OPR\/([\d.]+)/.exec(ua))) {
    browser = `Opera ${m[1].split('.')[0]}`;
  } else if ((m = /SamsungBrowser\/([\d.]+)/.exec(ua))) {
    browser = `Samsung Internet ${m[1].split('.')[0]}`;
  } else if ((m = /Firefox\/([\d.]+)/.exec(ua))) {
    browser = `Firefox ${m[1].split('.')[0]}`;
  } else if ((m = /FxiOS\/([\d.]+)/.exec(ua))) {
    browser = `Firefox iOS ${m[1].split('.')[0]}`;
  } else if ((m = /CriOS\/([\d.]+)/.exec(ua))) {
    browser = `Chrome iOS ${m[1].split('.')[0]}`;
  } else if ((m = /(?:Chrome|HeadlessChrome)\/([\d.]+)/.exec(ua))) {
    browser = `Chrome ${m[1].split('.')[0]}`;
  } else if ((m = /Version\/([\d.]+).*Safari/.exec(ua))) {
    browser = `Safari ${m[1].split('.')[0]}`;
  } else if (/Safari/i.test(ua)) {
    browser = 'Safari';
  }

  // Device type & device name
  let deviceType: Exclude<DeviceType, 'Redacted'> = 'Desktop';
  let deviceName = 'Desktop Computer';

  if (/iPad/i.test(ua) || (/Tablet/i.test(ua) && !/Mobile/i.test(ua))) {
    deviceType = 'Tablet';
    deviceName = /iPad/i.test(ua) ? 'Apple iPad' : modelHint || 'Tablet';
  } else if (/iPhone/i.test(ua)) {
    deviceType = 'Mobile';
    deviceName = 'Apple iPhone';
  } else if (/Android/i.test(ua)) {
    const isMobile = /Mobile/i.test(ua) || hints?.mobile === true;
    deviceType = isMobile ? 'Mobile' : 'Tablet';
    const uaModel = /Android [^;]+;\s*([^)]+?)(?:\s+Build\/|\))/i.exec(ua)?.[1]?.trim();
    const cleanUaModel = uaModel && uaModel !== 'K' ? uaModel : '';
    deviceName = modelHint || cleanUaModel || (isMobile ? 'Android Phone' : 'Android Tablet');
  } else if (/Macintosh|Mac OS X/i.test(ua) || /^macos$/i.test(platformHint)) {
    deviceType = 'Desktop';
    deviceName = modelHint || 'MacBook / Mac';
  } else if (/Windows/i.test(ua) || /^windows$/i.test(platformHint)) {
    deviceType = 'Desktop';
    deviceName = modelHint || 'Windows PC';
  } else if (/CrOS/i.test(ua)) {
    deviceType = 'Desktop';
    deviceName = 'Chromebook';
  } else if (/Linux/i.test(ua) || /^linux$/i.test(platformHint)) {
    deviceType = 'Desktop';
    deviceName = modelHint || 'Linux Workstation';
  } else if (modelHint) {
    deviceName = modelHint;
  }

  return {
    deviceName: clampText(deviceName, CONSENT_FIELD_LIMITS.deviceName, 'Unknown Device'),
    deviceType,
    os: clampText(os, CONSENT_FIELD_LIMITS.os, 'Unknown OS'),
    browser: clampText(browser, CONSENT_FIELD_LIMITS.browser, 'Unknown Browser'),
  };
}

/**
 * Generates a Firestore-safe document ID matching ^[a-zA-Z0-9_\-]+$ (<= 128 chars).
 */
export function createConsentDocumentId(nowMs = Date.now(), randomHex?: string): string {
  const suffix =
    randomHex ||
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14));
  const safeSuffix = suffix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'anon';
  return `consent_${Math.floor(nowMs)}_${safeSuffix}`;
}

export interface BuildConsentInput {
  decision: ConsentDecision;
  visitorName?: string;
  serverContext?: Partial<ServerVisitorContext> | null;
  deviceInfo?: Partial<ParsedDeviceInfo> | null;
  screenResolution?: string;
  timezone?: string;
  language?: string;
  referrer?: string;
  landingPath?: string;
  userAgent?: string;
}

/**
 * Produces a strictly sanitized Firestore payload honoring every field limit in
 * firebase-blueprint.json and redacting IP/location/device telemetry when rejected.
 */
export function buildSanitizedConsentPayload(input: BuildConsentInput): VisitorConsentPayload {
  const decision: ConsentDecision = input.decision === 'accepted' ? 'accepted' : 'rejected';
  const safeName = clampText(input.visitorName || '', CONSENT_FIELD_LIMITS.visitorName, '');

  if (decision === 'rejected') {
    return {
      decision: 'rejected',
      visitorName: safeName,
      ip: REDACTED_MARKER,
      city: REDACTED_MARKER,
      region: REDACTED_MARKER,
      country: REDACTED_MARKER,
      countryCode: '',
      isp: REDACTED_MARKER,
      deviceName: REDACTED_MARKER,
      deviceType: 'Redacted',
      os: REDACTED_MARKER,
      browser: REDACTED_MARKER,
      screenResolution: 'Redacted',
      timezone: 'Redacted',
      language: 'Redacted',
      referrer: 'Redacted',
      landingPath: clampText(input.landingPath || '/', CONSENT_FIELD_LIMITS.landingPath, '/'),
      userAgent: REDACTED_MARKER,
    };
  }

  const rawUa = input.userAgent || input.serverContext?.userAgent || '';
  const parsed =
    input.deviceInfo && input.deviceInfo.deviceName && input.deviceInfo.deviceType
      ? {
          deviceName: input.deviceInfo.deviceName,
          deviceType: input.deviceInfo.deviceType,
          os: input.deviceInfo.os || 'Unknown OS',
          browser: input.deviceInfo.browser || 'Unknown Browser',
        }
      : parseDeviceInfo(rawUa, {
          model: input.serverContext?.chModel,
          platform: input.serverContext?.chPlatform,
          brands: input.serverContext?.chUa,
        });

  const safeDeviceType: DeviceType = ALLOWED_DEVICE_TYPES.includes(parsed.deviceType)
    ? parsed.deviceType
    : 'Unknown';

  return {
    decision: 'accepted',
    visitorName: safeName,
    ip: clampText(input.serverContext?.ip || 'Unknown', CONSENT_FIELD_LIMITS.ip, 'Unknown'),
    city: clampText(input.serverContext?.city || 'Unknown', CONSENT_FIELD_LIMITS.city, 'Unknown'),
    region: clampText(input.serverContext?.region || '', CONSENT_FIELD_LIMITS.region, ''),
    country: clampText(input.serverContext?.country || 'Unknown', CONSENT_FIELD_LIMITS.country, 'Unknown'),
    countryCode: clampText(
      (input.serverContext?.countryCode || '').toUpperCase(),
      CONSENT_FIELD_LIMITS.countryCode,
      '',
    ),
    isp: clampText(input.serverContext?.isp || 'Unknown', CONSENT_FIELD_LIMITS.isp, 'Unknown'),
    deviceName: clampText(parsed.deviceName, CONSENT_FIELD_LIMITS.deviceName, 'Unknown Device'),
    deviceType: safeDeviceType,
    os: clampText(parsed.os, CONSENT_FIELD_LIMITS.os, 'Unknown OS'),
    browser: clampText(parsed.browser, CONSENT_FIELD_LIMITS.browser, 'Unknown Browser'),
    screenResolution: clampText(
      input.screenResolution || 'Unknown',
      CONSENT_FIELD_LIMITS.screenResolution,
      'Unknown',
    ),
    timezone: clampText(input.timezone || 'Unknown', CONSENT_FIELD_LIMITS.timezone, 'Unknown'),
    language: clampText(input.language || 'Unknown', CONSENT_FIELD_LIMITS.language, 'Unknown'),
    referrer: clampText(input.referrer || 'Direct', CONSENT_FIELD_LIMITS.referrer, 'Direct'),
    landingPath: clampText(input.landingPath || '/', CONSENT_FIELD_LIMITS.landingPath, '/'),
    userAgent: clampText(rawUa || 'Unknown', CONSENT_FIELD_LIMITS.userAgent, 'Unknown'),
  };
}

/**
 * Escapes CSV fields and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function formatConsentsCsv(records: VisitorConsentDocument[]): string {
  const headers = [
    'Timestamp (UTC)',
    'Decision',
    'Visitor Name',
    'IP Address',
    'City',
    'Region',
    'Country',
    'ISP',
    'Device Name',
    'Device Type',
    'OS',
    'Browser',
    'Screen',
    'Timezone',
    'Language',
    'Referrer',
    'Landing Path',
  ];
  const rows = records.map((r) => [
    r.createdAtIso || '',
    r.decision,
    r.visitorName || 'Anonymous',
    r.ip,
    r.city,
    r.region,
    r.country,
    r.isp,
    r.deviceName,
    r.deviceType,
    r.os,
    r.browser,
    r.screenResolution,
    r.timezone,
    r.language,
    r.referrer,
    r.landingPath,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
