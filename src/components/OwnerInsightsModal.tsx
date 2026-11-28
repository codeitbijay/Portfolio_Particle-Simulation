import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Timestamp,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Download,
  Globe,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Search,
  ShieldAlert,
  Smartphone,
  Tablet,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  OWNER_EMAIL,
  formatConsentsCsv,
  type ConsentDecision,
  type DeviceType,
  type VisitorConsentDocument,
} from '../utils/visitorTelemetry';

interface OwnerInsightsModalProps {
  open: boolean;
  onClose: () => void;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Just now';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function DeviceIcon({ type }: { type: DeviceType }) {
  if (type === 'Mobile') return <Smartphone className="h-3.5 w-3.5 text-[#8e87ff]" aria-hidden="true" />;
  if (type === 'Tablet') return <Tablet className="h-3.5 w-3.5 text-[#8e87ff]" aria-hidden="true" />;
  return <Laptop className="h-3.5 w-3.5 text-[#8e87ff]" aria-hidden="true" />;
}

export function OwnerInsightsModal({ open, onClose }: OwnerInsightsModalProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [records, setRecords] = useState<VisitorConsentDocument[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [filterDecision, setFilterDecision] = useState<'all' | ConsentDecision>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isVerifiedOwner = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !authReady || !isVerifiedOwner) {
      setRecords([]);
      setLoadingRecords(false);
      return;
    }

    setLoadingRecords(true);
    setDataError(null);

    const q = query(
      collection(db, 'visitor_consents'),
      orderBy('createdAt', 'desc'),
      limit(200),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const mapped: VisitorConsentDocument[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          const createdTs = data.createdAt as Timestamp | null | undefined;
          return {
            id: snap.id,
            decision: data.decision === 'accepted' ? 'accepted' : 'rejected',
            visitorName: String(data.visitorName || ''),
            ip: String(data.ip || 'Unknown'),
            city: String(data.city || 'Unknown'),
            region: String(data.region || ''),
            country: String(data.country || 'Unknown'),
            countryCode: String(data.countryCode || ''),
            isp: String(data.isp || 'Unknown'),
            deviceName: String(data.deviceName || 'Unknown Device'),
            deviceType: (data.deviceType || 'Unknown') as DeviceType,
            os: String(data.os || 'Unknown OS'),
            browser: String(data.browser || 'Unknown Browser'),
            screenResolution: String(data.screenResolution || 'Unknown'),
            timezone: String(data.timezone || 'Unknown'),
            language: String(data.language || 'Unknown'),
            referrer: String(data.referrer || 'Direct'),
            landingPath: String(data.landingPath || '/'),
            userAgent: String(data.userAgent || ''),
            createdAtIso: createdTs && typeof createdTs.toDate === 'function'
              ? createdTs.toDate().toISOString()
              : null,
          };
        });
        setRecords(mapped);
        setLoadingRecords(false);
      },
      (err) => {
        setLoadingRecords(false);
        setDataError('Could not load visitor consent logs. Verify you are signed in as the site owner.');
        try {
          handleFirestoreError(err, OperationType.LIST, 'visitor_consents');
        } catch {
          // Structured error logged via handleFirestoreError; surfaced cleanly in modal UI
        }
      },
    );

    return () => unsubscribe();
  }, [open, authReady, isVerifiedOwner]);

  const stats = useMemo(() => {
    const total = records.length;
    const accepted = records.filter((r) => r.decision === 'accepted').length;
    const rejected = total - accepted;
    const countries = new Set(
      records
        .filter(
          (r) =>
            r.decision === 'accepted' &&
            r.country &&
            r.country !== 'Unknown' &&
            r.country !== 'Local Network',
        )
        .map((r) => r.country),
    );
    return {
      total,
      accepted,
      rejected,
      acceptRate: total > 0 ? Math.round((accepted / total) * 100) : 0,
      uniqueCountries: countries.size,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (filterDecision !== 'all' && r.decision !== filterDecision) return false;
      if (!q) return true;
      const haystack = [
        r.visitorName,
        r.ip,
        r.city,
        r.region,
        r.country,
        r.isp,
        r.deviceName,
        r.deviceType,
        r.os,
        r.browser,
        r.timezone,
        r.referrer,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, filterDecision, searchQuery]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.';
      setAuthError(
        msg.includes('popup-closed-by-user')
          ? 'Sign-in popup was closed before finishing.'
          : 'Could not complete Google sign-in. Please allow popups and try again.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth).catch(() => {});
  };

  const handleDeleteRecord = async (recordId: string) => {
    setDeletingId(recordId);
    setDataError(null);
    try {
      await deleteDoc(doc(db, 'visitor_consents', recordId));
    } catch (err) {
      setDataError('Could not delete that entry.');
      try {
        handleFirestoreError(err, OperationType.DELETE, `visitor_consents/${recordId}`);
      } catch {
        // Logged structurally via handleFirestoreError
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = formatConsentsCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visitor_consents_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-insights-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0e0e13] text-[#f5f5f3] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#635bff]/35 bg-[#635bff]/15 text-[#8e87ff]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="owner-insights-title"
                className="font-display text-lg font-semibold text-white"
              >
                Owner Visitor Insights
              </h2>
              <p className="text-xs text-zinc-400">
                Private cookie consent &amp; visitor telemetry audit log
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/35 hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close owner insights dialog"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-zinc-300 transition-colors hover:bg-white hover:text-[#08080a] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {!authReady ? (
            <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Checking authentication...
            </div>
          ) : !user ? (
            <div className="mx-auto max-w-md py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#635bff]/30 bg-[#635bff]/15 text-[#8e87ff]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-white">
                Site Owner Sign-In Required
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Visitor IP addresses, locations, and device details are protected by Firestore
                security rules and accessible only to the verified site owner account (
                <span className="text-zinc-200">{OWNER_EMAIL}</span>).
              </p>

              {authError && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
                >
                  {authError}
                </p>
              )}

              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#635bff] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5249f5] disabled:opacity-60 cursor-pointer"
              >
                {signingIn ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Sign in with Google</span>
                )}
              </button>
            </div>
          ) : !isVerifiedOwner ? (
            <div className="mx-auto max-w-md py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/10 text-amber-300">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-white">
                Access Restricted
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Signed in as <strong className="text-white">{user.email}</strong>. Only the
                verified site owner (<span className="text-zinc-200">{OWNER_EMAIL}</span>) can view
                recorded visitor consent data.
              </p>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Switch Google account</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* KPI Summary */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3.5">
                  <p className="text-[11px] text-zinc-400">Total Responses</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
                    {stats.total}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] p-3.5">
                  <p className="text-[11px] text-emerald-300/80">Accepted</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-300">
                    {stats.accepted}{' '}
                    <span className="text-xs font-normal text-emerald-300/70">
                      ({stats.acceptRate}%)
                    </span>
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3.5">
                  <p className="text-[11px] text-zinc-400">Rejected</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-zinc-200">
                    {stats.rejected}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3.5">
                  <p className="text-[11px] text-zinc-400">Unique Countries</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#a39dff]">
                    {stats.uniqueCountries}
                  </p>
                </div>
              </div>

              {/* Filter & Search Toolbar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.02] p-1">
                  {(['all', 'accepted', 'rejected'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilterDecision(tab)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                        filterDecision === tab
                          ? 'bg-[#635bff] text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <div className="flex flex-1 items-center gap-2 sm:max-w-md sm:justify-end">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                      aria-hidden="true"
                    />
                    <label htmlFor="owner-insights-search" className="sr-only">
                      Search visitor records
                    </label>
                    <input
                      id="owner-insights-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by IP, city, country, device, name..."
                      className="w-full rounded-lg border border-white/15 bg-[#08080a] py-2 pr-3 pl-8 text-xs text-white placeholder:text-zinc-500 focus:border-[#635bff] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={filteredRecords.length === 0}
                    onClick={handleExportCsv}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white hover:text-[#08080a] disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {dataError && (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
                >
                  {dataError}
                </p>
              )}

              {loadingRecords ? (
                <div className="flex items-center justify-center py-12 text-xs text-zinc-400">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Loading visitor consent records...
                </div>
              ) : filteredRecords.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 py-12 text-center text-xs text-zinc-400">
                  No visitor consent records match your current filter yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRecords.map((rec) => {
                    const locationStr =
                      rec.decision === 'rejected'
                        ? 'Not collected (rejected)'
                        : [rec.city, rec.region, rec.country].filter(Boolean).join(', ') || 'Unknown';
                    return (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-white/10 bg-white/[0.02] p-4 transition-colors hover:border-white/20"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2.5">
                            {rec.decision === 'accepted' ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Accepted
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-500/30 bg-zinc-500/10 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                                <XCircle className="h-3 w-3" aria-hidden="true" />
                                Rejected
                              </span>
                            )}
                            <span className="text-xs font-semibold text-white">
                              {rec.visitorName || 'Anonymous Visitor'}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-400">
                              {formatTimestamp(rec.createdAtIso)}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={deletingId === rec.id}
                            onClick={() => void handleDeleteRecord(rec.id)}
                            aria-label={`Delete consent record ${rec.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] text-zinc-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === rec.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : (
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>Delete</span>
                          </button>
                        </div>

                        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-white/10 pt-3 text-xs sm:grid-cols-3">
                          <div>
                            <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                              <Globe className="h-3 w-3 text-[#8e87ff]" aria-hidden="true" />
                              Network &amp; Location
                            </p>
                            <p className="mt-1 font-mono text-zinc-200">{rec.ip}</p>
                            <p className="mt-0.5 text-zinc-300">{locationStr}</p>
                            {rec.decision === 'accepted' && rec.isp && rec.isp !== 'Unknown' && (
                              <p className="mt-0.5 text-[11px] text-zinc-500">ISP: {rec.isp}</p>
                            )}
                          </div>

                          <div>
                            <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                              <DeviceIcon type={rec.deviceType} />
                              Device &amp; Platform
                            </p>
                            <p className="mt-1 text-zinc-200">
                              {rec.deviceName}{' '}
                              <span className="text-zinc-500">({rec.deviceType})</span>
                            </p>
                            <p className="mt-0.5 text-zinc-300">
                              {rec.os} · {rec.browser}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] text-zinc-500">Session Context</p>
                            <p className="mt-1 text-zinc-300">
                              Screen: <span className="text-zinc-200">{rec.screenResolution}</span>{' '}
                              · Lang: <span className="text-zinc-200">{rec.language}</span>
                            </p>
                            <p className="mt-0.5 text-zinc-400">TZ: {rec.timezone}</p>
                            <p className="mt-0.5 truncate text-[11px] text-zinc-500" title={rec.referrer}>
                              Ref: {rec.referrer}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
