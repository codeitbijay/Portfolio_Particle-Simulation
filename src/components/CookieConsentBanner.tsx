import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronUp, Cookie, Loader2, ShieldCheck, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CONSENT_FIELD_LIMITS,
  buildSanitizedConsentPayload,
  createConsentDocumentId,
  parseDeviceInfo,
  type ConsentDecision,
  type ServerVisitorContext,
} from '../utils/visitorTelemetry';

const CONSENT_STORAGE_KEY = 'bp_cookie_consent_v1';

interface StoredConsent {
  decision: ConsentDecision;
  updatedAt: string;
}

interface NavigatorUAData {
  mobile?: boolean;
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<{
    model?: string;
    platform?: string;
    platformVersion?: string;
  }>;
}

export interface CookieConsentBannerProps {
  forceOpen: boolean;
  onCloseForceOpen: () => void;
  onConsentSaved?: (decision: ConsentDecision) => void;
}

function readStoredConsent(): StoredConsent | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    if (parsed.decision === 'accepted' || parsed.decision === 'rejected') {
      return {
        decision: parsed.decision,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function setConsentCookie(decision: ConsentDecision) {
  try {
    if (decision === 'accepted') {
      document.cookie = 'bp_cookie_consent=accepted; Max-Age=15552000; Path=/; SameSite=Lax';
    } else {
      document.cookie = 'bp_cookie_consent=; Max-Age=0; Path=/; SameSite=Lax';
    }
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

async function collectBrowserHints(): Promise<{
  model?: string;
  platform?: string;
  platformVersion?: string;
  mobile?: boolean;
}> {
  try {
    const nav = navigator as Navigator & { userAgentData?: NavigatorUAData };
    if (!nav.userAgentData) return {};
    if (typeof nav.userAgentData.getHighEntropyValues === 'function') {
      const high = await nav.userAgentData.getHighEntropyValues([
        'model',
        'platform',
        'platformVersion',
      ]);
      return {
        model: high.model || undefined,
        platform: high.platform || nav.userAgentData.platform || undefined,
        platformVersion: high.platformVersion || undefined,
        mobile: nav.userAgentData.mobile,
      };
    }
    return {
      platform: nav.userAgentData.platform || undefined,
      mobile: nav.userAgentData.mobile,
    };
  } catch {
    return {};
  }
}

export function CookieConsentBanner({
  forceOpen,
  onCloseForceOpen,
  onConsentSaved,
}: CookieConsentBannerProps) {
  const [visible, setVisible] = useState(false);
  const [existingDecision, setExistingDecision] = useState<ConsentDecision | null>(null);
  const [showNameField, setShowNameField] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [savingDecision, setSavingDecision] = useState<ConsentDecision | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const stored = readStoredConsent();
    if (stored) {
      setExistingDecision(stored.decision);
      setVisible(false);
    } else {
      // Wait until the hero particle intro settles before sliding in
      const timer = window.setTimeout(() => setVisible(true), 1800);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const isOpen = visible || forceOpen;

  const handleClose = () => {
    setVisible(false);
    onCloseForceOpen();
  };

  const recordConsent = async (decision: ConsentDecision) => {
    if (savingDecision) return;
    setSavingDecision(decision);
    setErrorMessage(null);

    try {
      let serverContext: Partial<ServerVisitorContext> | null = null;
      let deviceInfo = null;
      let screenResolution = 'Unknown';
      let timezone = 'Unknown';
      let language = 'Unknown';
      let referrer = 'Direct';
      const landingPath = window.location.pathname || '/';
      const rawUa = navigator.userAgent || '';

      if (decision === 'accepted') {
        const [ctxRes, uaHints] = await Promise.all([
          fetch('/api/visitor-context', { method: 'GET', cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          collectBrowserHints(),
        ]);

        if (ctxRes && ctxRes.ok && ctxRes.context) {
          serverContext = ctxRes.context as ServerVisitorContext;
        }

        deviceInfo = parseDeviceInfo(rawUa || serverContext?.userAgent || '', {
          model: uaHints.model || serverContext?.chModel,
          platform: uaHints.platform || serverContext?.chPlatform,
          platformVersion: uaHints.platformVersion,
          mobile: uaHints.mobile,
          brands: serverContext?.chUa,
        });

        screenResolution = `${window.screen.width}x${window.screen.height}`;
        try {
          timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown';
        } catch {
          timezone = 'Unknown';
        }
        language = navigator.language || 'Unknown';
        referrer = document.referrer || 'Direct';
      }

      const payload = buildSanitizedConsentPayload({
        decision,
        visitorName,
        serverContext,
        deviceInfo,
        screenResolution,
        timezone,
        language,
        referrer,
        landingPath,
        userAgent: rawUa,
      });

      const docId = createConsentDocumentId();
      const docPath = `visitor_consents/${docId}`;

      try {
        await setDoc(doc(db, 'visitor_consents', docId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }

      const stored: StoredConsent = {
        decision,
        updatedAt: new Date().toISOString(),
      };
      try {
        window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(stored));
      } catch {
        // Ignore storage errors in private browsing
      }
      setConsentCookie(decision);
      setExistingDecision(decision);
      onConsentSaved?.(decision);
      handleClose();
    } catch {
      setErrorMessage('Could not save your preference right now. Please try again.');
    } finally {
      setSavingDecision(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          role="dialog"
          aria-modal="false"
          aria-labelledby="cookie-consent-title"
          aria-describedby="cookie-consent-desc"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.98 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed left-4 bottom-4 z-40 w-[calc(100vw-2rem)] max-w-[390px] rounded-2xl border border-white/15 bg-[#101015]/95 p-5 text-[#f5f5f3] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:left-6 sm:bottom-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#635bff]/35 bg-[#635bff]/15 text-[#8e87ff]">
                <Cookie className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="cookie-consent-title"
                  className="font-display text-sm font-semibold tracking-tight text-white"
                >
                  Cookie &amp; Analytics Preferences
                </h2>
                {existingDecision && (
                  <p className="text-[11px] text-zinc-400">
                    Current setting:{' '}
                    <span className="font-medium text-zinc-200 capitalize">{existingDecision}</span>
                  </p>
                )}
              </div>
            </div>

            {forceOpen && (
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close cookie preferences"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-zinc-400 transition-colors hover:border-white/25 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <p
            id="cookie-consent-desc"
            className="mt-3 text-xs leading-relaxed text-zinc-300"
          >
            This site uses optional analytics cookies to help the site owner understand visits
            (IP address, approximate location, device type, OS, and browser). Rejecting declines
            telemetry and records only an anonymous declined choice.
          </p>

          {/* Optional visitor name disclosure (since browsers never expose real device owner names) */}
          <div className="mt-3 border-t border-white/10 pt-2.5">
            <button
              type="button"
              onClick={() => setShowNameField((prev) => !prev)}
              aria-expanded={showNameField}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#a39dff] transition-colors hover:text-white cursor-pointer"
            >
              <span>Introduce yourself (optional)</span>
              {showNameField ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {showNameField && (
              <div className="mt-2 space-y-1.5">
                <label htmlFor="cookie-visitor-name" className="sr-only">
                  Your name (optional)
                </label>
                <input
                  id="cookie-visitor-name"
                  type="text"
                  maxLength={CONSENT_FIELD_LIMITS.visitorName}
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Optional name or company (e.g. Priya · Hiring Team)"
                  className="w-full rounded-lg border border-white/15 bg-[#08080a] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#635bff] focus:outline-none"
                />
                <p className="text-[10.5px] leading-snug text-zinc-400">
                  Browsers never share your personal name automatically — add it here only if
                  you&apos;d like Bijay to recognize your visit.
                </p>
              </div>
            )}
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="mt-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
            >
              {errorMessage}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-2.5">
            <button
              type="button"
              disabled={savingDecision !== null}
              onClick={() => void recordConsent('rejected')}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-white/35 hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              {savingDecision === 'rejected' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Reject</span>
              )}
            </button>

            <button
              type="button"
              disabled={savingDecision !== null}
              onClick={() => void recordConsent('accepted')}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#635bff] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5249f5] disabled:opacity-50 cursor-pointer"
            >
              {savingDecision === 'accepted' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Accept Cookies</span>
                </>
              )}
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
