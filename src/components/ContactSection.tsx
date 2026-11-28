import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Check, Copy, Download, Loader2, Mail, X } from 'lucide-react';
import { ASSETS, PROFILE, generateResumeText } from '../data/portfolioData';
import { validateContactForm, type ContactFormInput } from '../utils/particleMath';
import { MagneticButton, RollingText } from './MagneticButton';
import { ParticleMarquee } from './ParticleMarquee';

interface ContactSectionProps {
  modalOpen: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
  onOpenCookiePrefs?: () => void;
  onOpenOwnerInsights?: () => void;
}

const TOPICS = [
  'Training & Capability Building',
  'Power BI & Analytics Dashboards',
  'Quality, ISO/CMMI & Audits',
  'Power Automate & SharePoint',
  'Full-Time / Advisory Role',
];

const COLLAB_STEPS = [
  {
    index: '01',
    title: 'Share your challenge',
    detail:
      "Send an inquiry, email directly, or connect on LinkedIn with your team's goals.",
  },
  {
    index: '02',
    title: 'Direct personal reply',
    detail:
      'Straight from me — no auto-responders — reviewing KPI, training, or quality scope.',
  },
  {
    index: '03',
    title: 'Structured next step',
    detail:
      'Clear capability roadmap, dashboard design, or automation workflow plan.',
  },
] as const;

function ContactAmbientCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = canvas.clientWidth || 1280;
    let height = canvas.clientHeight || 620;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    interface Star {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      violet: boolean;
      alpha: number;
      phase: number;
    }

    const stars: Star[] = [];
    const pointer = { x: -999, y: -999, active: false };
    let frameId = 0;
    let isVisible = false;
    let elapsed = 0;

    const init = () => {
      stars.length = 0;
      const count = width < 768 ? 36 : 72;
      for (let i = 0; i < count; i++) {
        const s1 = Math.abs(Math.sin(i * 23.17 + 0.9) * 43758.5453) % 1;
        const s2 = Math.abs(Math.sin(i * 59.31 + 2.4) * 29173.412) % 1;
        stars.push({
          x: s1 * width,
          y: s2 * height,
          vx: (s1 - 0.5) * 10,
          vy: -(6 + s2 * 14),
          r: i % 5 === 0 ? 2.0 : 1.15,
          violet: i % 3 === 0,
          alpha: 0.25 + s1 * 0.42,
          phase: i * 0.77,
        });
      }
    };

    const resize = () => {
      width = Math.max(200, canvas.clientWidth || 1280);
      height = Math.max(260, canvas.clientHeight || 620);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      init();
    };

    const draw = (dt: number) => {
      elapsed += dt;
      ctx.clearRect(0, 0, width, height);
      const damp = Math.exp(-2.2 * dt);

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (pointer.active) {
          const dx = s.x - pointer.x;
          const dy = s.y - pointer.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > 1 && dSq < 160 * 160) {
            const dist = Math.sqrt(dSq);
            const push = Math.pow(1 - dist / 160, 1.4) * 320;
            s.vx += (dx / dist) * push * dt;
            s.vy += (dy / dist) * push * dt;
          }
        }

        s.vx = s.vx * damp + Math.sin(elapsed * 0.6 + s.phase) * 4 * dt;
        s.vy = s.vy * damp - 14 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        if (s.y < -12) {
          s.y = height + 12;
          s.x = (((s.x + 137) % width) + width) % width;
        }
        if (s.x < -12) s.x = width + 12;
        if (s.x > width + 12) s.x = -12;
      }

      if (pointer.active) {
        ctx.lineWidth = 0.8;
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const dx = s.x - pointer.x;
          const dy = s.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 175) {
            const op = (1 - dist / 175) * 0.28;
            ctx.strokeStyle = `rgba(142, 135, 255, ${op.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 2.1 + s.phase);
        const a = Math.min(0.85, s.alpha * twinkle);
        ctx.fillStyle = s.violet
          ? `rgba(142, 135, 255, ${a.toFixed(3)})`
          : `rgba(245, 245, 243, ${(a * 0.78).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const parent = canvas.parentElement;
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    let last = performance.now();
    const loop = (now: number) => {
      if (!isVisible) return;
      const dt = Math.min(Math.max((now - last) * 0.001, 0.008), 0.04);
      last = now;
      draw(dt);
      frameId = requestAnimationFrame(loop);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const wasVisible = isVisible;
        isVisible = entry.isIntersecting;
        if (isVisible && !wasVisible && !prefersReducedMotion) {
          last = performance.now();
          frameId = requestAnimationFrame(loop);
        }
      },
      { threshold: 0.02 },
    );

    resize();
    draw(0.016);
    observer.observe(canvas);
    parent?.addEventListener('pointermove', onPointerMove, { passive: true });
    parent?.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      parent?.removeEventListener('pointermove', onPointerMove);
      parent?.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="contact-ambient-canvas"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

export function ContactSection({
  modalOpen,
  onOpenModal,
  onCloseModal,
  onOpenCookiePrefs,
  onOpenOwnerInsights,
}: ContactSectionProps) {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [hoverStepIdx, setHoverStepIdx] = useState<number | null>(null);
  const [form, setForm] = useState<ContactFormInput>({
    name: '',
    email: '',
    topic: TOPICS[0],
    message: '',
  });
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof ContactFormInput, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedNote, setSubmittedNote] = useState<{
    name: string;
    email: string;
    topic: string;
    message: string;
    needsActivation: boolean;
  } | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % COLLAB_STEPS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseModal();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen, onCloseModal]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    }
  };

  const handleDownloadResume = () => {
    const content = generateResumeText();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Bijay_Pal_Resume.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 3000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const result = validateContactForm(form);
    if (!result.valid) {
      setErrors(result.errors);
      setSubmitError(null);
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSubmitting(true);

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      topic: form.topic,
      message: form.message.trim(),
      website: websiteTrap,
    };

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            delivered?: boolean;
            needsActivation?: boolean;
            errors?: Partial<Record<keyof ContactFormInput, string>>;
            error?: string;
          }
        | null;

      if (!res.ok || !data?.ok) {
        if (data?.errors && Object.keys(data.errors).length > 0) {
          setErrors(data.errors);
        }
        setSubmitError(
          data?.error ||
            'Could not deliver your message automatically right now. You can send it directly via your email app below.',
        );
        return;
      }

      setSubmittedNote({
        name: payload.name,
        email: payload.email,
        topic: payload.topic,
        message: payload.message,
        needsActivation: Boolean(data.needsActivation),
      });
      setForm({ name: '', email: '', topic: TOPICS[0], message: '' });
      setWebsiteTrap('');
    } catch {
      setSubmitError(
        'Network error while sending your message. Please try again or use the direct email button below.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const highlightedStep = hoverStepIdx ?? activeStepIdx;

  return (
    <footer
      id="contact"
      data-theme="dark"
      className="relative overflow-hidden border-t border-white/10 bg-[#08080a] text-[#f5f5f3]"
    >
      {/* Living Ambient Aurora Glow + Interactive Starfield Canvas Above Footer Marquee */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-aurora-a absolute right-[6%] top-[6%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle_at_center,rgba(99,91,255,0.28)_0%,rgba(67,56,202,0.1)_48%,transparent_72%)] blur-[72px]" />
        <div className="animate-aurora-b absolute left-[4%] bottom-[22%] h-[360px] w-[460px] rounded-full bg-[radial-gradient(circle_at_center,rgba(142,135,255,0.16)_0%,rgba(198,107,74,0.08)_46%,transparent_74%)] blur-[80px]" />
        <ContactAmbientCanvas />
      </div>

      <div className="relative z-10 mx-auto max-w-[1380px] px-6 pt-24 pb-16 lg:px-10 lg:pt-32">
        {/* Top CTA Split with Kinetic Orbital Ring Accent */}
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-8"
          >
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <img
                  src={ASSETS.portrait}
                  alt="Bijay Pal"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full border border-white/20 object-cover object-top"
                />
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#08080a]"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                </span>
              </div>
              <span className="text-sm text-zinc-300">
                Open to impactful Training, Quality, BI &amp; Automation opportunities
              </span>
            </div>

            <h2 className="mt-7 font-display text-4xl font-bold leading-[1.03] tracking-tight text-white text-balance sm:text-6xl lg:text-7xl">
              Let&apos;s turn capability into measurable lift.
            </h2>
          </motion.div>

          {/* Oversized Magnetic Circular Violet CTA with Counter-Rotating Orbital Rings */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-4 flex lg:justify-end"
          >
            <div className="group/orbit relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
              <div
                aria-hidden="true"
                className="animate-slow-spin pointer-events-none absolute inset-0 rounded-full border border-dashed border-[#8e87ff]/35 transition-transform duration-500 group-hover/orbit:scale-105 group-hover/orbit:border-[#8e87ff]/65"
              >
                <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#8e87ff] shadow-[0_0_12px_rgba(142,135,255,0.95)]" />
              </div>

              <div
                aria-hidden="true"
                className="animate-slow-spin-reverse pointer-events-none absolute inset-3 rounded-full border border-white/10 transition-all duration-500 group-hover/orbit:border-[#635bff]/50"
              >
                <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white/80" />
              </div>

              <MagneticButton
                type="button"
                maxShift={14}
                onClick={onOpenModal}
                aria-label="Start a conversation"
                className="group relative flex h-44 w-44 flex-col items-center justify-center rounded-full bg-[#635bff] text-center text-white shadow-[0_0_50px_-10px_rgba(99,91,255,0.75)] transition-shadow duration-300 hover:bg-[#5249f5] hover:shadow-[0_0_72px_-8px_rgba(99,91,255,0.95)] active:scale-[0.98] sm:h-52 sm:w-52 cursor-pointer"
              >
                <span className="font-display text-lg font-semibold leading-snug">
                  <RollingText text="Start a" />{' '}
                  <br />
                  <RollingText text="conversation" />
                </span>
                <ArrowUpRight
                  className="mt-2 h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </MagneticButton>
            </div>
          </motion.div>
        </div>

        {/* Animated 3-Step Collaboration Flow with Flowing Signal Hairline */}
        <div className="relative mt-16 border-t border-white/10 pt-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden"
          >
            <div className="animate-signal-slide h-full w-1/3 bg-gradient-to-r from-transparent via-[#8e87ff] to-transparent" />
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {COLLAB_STEPS.map((step, idx) => {
              const isActive = highlightedStep === idx;
              return (
                <motion.div
                  key={step.index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: 0.48,
                    delay: idx * 0.1,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  onMouseEnter={() => setHoverStepIdx(idx)}
                  onMouseLeave={() => setHoverStepIdx(null)}
                  className={`relative rounded-xl border p-5 transition-all duration-300 ${
                    isActive
                      ? '-translate-y-1 border-[#635bff]/50 bg-white/[0.045] shadow-[0_14px_34px_-20px_rgba(99,91,255,0.55)]'
                      : 'border-white/5 bg-white/[0.015] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono text-xs tabular-nums transition-colors duration-300 ${
                        isActive ? 'text-[#8e87ff]' : 'text-zinc-500'
                      }`}
                    >
                      {step.index}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                        isActive ? 'scale-125 bg-[#635bff] shadow-[0_0_10px_#635bff]' : 'bg-white/15'
                      }`}
                    />
                  </div>
                  <p className="mt-3 font-display text-base font-semibold text-white">
                    {step.title}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{step.detail}</p>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Direct Action Bar: Email, Copy, LinkedIn, Download Resume */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 flex flex-wrap items-center gap-4 border-t border-white/10 pt-10"
        >
          <a
            href={`mailto:${PROFILE.email}`}
            className="group inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:text-[#08080a] whitespace-nowrap"
          >
            <Mail className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
            <RollingText text={PROFILE.email} />
          </a>

          <button
            type="button"
            onClick={handleCopyEmail}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-transparent px-4 py-2.5 text-sm font-medium text-zinc-300 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/40 hover:text-white whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Email Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Email</span>
              </>
            )}
          </button>

          <a
            href={PROFILE.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-lg border border-white/15 bg-transparent px-4 py-2.5 text-sm font-medium text-zinc-300 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/40 hover:text-white whitespace-nowrap"
          >
            <RollingText text="LinkedIn" />
            <ArrowUpRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </a>

          <MagneticButton
            type="button"
            maxShift={6}
            onClick={handleDownloadResume}
            className="group inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#08080a] hover:bg-[#635bff] hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5" aria-hidden="true" />
            <RollingText text={downloaded ? 'Resume Downloaded' : 'Download Resume'} />
          </MagneticButton>
        </motion.div>

        {/* Quiet Footer Metadata Row */}
        <div className="mt-14 grid grid-cols-2 gap-6 border-t border-white/10 pt-8 text-xs text-zinc-400 sm:grid-cols-4">
          <div>
            <p className="text-zinc-500">Location</p>
            <p className="mt-1 text-zinc-200">{PROFILE.location}</p>
          </div>
          <div>
            <p className="text-zinc-500">Availability</p>
            <p className="mt-1 text-zinc-200">Global · Remote &amp; On-site</p>
          </div>
          <div>
            <p className="text-zinc-500">Microsoft Certified</p>
            <p className="mt-1 text-zinc-200">Fabric Analytics · Power BI</p>
          </div>
          <div>
            <p className="text-zinc-500">Portfolio</p>
            <p className="mt-1 text-zinc-200">&copy; {new Date().getFullYear()} {PROFILE.name}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
              {onOpenCookiePrefs && (
                <button
                  type="button"
                  onClick={onOpenCookiePrefs}
                  className="underline decoration-white/20 underline-offset-4 transition-colors hover:text-zinc-200 cursor-pointer"
                >
                  Cookie Preferences
                </button>
              )}
              {onOpenOwnerInsights && (
                <button
                  type="button"
                  onClick={onOpenOwnerInsights}
                  className="underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#a39dff] cursor-pointer"
                >
                  Owner Insights
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edge-to-Edge Interactive Particle Closing Marquee */}
      <ParticleMarquee />

      {/* Accessible Contact Inquiry Modal with Real /api/contact Email Notification Delivery */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
          onClick={onCloseModal}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#101015] p-5 text-[#f5f5f3] sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="font-mono text-xs text-[#8e87ff]">Direct Inquiry</p>
                <h3
                  id="contact-modal-title"
                  className="mt-1 font-display text-2xl font-semibold text-white"
                >
                  Start a conversation
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Close contact dialog"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-zinc-300 hover:bg-white hover:text-[#08080a] transition-colors shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {submittedNote ? (
              <div className="mt-6 space-y-4 py-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email notification sent</span>
                </div>
                <p className="font-display text-xl font-semibold text-white">
                  Thanks, {submittedNote.name}. Your message has been sent.
                </p>
                <p className="text-sm leading-relaxed text-zinc-300">
                  Your inquiry regarding <strong className="text-white">{submittedNote.topic}</strong>{' '}
                  has been dispatched to <span className="text-white">{PROFILE.email}</span> with
                  reply-to set to <span className="text-zinc-200">{submittedNote.email}</span>.
                </p>
                {submittedNote.needsActivation && (
                  <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-200">
                    First-time activation note: Check <strong className="text-white">{PROFILE.email}</strong>{' '}
                    (including Spam/Promotions) for the one-time FormSubmit activation email and click
                    Activate Form so all future messages arrive automatically.
                  </p>
                )}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSubmittedNote(null)}
                    className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    Send another note
                  </button>
                  <button
                    type="button"
                    onClick={onCloseModal}
                    className="rounded-lg bg-[#635bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249f5] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5">
                {/* Hidden spam honeypot field */}
                <div aria-hidden="true" className="hidden">
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={websiteTrap}
                    onChange={(e) => setWebsiteTrap(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-zinc-300">
                    Your name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Ananya Verma"
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#08080a] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#635bff] focus:outline-none"
                  />
                  {errors.name && (
                    <p role="alert" className="mt-1 text-xs text-rose-400">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-zinc-300">
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="you@company.com"
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#08080a] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#635bff] focus:outline-none"
                  />
                  {errors.email && (
                    <p role="alert" className="mt-1 text-xs text-rose-400">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-topic" className="block text-xs font-medium text-zinc-300">
                    Focus area
                  </label>
                  <select
                    id="contact-topic"
                    value={form.topic}
                    onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#08080a] px-3.5 py-2 text-sm text-white focus:border-[#635bff] focus:outline-none"
                  >
                    {TOPICS.map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={3}
                    value={form.message}
                    onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                    placeholder="Share a quick summary of the role, training program, or analytics project..."
                    className="mt-1 w-full resize-none rounded-lg border border-white/15 bg-[#08080a] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#635bff] focus:outline-none"
                  />
                  {errors.message && (
                    <p role="alert" className="mt-1 text-xs text-rose-400">
                      {errors.message}
                    </p>
                  )}
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-200"
                  >
                    <p>{submitError}</p>
                    <a
                      href={`mailto:${PROFILE.email}?subject=${encodeURIComponent(
                        `Portfolio Inquiry — ${form.topic}`,
                      )}&body=${encodeURIComponent(
                        `From: ${form.name.trim()} (${form.email.trim()})\n\n${form.message.trim()}`,
                      )}`}
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-white underline underline-offset-4 hover:text-[#8e87ff]"
                    >
                      <span>Open pre-filled email to {PROFILE.email}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onCloseModal}
                    disabled={submitting}
                    className="rounded-lg border border-white/15 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 disabled:opacity-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#635bff] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#5249f5] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <span>Send Message</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
