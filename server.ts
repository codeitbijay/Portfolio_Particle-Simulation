import 'dotenv/config';
import express from 'express';
import net from 'net';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ContactRateLimiter,
  buildInquiryEmailContent,
  validateServerContactPayload,
  type SanitizedContactSubmission,
} from './src/utils/contactServer.ts';
import {
  clampText,
  isPrivateOrLoopbackIp,
  normalizeClientIp,
  type ServerVisitorContext,
} from './src/utils/visitorTelemetry.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_RECIPIENT = 'imbijaypal016@gmail.com';
const PORT = Number(process.env.PORT || 3000);
const rateLimiter = new ContactRateLimiter(5, 10 * 60 * 1000);
const visitorContextRateLimiter = new ContactRateLimiter(30, 10 * 60 * 1000);

async function lookupIpGeolocation(ip: string): Promise<{
  city: string;
  region: string;
  country: string;
  countryCode: string;
  isp: string;
}> {
  if (!ip || ip === 'Unknown' || isPrivateOrLoopbackIp(ip) || net.isIP(ip) === 0) {
    return {
      city: 'Local / Preview Network',
      region: '',
      country: 'Local Network',
      countryCode: '',
      isp: 'Private / Localhost',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_000);

  try {
    // Allowlisted HTTPS IP geolocation service using strictly validated IP literal (prevents SSRF)
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      return { city: 'Unknown', region: '', country: 'Unknown', countryCode: '', isp: 'Unknown' };
    }

    const data = (await res.json().catch(() => null)) as {
      success?: boolean;
      city?: string;
      region?: string;
      country?: string;
      country_code?: string;
      connection?: { isp?: string; org?: string };
    } | null;

    if (!data || data.success === false) {
      return { city: 'Unknown', region: '', country: 'Unknown', countryCode: '', isp: 'Unknown' };
    }

    return {
      city: clampText(data.city || 'Unknown', 80, 'Unknown'),
      region: clampText(data.region || '', 80, ''),
      country: clampText(data.country || 'Unknown', 80, 'Unknown'),
      countryCode: clampText((data.country_code || '').toUpperCase(), 8, ''),
      isp: clampText(data.connection?.isp || data.connection?.org || 'Unknown', 120, 'Unknown'),
    };
  } catch {
    return { city: 'Unknown', region: '', country: 'Unknown', countryCode: '', isp: 'Unknown' };
  } finally {
    clearTimeout(timeout);
  }
}

type DeliveryProvider = 'resend' | 'smtp' | 'formsubmit';

interface DeliveryOutcome {
  ok: boolean;
  provider?: DeliveryProvider;
  needsActivation?: boolean;
  detail?: string;
}

async function sendViaResend(
  to: string,
  submission: SanitizedContactSubmission,
  content: { subject: string; text: string; html: string },
): Promise<DeliveryOutcome> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ok: false };

  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'Portfolio Contact <onboarding@resend.dev>';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: submission.email,
        subject: content.subject,
        text: content.text,
        html: content.html,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, detail: `Resend rejected request (${res.status}): ${errText.slice(0, 140)}` };
    }
    return { ok: true, provider: 'resend' };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : 'Resend network error' };
  } finally {
    clearTimeout(timeout);
  }
}

async function sendViaSmtp(
  to: string,
  submission: SanitizedContactSubmission,
  content: { subject: string; text: string; html: string },
): Promise<DeliveryOutcome> {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!user || !pass) return { ok: false };

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = port === 465;

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 12_000,
    });

    await transporter.sendMail({
      from: `"${submission.name.replace(/"/g, '')} (Portfolio)" <${user}>`,
      to,
      replyTo: submission.email,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });

    return { ok: true, provider: 'smtp' };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : 'SMTP delivery failed' };
  }
}

async function sendViaFormSubmit(
  to: string,
  submission: SanitizedContactSubmission,
  content: { subject: string },
  requestOrigin: string,
): Promise<DeliveryOutcome> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(to)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: requestOrigin,
        Referer: `${requestOrigin}/`,
      },
      body: JSON.stringify({
        name: submission.name,
        email: submission.email,
        _replyto: submission.email,
        _subject: content.subject,
        _template: 'table',
        _captcha: 'false',
        topic: submission.topic,
        message: submission.message,
      }),
      signal: controller.signal,
    });

    const json = (await res.json().catch(() => null)) as
      | { success?: string | boolean; message?: string }
      | null;
    const msg = String(json?.message ?? '');
    const lowerMsg = msg.toLowerCase();
    const needsActivation =
      lowerMsg.includes('activation') ||
      lowerMsg.includes('confirm') ||
      lowerMsg.includes('activate');

    if (res.ok && (json?.success === 'true' || json?.success === true || needsActivation)) {
      return {
        ok: true,
        provider: 'formsubmit',
        needsActivation,
        detail: msg || undefined,
      };
    }

    return {
      ok: false,
      detail: msg || `FormSubmit returned status ${res.status}`,
    };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : 'Email relay unreachable' };
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.use((_req, res, next) => {
    res.setHeader('Accept-CH', 'Sec-CH-UA-Model, Sec-CH-UA-Platform, Sec-CH-UA-Platform-Version');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/visitor-context', async (req, res) => {
    const rawIp =
      (typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'] : '') ||
      req.ip ||
      req.socket.remoteAddress ||
      '';
    const ip = normalizeClientIp(rawIp);

    const limit = visitorContextRateLimiter.check(ip);
    if (!limit.allowed) {
      res.status(429).json({ ok: false, error: 'Too many requests' });
      return;
    }

    const geo = await lookupIpGeolocation(ip);
    const context: ServerVisitorContext = {
      ip,
      city: geo.city,
      region: geo.region,
      country: geo.country,
      countryCode: geo.countryCode,
      isp: geo.isp,
      userAgent: clampText(req.get('user-agent') || '', 320, ''),
      chModel: clampText(req.get('sec-ch-ua-model') || '', 80, ''),
      chPlatform: clampText(req.get('sec-ch-ua-platform') || '', 64, ''),
      chUa: clampText(req.get('sec-ch-ua') || '', 120, ''),
    };

    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, context });
  });

  app.post('/api/contact', async (req, res) => {
    const validation = validateServerContactPayload(req.body);
    if (!validation.valid || !validation.data) {
      res.status(400).json({
        ok: false,
        errors: validation.errors,
        error: 'Please check the highlighted fields and try again.',
      });
      return;
    }

    // Quietly drop automated bot trap without sending external email
    if (validation.data.isBotTrap) {
      res.json({ ok: true, delivered: true });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = rateLimiter.check(clientIp);
    if (!limit.allowed) {
      res.status(429).json({
        ok: false,
        error: `Too many messages sent recently. Please try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s) or email directly.`,
      });
      return;
    }

    const recipient = (process.env.CONTACT_TO_EMAIL?.trim() || DEFAULT_RECIPIENT).toLowerCase();
    const submittedAt = new Date().toISOString();
    const content = buildInquiryEmailContent(validation.data, submittedAt);

    // Derive a valid public HTTPS origin for relay headers (never uses arbitrary user-supplied URLs)
    const configuredAppUrl = process.env.APP_URL?.trim();
    const hostHeader = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
    const protoHeader = req.get('x-forwarded-proto') || (hostHeader.startsWith('localhost') ? 'http' : 'https');
    const safeOrigin =
      configuredAppUrl && /^https?:\/\//i.test(configuredAppUrl)
        ? configuredAppUrl.replace(/\/+$/, '')
        : `${protoHeader}://${hostHeader}`;

    // Priority 1: Resend API -> Priority 2: Direct SMTP (Gmail/Custom) -> Priority 3: FormSubmit zero-config relay
    let outcome: DeliveryOutcome = { ok: false };

    if (process.env.RESEND_API_KEY?.trim()) {
      outcome = await sendViaResend(recipient, validation.data, content);
    }
    if (!outcome.ok && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()) {
      outcome = await sendViaSmtp(recipient, validation.data, content);
    }
    if (!outcome.ok) {
      outcome = await sendViaFormSubmit(recipient, validation.data, content, safeOrigin);
    }

    if (outcome.ok) {
      res.json({
        ok: true,
        delivered: true,
        provider: outcome.provider,
        needsActivation: Boolean(outcome.needsActivation),
        recipient,
      });
      return;
    }

    res.status(502).json({
      ok: false,
      delivered: false,
      error:
        'Automatic email delivery is currently unavailable. Use the direct email button below so your note reaches Bijay right away.',
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
