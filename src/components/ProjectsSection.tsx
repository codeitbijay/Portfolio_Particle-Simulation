import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { PROJECT_CASE_STUDIES, type ProjectCaseStudy } from '../data/portfolioData';
import { computeScrollStepState, computeStepScrollOffset } from '../utils/particleMath';

function ProjectCardParticles({ triggerKey }: { triggerKey: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const triggerRef = useRef(triggerKey);
  triggerRef.current = triggerKey;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = canvas.clientWidth || 640;
    let height = canvas.clientHeight || 420;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    interface CardSpark {
      x: number;
      y: number;
      vx: number;
      vy: number;
      bx: number;
      by: number;
      r: number;
      alpha: number;
      phase: number;
    }

    const sparks: CardSpark[] = [];
    const pointer = { x: -999, y: -999, active: false };
    let lastTrigger = triggerRef.current;
    let frameId = 0;
    let isVisible = true;
    let elapsed = 0;

    const init = () => {
      sparks.length = 0;
      const count = 82;
      for (let i = 0; i < count; i++) {
        // Concentrate crisp dust around the upper-right schematic zone so left copy stays ultra-clean
        const rightBias = i < 64;
        const bx = rightBias
          ? width * (0.52 + (((i * 37) % 100) / 100) * 0.44)
          : (((i * 53) % 100) / 100) * width;
        const by = rightBias
          ? height * (0.08 + (((i * 61) % 100) / 100) * 0.5)
          : (((i * 41) % 100) / 100) * height;
        sparks.push({
          x: bx,
          y: by,
          vx: 0,
          vy: 0,
          bx,
          by,
          r: i % 4 === 0 ? 1.55 : 1.05,
          alpha: rightBias ? 0.36 : 0.16,
          phase: i * 0.71,
        });
      }
    };

    const burst = () => {
      const cx = width * 0.76;
      const cy = height * 0.32;
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        const a = Math.atan2(s.by - cy, s.bx - cx) + ((i % 9) - 4) * 0.22;
        const speed = 110 + ((i * 29) % 140);
        s.vx += Math.cos(a) * speed;
        s.vy += Math.sin(a) * speed;
      }
    };

    const resize = () => {
      const nextW = Math.max(120, Math.round(canvas.clientWidth));
      const nextH = Math.max(120, Math.round(canvas.clientHeight));
      if (Math.abs(nextW - width) < 2 && Math.abs(nextH - height) < 2 && sparks.length > 0) return;
      width = nextW;
      height = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      init();
      burst();
    };

    const draw = (dt: number) => {
      // Keep canvas buffer matched 1:1 to CSS width while flex accordion expands
      const curW = Math.round(canvas.clientWidth);
      const curH = Math.round(canvas.clientHeight);
      if (curW > 80 && curH > 80 && (Math.abs(curW - width) > 2 || Math.abs(curH - height) > 2)) {
        resize();
      }

      elapsed += dt;
      if (triggerRef.current !== lastTrigger) {
        lastTrigger = triggerRef.current;
        if (!prefersReducedMotion) burst();
      }

      ctx.clearRect(0, 0, width, height);
      const damp = Math.exp(-5.8 * dt);

      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        const tx = s.bx + Math.cos(elapsed * 0.8 + s.phase) * 8;
        const ty = s.by + Math.sin(elapsed * 0.7 + s.phase * 1.2) * 7;

        let ax = (tx - s.x) * 16;
        let ay = (ty - s.y) * 16;

        if (pointer.active) {
          const dx = s.x - pointer.x;
          const dy = s.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 90 * 90) {
            const dist = Math.sqrt(distSq);
            const push = Math.pow(1 - dist / 90, 1.5) * 900;
            ax += (dx / dist) * push;
            ay += (dy / dist) * push;
          }
        }

        s.vx = (s.vx + ax * dt) * damp;
        s.vy = (s.vy + ay * dt) * damp;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const speedBoost = Math.min(0.32, Math.hypot(s.vx, s.vy) / 280);
        ctx.fillStyle = `rgba(255, 255, 255, ${(s.alpha + speedBoost).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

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
      { threshold: 0.05 },
    );

    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);

    resize();
    observer.observe(canvas);
    const parent = canvas.parentElement;
    parent?.addEventListener('pointermove', onPointerMove);
    parent?.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', resize);

    if (!prefersReducedMotion) {
      frameId = requestAnimationFrame(loop);
    } else {
      draw(0.016);
    }

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      ro.disconnect();
      parent?.removeEventListener('pointermove', onPointerMove);
      parent?.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

function ProjectSchematic({ type }: { type: ProjectCaseStudy['schematic'] }) {
  const stroke = 'rgba(255,255,255,0.86)';
  const muted = 'rgba(255,255,255,0.32)';

  if (type === 'dashboard') {
    return (
      <svg viewBox="0 0 260 180" fill="none" aria-hidden="true" className="h-full w-full">
        <rect x="14" y="14" width="232" height="152" rx="10" stroke={stroke} strokeWidth="1.5" />
        <line x1="14" y1="42" x2="246" y2="42" stroke={muted} strokeWidth="1" />
        <circle cx="30" cy="28" r="3" fill={stroke} />
        <circle cx="42" cy="28" r="3" fill={muted} />
        <rect x="28" y="56" width="88" height="44" rx="5" stroke={muted} strokeWidth="1.2" />
        <path d="M38 88 L56 76 L74 82 L94 64 L106 70" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <rect x="128" y="56" width="104" height="94" rx="5" stroke={muted} strokeWidth="1.2" />
        <rect x="144" y="106" width="14" height="32" rx="2" fill={muted} />
        <rect x="166" y="88" width="14" height="50" rx="2" fill={stroke} />
        <rect x="188" y="98" width="14" height="40" rx="2" fill={muted} />
        <rect x="210" y="72" width="14" height="66" rx="2" fill="#ffffff" />
        <rect x="28" y="110" width="88" height="40" rx="5" stroke={muted} strokeWidth="1.2" />
        <line x1="40" y1="126" x2="96" y2="126" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <line x1="40" y1="138" x2="78" y2="138" stroke={muted} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'automation') {
    return (
      <svg viewBox="0 0 260 180" fill="none" aria-hidden="true" className="h-full w-full">
        <rect x="20" y="68" width="54" height="44" rx="8" stroke={stroke} strokeWidth="1.5" />
        <rect x="104" y="28" width="56" height="42" rx="8" stroke={stroke} strokeWidth="1.5" />
        <rect x="104" y="110" width="56" height="42" rx="8" stroke={muted} strokeWidth="1.5" />
        <rect x="190" y="68" width="54" height="44" rx="8" fill="rgba(255,255,255,0.16)" stroke="#ffffff" strokeWidth="1.8" />
        <path d="M74 90 C90 90, 90 49, 104 49" stroke={stroke} strokeWidth="1.5" />
        <path d="M74 90 C90 90, 90 131, 104 131" stroke={muted} strokeWidth="1.5" strokeDasharray="4 4" />
        <path d="M160 49 C176 49, 176 90, 190 90" stroke={stroke} strokeWidth="1.5" />
        <path d="M160 131 C176 131, 176 90, 190 90" stroke={muted} strokeWidth="1.5" />
        <text x="217" y="94" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle" fontFamily="monospace">
          -30%
        </text>
      </svg>
    );
  }

  if (type === 'intranet') {
    return (
      <svg viewBox="0 0 260 180" fill="none" aria-hidden="true" className="h-full w-full">
        <rect x="18" y="18" width="224" height="144" rx="10" stroke={stroke} strokeWidth="1.5" />
        <rect x="30" y="34" width="44" height="112" rx="5" stroke={muted} strokeWidth="1.2" />
        <line x1="40" y1="52" x2="64" y2="52" stroke={stroke} strokeWidth="2" />
        <line x1="40" y1="68" x2="60" y2="68" stroke={muted} strokeWidth="2" />
        <line x1="40" y1="84" x2="62" y2="84" stroke={muted} strokeWidth="2" />
        <rect x="86" y="34" width="144" height="42" rx="5" fill="rgba(255,255,255,0.12)" stroke={stroke} strokeWidth="1.2" />
        <rect x="86" y="88" width="66" height="58" rx="5" stroke={muted} strokeWidth="1.2" />
        <rect x="164" y="88" width="66" height="58" rx="5" stroke={muted} strokeWidth="1.2" />
      </svg>
    );
  }

  if (type === 'training') {
    return (
      <svg viewBox="0 0 260 180" fill="none" aria-hidden="true" className="h-full w-full">
        <circle cx="130" cy="90" r="64" stroke={muted} strokeWidth="1.2" strokeDasharray="4 4" />
        <circle cx="130" cy="90" r="38" stroke={stroke} strokeWidth="1.5" />
        <circle cx="130" cy="90" r="12" fill="#ffffff" />
        <circle cx="130" cy="26" r="6" fill={stroke} />
        <circle cx="194" cy="90" r="6" fill={stroke} />
        <circle cx="130" cy="154" r="6" fill={stroke} />
        <circle cx="66" cy="90" r="6" fill={stroke} />
        <line x1="130" y1="32" x2="130" y2="78" stroke={muted} strokeWidth="1.2" />
        <line x1="142" y1="90" x2="188" y2="90" stroke={muted} strokeWidth="1.2" />
      </svg>
    );
  }

  if (type === 'pipeline') {
    return (
      <svg viewBox="0 0 260 180" fill="none" aria-hidden="true" className="h-full w-full">
        <path d="M24 38 L236 38 L192 78 L68 78 Z" stroke={muted} strokeWidth="1.3" />
        <path d="M68 88 L192 88 L164 124 L96 124 Z" stroke={stroke} strokeWidth="1.4" />
        <rect x="100" y="134" width="60" height="26" rx="5" fill="rgba(255,255,255,0.16)" stroke="#ffffff" strokeWidth="1.5" />
        <text x="130" y="151" fill="#ffffff" fontSize="10" fontWeight="600" textAnchor="middle" fontFamily="monospace">
          0 ESC
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 260 180" fill="none" aria-hidden="true" className="h-full w-full">
      <ellipse cx="130" cy="90" rx="94" ry="44" stroke={muted} strokeWidth="1.2" transform="rotate(-14 130 90)" />
      <ellipse cx="130" cy="90" rx="64" ry="26" stroke={stroke} strokeWidth="1.3" transform="rotate(18 130 90)" />
      <circle cx="130" cy="90" r="8" fill="#ffffff" />
      <circle cx="62" cy="64" r="4" fill="#ffffff" />
      <circle cx="192" cy="116" r="3.5" fill={stroke} />
      <circle cx="176" cy="54" r="3" fill={stroke} />
      <circle cx="96" cy="128" r="3" fill={stroke} />
    </svg>
  );
}

export function ProjectsSection() {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [stepProgress, setStepProgress] = useState<number>(0);
  const [modalProject, setModalProject] = useState<ProjectCaseStudy | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const mobileCardRefs = useRef<Array<HTMLDivElement | null>>([]);

  const activeProject = PROJECT_CASE_STUDIES[activeIdx] ?? PROJECT_CASE_STUDIES[0];

  // Desktop: pinned scroll-driven auto-opening across horizontal cards 01 -> 06
  useEffect(() => {
    const syncScroll = () => {
      const sec = sectionRef.current;
      if (!sec || window.innerWidth < 1024) return;
      const rect = sec.getBoundingClientRect();
      const scrollable = sec.offsetHeight - window.innerHeight;
      if (scrollable <= 80) return;
      const progress = Math.max(0, Math.min(1, -rect.top / scrollable));
      const step = computeScrollStepState(progress, PROJECT_CASE_STUDIES.length);
      setActiveIdx(step.index);
      setStepProgress(step.stepProgress);
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll);
    return () => {
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  // Mobile/Tablet: automatically expand whichever project card scrolls into the center focus band
  useEffect(() => {
    if (window.innerWidth >= 1024) return;
    const cards = mobileCardRefs.current.filter((el): el is HTMLDivElement => el !== null);
    if (cards.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idxAttr = entry.target.getAttribute('data-card-idx');
            if (idxAttr !== null) {
              setActiveIdx(Number(idxAttr));
            }
          }
        });
      },
      { rootMargin: '-30% 0px -45% 0px', threshold: 0.1 },
    );

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!modalProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalProject(null);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [modalProject]);

  // Optional click smoothly scrolls desktop pinned track to that card so scroll & clicks stay synced
  const jumpToProject = useCallback((idx: number) => {
    setActiveIdx(idx);
    const sec = sectionRef.current;
    if (!sec || window.innerWidth < 1024) return;
    const scrollable = sec.offsetHeight - window.innerHeight;
    if (scrollable > 80) {
      const sectionTop = sec.getBoundingClientRect().top + window.scrollY;
      const targetY = computeStepScrollOffset(
        sectionTop,
        scrollable,
        idx,
        PROJECT_CASE_STUDIES.length,
      );
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, []);

  return (
    <section
      id="projects"
      ref={sectionRef}
      data-theme="dark"
      data-active-project={activeProject.id}
      className="relative border-t border-white/10 bg-[#08080a] text-[#f5f5f3] lg:h-[380vh]"
    >
      <div className="lg:sticky lg:top-0 lg:flex lg:min-h-screen lg:flex-col lg:justify-center">
        <div className="mx-auto w-full max-w-[1380px] px-6 py-20 lg:px-10 lg:py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/10 pb-4 text-sm text-zinc-400">
            <span className="font-mono text-xs text-zinc-500">04. Selected Initiatives</span>
            <span>Business intelligence, automation, portals &amp; enterprise programs</span>
          </div>

          <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-display text-4xl font-semibold tracking-tight text-white text-balance sm:text-5xl">
              Systems &amp; programs I&apos;ve built
            </h2>
            <p className="max-w-md text-sm text-zinc-400">
              Scroll to auto-expand each initiative panel, or inspect any full case study.
            </p>
          </div>

          {/* Desktop Expanding Horizontal Accordion — Auto-Opens 01 -> 06 on Scroll (ref 01:33–01:40) */}
          <div className="mt-10 hidden lg:flex h-[460px] w-full gap-3">
            {PROJECT_CASE_STUDIES.map((project, idx) => {
              const isActive = idx === activeIdx;
              return (
                <div
                  key={project.id}
                  className={`relative overflow-hidden rounded-2xl border transition-all duration-500 ease-out ${
                    isActive
                      ? 'flex-[5.2] border-[#7c74ff]/60 bg-[#564cf5] text-white'
                      : 'flex-[0.85] border-white/10 bg-[#111116] text-zinc-300 hover:border-white/25 hover:bg-[#17171f]'
                  }`}
                >
                  {isActive ? (
                    <div className="relative flex h-full flex-col justify-between p-8">
                      {/* Reactive luminous particle field bursting on scroll card transition */}
                      <ProjectCardParticles triggerKey={project.id} />

                      {/* Subtle top scroll-progress hairline */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-white/15"
                      >
                        <div
                          className="h-full bg-white/85 transition-[width] duration-150"
                          style={{ width: `${Math.max(12, Math.round(stepProgress * 100))}%` }}
                        />
                      </div>

                      <div className="relative z-10 flex items-start justify-between gap-6">
                        <div className="max-w-lg">
                          <p className="font-mono text-xs text-white/80">
                            {project.index} · {project.category} · {project.organization}
                          </p>
                          <h3 className="mt-3 font-display text-2xl font-semibold leading-tight text-white text-balance xl:text-[1.75rem]">
                            {project.title}
                          </h3>
                          <p className="mt-3 text-base text-white/90">{project.tagline}</p>
                        </div>
                        <div className="w-56 shrink-0 opacity-95">
                          <ProjectSchematic type={project.schematic} />
                        </div>
                      </div>

                      <div className="relative z-10 grid grid-cols-2 gap-6 border-t border-white/20 pt-5 text-sm">
                        <div>
                          <p className="font-mono text-xs text-white/70">Challenge</p>
                          <p className="mt-1.5 leading-relaxed text-white/90">{project.problem}</p>
                        </div>
                        <div>
                          <p className="font-mono text-xs text-white/70">Verified Outcome</p>
                          <p className="mt-1.5 leading-relaxed text-white">{project.impact}</p>
                        </div>
                      </div>

                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-4">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
                          {project.tools.map((tool, i) => (
                            <span key={tool} className="inline-flex items-center gap-2">
                              <span>{tool}</span>
                              {i < project.tools.length - 1 && (
                                <span aria-hidden="true" className="text-white/40">
                                  ·
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setModalProject(project)}
                          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#08080a] transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Inspect Case Study</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => jumpToProject(idx)}
                      aria-label={`Expand project ${project.title}`}
                      className="flex h-full w-full flex-col items-center justify-between py-6 px-2 text-left cursor-pointer"
                    >
                      <span className="font-mono text-xs text-zinc-500 tabular-nums">
                        {project.index}
                      </span>
                      <span
                        title={project.title}
                        className="font-display text-[15px] font-semibold tracking-tight text-zinc-200 whitespace-nowrap max-h-[345px] overflow-hidden text-ellipsis"
                        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                      >
                        {project.title}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        {idx < activeIdx ? 'Viewed' : 'Next'}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tablet & Mobile Vertical Auto-Expanding Cards */}
          <div className="mt-10 flex flex-col gap-3 lg:hidden">
            {PROJECT_CASE_STUDIES.map((project, idx) => {
              const isActive = idx === activeIdx;
              return (
                <div
                  key={project.id}
                  data-card-idx={idx}
                  ref={(el) => {
                    mobileCardRefs.current[idx] = el;
                  }}
                  className={`rounded-2xl border transition-colors ${
                    isActive
                      ? 'border-[#7c74ff]/60 bg-[#564cf5] text-white'
                      : 'border-white/10 bg-[#111116] text-zinc-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-expanded={isActive}
                    className="flex w-full items-center justify-between gap-4 p-5 text-left cursor-pointer"
                  >
                    <div>
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isActive ? 'text-white/80' : 'text-zinc-500'
                        }`}
                      >
                        {project.index} · {project.category}
                      </span>
                      <h3 className="mt-1 font-display text-xl font-semibold">{project.title}</h3>
                    </div>
                    <span className="font-mono text-xs whitespace-nowrap shrink-0">
                      {isActive ? 'Active' : 'Expand'}
                    </span>
                  </button>

                  {isActive && (
                    <div className="border-t border-white/20 px-5 pb-6 pt-4 space-y-4">
                      <p className="text-sm text-white/95">{project.tagline}</p>
                      <div className="space-y-3 text-sm text-white/90">
                        <p>
                          <strong className="text-white">Challenge:</strong> {project.problem}
                        </p>
                        <p>
                          <strong className="text-white">Outcome:</strong> {project.impact}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalProject(project)}
                        className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#08080a] whitespace-nowrap cursor-pointer"
                      >
                        <span>Inspect Case Study</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full Case Study Detail Modal */}
      {modalProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="case-study-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
          onClick={() => setModalProject(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#101015] p-6 text-[#f5f5f3] sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <p className="font-mono text-xs text-[#8e87ff]">
                  {modalProject.index} · {modalProject.category} · {modalProject.period}
                </p>
                <h3
                  id="case-study-modal-title"
                  className="mt-2 font-display text-2xl font-semibold text-white sm:text-3xl"
                >
                  {modalProject.title}
                </h3>
                <p className="mt-1 text-sm text-zinc-400">{modalProject.organization}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalProject(null)}
                aria-label="Close case study modal"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-zinc-300 hover:bg-white hover:text-[#08080a] transition-colors shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-6 rounded-xl border border-white/10 bg-[#181633] p-5">
              <div className="mx-auto max-w-[260px]">
                <ProjectSchematic type={modalProject.schematic} />
              </div>
            </div>

            <div className="mt-6 space-y-5 text-sm leading-relaxed">
              <div>
                <h4 className="font-mono text-xs text-zinc-400">Problem Context</h4>
                <p className="mt-1.5 text-zinc-200">{modalProject.problem}</p>
              </div>
              <div>
                <h4 className="font-mono text-xs text-zinc-400">Solution &amp; Architecture</h4>
                <p className="mt-1.5 text-zinc-200">{modalProject.solution}</p>
              </div>
              <div>
                <h4 className="font-mono text-xs text-[#8e87ff]">Verified Impact</h4>
                <p className="mt-1.5 font-medium text-white">{modalProject.impact}</p>
              </div>
              <div className="border-t border-white/10 pt-4 text-xs text-zinc-400">
                <span className="font-semibold text-zinc-200">Tools &amp; methods: </span>
                {modalProject.tools.join(' · ')}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
