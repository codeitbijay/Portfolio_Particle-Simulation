export interface ServerContactPayload {
  name: string;
  email: string;
  topic: string;
  message: string;
  website?: string;
}

export interface SanitizedContactSubmission {
  name: string;
  email: string;
  topic: string;
  message: string;
  isBotTrap: boolean;
}

export interface ServerValidationResult {
  valid: boolean;
  errors: Partial<Record<'name' | 'email' | 'topic' | 'message', string>>;
  data?: SanitizedContactSubmission;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HEADER_INJECTION_RE = /[\r\n]/;

/**
 * Escapes untrusted text for safe insertion into HTML email templates.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Strictly validates and sanitizes an incoming contact form JSON body.
 * Blocks malformed addresses, oversized fields, and CRLF header injection.
 */
export function validateServerContactPayload(raw: unknown): ServerValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      errors: { message: 'Invalid request payload.' },
    };
  }

  const body = raw as Record<string, unknown>;
  const rawWebsite = typeof body.website === 'string' ? body.website.trim() : '';
  if (rawWebsite.length > 0) {
    // Hidden honeypot filled by automated bot
    return {
      valid: true,
      errors: {},
      data: {
        name: 'Bot',
        email: 'bot@invalid.local',
        topic: 'Honeypot',
        message: 'Dropped',
        isBotTrap: true,
      },
    };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const topic =
    typeof body.topic === 'string' && body.topic.trim().length > 0
      ? body.topic.trim()
      : 'Portfolio Inquiry';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  const errors: Partial<Record<'name' | 'email' | 'topic' | 'message', string>> = {};

  if (name.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  } else if (name.length > 120 || HEADER_INJECTION_RE.test(name)) {
    errors.name = 'Please enter a valid single-line name under 120 characters.';
  }

  if (!EMAIL_RE.test(email) || email.length > 200 || HEADER_INJECTION_RE.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (topic.length > 120 || HEADER_INJECTION_RE.test(topic)) {
    errors.topic = 'Please select a valid focus area.';
  }

  if (message.length < 10) {
    errors.message = 'Please share a brief note (at least 10 characters).';
  } else if (message.length > 4000) {
    errors.message = 'Please keep your message under 4,000 characters.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      name,
      email,
      topic,
      message,
      isBotTrap: false,
    },
  };
}

/**
 * Builds clean, XSS-safe plain-text and HTML email bodies for portfolio inquiry notifications.
 */
export function buildInquiryEmailContent(
  submission: Pick<SanitizedContactSubmission, 'name' | 'email' | 'topic' | 'message'>,
  submittedAtIso: string,
): { subject: string; text: string; html: string } {
  const subject = `Portfolio Inquiry — ${submission.topic} (from ${submission.name})`;
  const text = [
    'New Portfolio Inquiry for Bijay Pal',
    '====================================',
    `From: ${submission.name} <${submission.email}>`,
    `Focus Area: ${submission.topic}`,
    `Submitted At: ${submittedAtIso}`,
    '',
    'Message:',
    submission.message,
  ].join('\n');

  const safeName = escapeHtml(submission.name);
  const safeEmail = escapeHtml(submission.email);
  const safeTopic = escapeHtml(submission.topic);
  const safeMessage = escapeHtml(submission.message).replace(/\r?\n/g, '<br />');
  const safeTime = escapeHtml(submittedAtIso);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #08080a; color: #f5f5f3; padding: 32px; border-radius: 14px;">
      <p style="font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #8e87ff; margin: 0 0 8px;">New Portfolio Inquiry</p>
      <h2 style="font-size: 22px; margin: 0 0 24px; color: #ffffff;">${safeTopic}</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
        <tr>
          <td style="padding: 8px 0; color: #a1a1aa; width: 110px;">Name</td>
          <td style="padding: 8px 0; color: #ffffff; font-weight: 600;">${safeName}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #a1a1aa;">Email</td>
          <td style="padding: 8px 0; color: #8e87ff;">${safeEmail}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #a1a1aa;">Submitted</td>
          <td style="padding: 8px 0; color: #d4d4d8;">${safeTime}</td>
        </tr>
      </table>
      <div style="background: #121218; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 18px; font-size: 15px; line-height: 1.65; color: #f5f5f3;">
        ${safeMessage}
      </div>
      <p style="font-size: 12px; color: #71717a; margin: 20px 0 0;">Hit reply to respond directly to ${safeName}.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

/**
 * Pure sliding-window rate limiter for protecting the public contact route against spam floods.
 */
export class ContactRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 5, windowMs = 10 * 60 * 1000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const cutoff = nowMs - this.windowMs;
    const existing = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (existing.length >= this.maxRequests) {
      const oldest = existing[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.hits.set(key, existing);
      return { allowed: false, retryAfterSec };
    }

    existing.push(nowMs);
    this.hits.set(key, existing);

    // Opportunistic bound cleanup so map never grows unbounded
    if (this.hits.size > 500) {
      for (const [k, list] of this.hits.entries()) {
        const fresh = list.filter((ts) => ts > cutoff);
        if (fresh.length === 0) this.hits.delete(k);
        else this.hits.set(k, fresh);
      }
    }

    return { allowed: true, retryAfterSec: 0 };
  }
}
