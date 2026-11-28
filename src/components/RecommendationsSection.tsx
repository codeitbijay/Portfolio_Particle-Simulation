import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BadgeCheck, Quote } from 'lucide-react';
import { PROFILE, RECOMMENDATIONS } from '../data/portfolioData';

interface AmbientDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  violet: boolean;
}

export function RecommendationsSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [spot, setSpot] = useState<{ idx: number; x: number; y: number } | null>(null);

  // Auto-cycle subtle highlight across verified recommendations when not hovered
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || hoveredIdx !== null) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % RECOMMENDATIONS.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [hoveredIdx]);

  // Subtle ambient constellation canvas behind recommendation cards
  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let visible = false;
    let width = 0;
    let height = 0;
    const dots: AmbientDot[] = [];
    const pointer = { x: -999, y: -999, active: false };

    const initDots = () => {
      const rect = section.getBoundingClientRect();
      width = Math.max(rect.width, 320);
      height = Math.max(rect.height, 420);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dots.length = 0;
      const count = width < 768 ? 22 : 42;
      for (let i = 0; i < count; i++) {
        const s1 = Math.abs(Math.sin(i * 19.37 + 1.1) * 43758.5453) % 1;
        const s2 = Math.abs(Math.sin(i * 47.13 + 3.7) * 29173.812) % 1;
        const s3 = Math.abs(Math.sin(i * 83.21 + 5.9) * 17231.421) % 1;
        dots.push({
          x: s1 * width,
          y: s2 * height,
          vx: (s3 - 0.5) * 0.28,
          vy: ((s1 + s2) % 1 - 0.5) * 0.22,
          r: 1.1 + s3 * 1.4,
          alpha: 0.14 + s2 * 0.24,
          violet: s3 > 0.52,
        });
      }
    };

    initDots();

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        if (!prefersReduced) {
          d.x += d.vx;
          d.y += d.vy;
          if (d.x < -10) d.x = width + 10;
          if (d.x > width + 10) d.x = -10;
          if (d.y < -10) d.y = height + 10;
          if (d.y > height + 10) d.y = -10;

          if (pointer.active) {
            const dx = d.x - pointer.x;
            const dy = d.y - pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 1 && distSq < 130 * 130) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / 130) * 0.9;
              d.x += (dx / dist) * force;
              d.y += (dy / dist) * force;
            }
          }
        }

        // Draw delicate links between nearby particles
        for (let j = i + 1; j < dots.length; j++) {
          const o = dots[j];
          const dx = d.x - o.x;
          const dy = d.y - o.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 125 * 125) {
            const alpha = (1 - Math.sqrt(distSq) / 125) * 0.08;
            ctx.strokeStyle = `rgba(99, 91, 255, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(o.x, o.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = d.violet
          ? `rgba(124, 116, 255, ${d.alpha.toFixed(3)})`
          : `rgba(24, 24, 27, ${(d.alpha * 0.42).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (visible && !prefersReduced) {
        raf = requestAnimationFrame(draw);
      }
    };

    const onMove = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const nowVis = entries[0]?.isIntersecting ?? false;
        if (nowVis && !visible) {
          visible = true;
          draw();
        } else if (!nowVis) {
          visible = false;
          cancelAnimationFrame(raf);
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(section);
    section.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('resize', initDots);

    return () => {
      visible = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', initDots);
    };
  }, []);

  const currentFocus = hoveredIdx !== null ? hoveredIdx : activeIdx;

  return (
    <section
      id="recommendations"
      ref={sectionRef}
      data-theme="light"
      className="relative overflow-hidden bg-[#f5f5f3] py-24 text-[#0e0e11] sm:py-28 lg:py-32"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-80"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-6 lg:px-10">
        {/* Section Header */}
        <div className="flex flex-col gap-6 border-b border-zinc-200/90 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-500">
              07. Recommendations
            </p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold tracking-tight text-[#0e0e11] sm:text-4xl lg:text-5xl">
              Words from mentors &amp; collaborators.
            </h2>
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end">
            <p className="max-w-md text-sm leading-relaxed text-zinc-600 lg:text-right">
              Verified LinkedIn recommendations from leaders, peers, and mentors across engineering,
              robotics, and space initiatives.
            </p>
            <a
              href={PROFILE.linkedinRecommendations}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 rounded-lg border border-zinc-300/90 bg-white px-4 py-2 text-xs font-semibold text-[#0e0e11] transition-all duration-300 hover:border-[#635bff] hover:text-[#635bff]"
            >
              <span>Verify on LinkedIn</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>

        {/* Recommendation Cards Grid */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {RECOMMENDATIONS.map((rec, idx) => {
            const isFocused = currentFocus === idx;
            const isSpot = spot?.idx === idx;
            return (
              <article
                key={rec.id}
                data-testid={`recommendation-card-${rec.id}`}
                onMouseEnter={() => {
                  setHoveredIdx(idx);
                  setActiveIdx(idx);
                }}
                onMouseLeave={() => {
                  setHoveredIdx(null);
                  setSpot(null);
                }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setSpot({
                    idx,
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top,
                  });
                }}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-white/95 p-7 backdrop-blur-sm transition-all duration-500 ${
                  isFocused
                    ? 'border-[#635bff]/50 shadow-[0_22px_50px_-24px_rgba(99,91,255,0.28)] -translate-y-1'
                    : 'border-zinc-200/90 shadow-sm hover:border-zinc-300'
                }`}
              >
                {/* Cursor-tracking violet sheen */}
                {isSpot && spot && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                    style={{
                      background: `radial-gradient(280px circle at ${spot.x}px ${spot.y}px, rgba(99,91,255,0.09), transparent 72%)`,
                    }}
                  />
                )}

                {/* Animated top accent rail */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#635bff] via-[#8e87ff] to-transparent transition-opacity duration-500 ${
                    isFocused ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs text-zinc-400">{rec.index}</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#635bff]">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {rec.highlightTag}
                    </span>
                  </div>

                  <Quote
                    className={`mt-5 h-6 w-6 transition-colors duration-300 ${
                      isFocused ? 'text-[#635bff]' : 'text-zinc-300'
                    }`}
                    aria-hidden="true"
                  />

                  <blockquote className="mt-4 text-[15px] leading-relaxed text-zinc-700">
                    “{rec.quote}”
                  </blockquote>
                </div>

                <div className="relative z-10 mt-8 border-t border-zinc-100 pt-5">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-semibold transition-colors duration-300 ${
                        isFocused
                          ? 'bg-[#635bff] text-white'
                          : 'bg-zinc-900 text-zinc-100'
                      }`}
                    >
                      {rec.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-[#0e0e11]">
                        {rec.author}
                      </p>
                      <p className="truncate text-xs text-zinc-500">{rec.role}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                    <span>{rec.relationship}</span>
                    <span className="font-mono">{rec.date}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Interactive Focus Stepper Bar */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {RECOMMENDATIONS.map((rec, idx) => (
              <button
                key={rec.id}
                type="button"
                aria-label={`Focus recommendation from ${rec.author}`}
                onClick={() => setActiveIdx(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  currentFocus === idx
                    ? 'w-10 bg-[#635bff]'
                    : 'w-3 bg-zinc-300 hover:bg-zinc-400'
                }`}
              />
            ))}
          </div>

          <a
            href={PROFILE.linkedinRecommendations}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-zinc-500 transition-colors hover:text-[#635bff]"
          >
            Source: LinkedIn Recommendations ({RECOMMENDATIONS.length} received)
          </a>
        </div>
      </div>
    </section>
  );
}
