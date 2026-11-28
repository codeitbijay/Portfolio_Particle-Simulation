import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, GraduationCap } from 'lucide-react';
import {
  CERTIFICATIONS,
  EDUCATION,
  SKILL_CATEGORIES,
  SKILLS_MATRIX,
  type SkillCategory,
} from '../data/portfolioData';
import { filterSkillsByCategory } from '../utils/particleMath';

function SkillsAmbientCanvas({ pulseKey }: { pulseKey: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseKeyRef = useRef(pulseKey);
  pulseKeyRef.current = pulseKey;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = canvas.clientWidth || 1280;
    let height = canvas.clientHeight || 820;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    interface NodeDot {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      accent: boolean;
      phase: number;
    }

    const dots: NodeDot[] = [];
    const pointer = { x: -999, y: -999, active: false };
    let lastPulse = pulseKeyRef.current;
    let frameId = 0;
    let isVisible = false;
    let elapsed = 0;

    const seedDots = () => {
      dots.length = 0;
      const count = width < 768 ? 30 : 58;
      for (let i = 0; i < count; i++) {
        const s1 = Math.abs(Math.sin(i * 19.31 + 1.7) * 43758.5453) % 1;
        const s2 = Math.abs(Math.sin(i * 47.17 + 3.1) * 28461.719) % 1;
        dots.push({
          x: s1 * width,
          y: s2 * height,
          vx: (s1 - 0.5) * 16,
          vy: (s2 - 0.5) * 14,
          r: i % 4 === 0 ? 2.1 : 1.35,
          accent: i % 3 === 0,
          phase: i * 0.85,
        });
      }
    };

    const triggerPulse = () => {
      const cx = width * 0.52;
      const cy = height * 0.24;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const angle = Math.atan2(d.y - cy, d.x - cx);
        const boost = 55 + ((i * 23) % 75);
        d.vx += Math.cos(angle) * boost;
        d.vy += Math.sin(angle) * boost;
      }
    };

    const resize = () => {
      width = Math.max(200, canvas.clientWidth || 1280);
      height = Math.max(300, canvas.clientHeight || 820);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedDots();
    };

    const draw = (dt: number) => {
      elapsed += dt;
      if (pulseKeyRef.current !== lastPulse) {
        lastPulse = pulseKeyRef.current;
        if (!prefersReducedMotion) triggerPulse();
      }

      ctx.clearRect(0, 0, width, height);
      const damp = Math.exp(-1.9 * dt);
      const linkDist = width < 768 ? 110 : 148;
      const linkDistSq = linkDist * linkDist;

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const driftX = Math.cos(elapsed * 0.45 + d.phase) * 9;
        const driftY = Math.sin(elapsed * 0.38 + d.phase * 1.2) * 8;

        if (pointer.active) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 155 * 155) {
            const dist = Math.sqrt(distSq);
            const push = Math.pow(1 - dist / 155, 1.5) * 460;
            d.vx += (dx / dist) * push * dt;
            d.vy += (dy / dist) * push * dt;
          }
        }

        d.vx = d.vx * damp + driftX * dt;
        d.vy = d.vy * damp + driftY * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        if (d.x < -12) d.x = width + 12;
        if (d.x > width + 12) d.x = -12;
        if (d.y < -12) d.y = height + 12;
        if (d.y > height + 12) d.y = -12;
      }

      ctx.lineWidth = 0.85;
      for (let i = 0; i < dots.length; i++) {
        const a = dots[i];
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < linkDistSq) {
            const alpha = (1 - Math.sqrt(dSq) / linkDist) * 0.14;
            ctx.strokeStyle =
              a.accent || b.accent
                ? `rgba(99, 91, 255, ${alpha.toFixed(3)})`
                : `rgba(24, 24, 27, ${(alpha * 0.65).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        ctx.fillStyle = d.accent ? 'rgba(99, 91, 255, 0.34)' : 'rgba(24, 24, 27, 0.18)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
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
      data-testid="skills-ambient-canvas"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
    />
  );
}

export function SkillsAndCredentialsSection() {
  const [selectedCategory, setSelectedCategory] = useState<SkillCategory>('All');
  const [hoveredCert, setHoveredCert] = useState<string | null>(null);
  const visibleSkills = filterSkillsByCategory(SKILLS_MATRIX, selectedCategory);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(0)}px`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(0)}px`);
  };

  return (
    <section
      id="skills"
      data-theme="light"
      className="relative overflow-hidden border-t border-zinc-200 bg-[#f5f5f3] text-[#08080a]"
    >
      {/* Interactive Reactive Particle Constellation Background */}
      <SkillsAmbientCanvas pulseKey={selectedCategory} />

      <div className="relative z-10 mx-auto max-w-[1380px] px-6 py-20 lg:px-10 lg:py-28">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-300/80 pb-5 text-sm text-zinc-600">
          <span className="font-mono text-xs text-zinc-500">06. Skills &amp; Credentials</span>
          <span>Applied capabilities backed by verified certifications</span>
        </div>

        {/* Interactive Capability Filter Header */}
        <div className="mt-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="font-display text-4xl font-semibold tracking-tight text-[#08080a] text-balance sm:text-5xl">
              Tools &amp; capabilities in practice
            </h2>
            <p className="mt-3 max-w-xl text-base text-zinc-600">
              Every capability below is anchored to real operational outputs — dashboards,
              automated flows, training cohorts, and compliance audits.
            </p>
          </motion.div>

          {/* Functional Segmented Filter Controls with Spring-Gliding Active Pill */}
          <div
            role="tablist"
            aria-label="Filter capabilities by domain"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-300/70 bg-[#e7e7e2]/90 p-1.5 backdrop-blur-sm"
          >
            {SKILL_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`relative rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-zinc-700 hover:text-[#08080a]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="skill-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#08080a]"
                    />
                  )}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Kinetic Architectural Capability Matrix */}
        <motion.div
          layout
          data-testid="skills-grid"
          className="mt-12 grid grid-cols-1 gap-x-7 gap-y-6 border-t border-zinc-300/80 pt-10 sm:grid-cols-2 lg:grid-cols-3"
        >
          <AnimatePresence mode="popLayout">
            {visibleSkills.map((skill, idx) => (
              <motion.div
                layout
                key={skill.id}
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96, y: -8 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.42,
                  delay: Math.min(idx * 0.04, 0.28),
                  ease: [0.22, 1, 0.36, 1],
                }}
                onPointerMove={handleCardPointerMove}
                className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-transparent border-b-zinc-300/80 px-4 py-5 transition-all duration-300 hover:-translate-y-1 hover:border-zinc-300/80 hover:bg-white/80 hover:shadow-[0_14px_34px_-20px_rgba(99,91,255,0.35)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[radial-gradient(240px_circle_at_var(--mx,50%)_var(--my,50%),rgba(99,91,255,0.11),transparent_72%)]"
                />

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-gradient-to-r from-[#635bff] via-[#8e87ff] to-[#635bff] transition-transform duration-300 ease-out group-hover:scale-x-100"
                />

                <div className="relative z-10">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-xl font-semibold text-[#08080a] transition-transform duration-300 group-hover:translate-x-0.5">
                      {skill.name}
                    </h3>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#635bff] whitespace-nowrap shrink-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#635bff]/70 transition-transform duration-300 group-hover:scale-125 group-hover:bg-[#635bff]" />
                      {skill.levelLabel}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                    {skill.description}
                  </p>
                </div>

                <div className="relative z-10 mt-5 flex items-center gap-2 text-xs text-zinc-500">
                  <span>{skill.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-zinc-800 transition-colors group-hover:text-[#635bff]">
                    {skill.appliedIn}
                  </span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        {/* Verified Certifications & Animated Education Timeline Split */}
        <div className="mt-20 grid grid-cols-1 gap-14 lg:grid-cols-12">
          {/* Microsoft Certifications with Kinetic Row Highlight */}
          <div className="lg:col-span-7">
            <div className="flex items-baseline justify-between border-b border-zinc-300 pb-4">
              <h3 className="font-display text-2xl font-semibold text-[#08080a]">
                Certifications
              </h3>
              <span className="font-mono text-xs text-zinc-500 tabular-nums">
                {CERTIFICATIONS.length} Verified
              </span>
            </div>

            <div className="mt-6 divide-y divide-zinc-300/70">
              {CERTIFICATIONS.map((cert, idx) => {
                const isFocused = hoveredCert === cert.id;
                return (
                  <motion.div
                    key={cert.id}
                    initial={{ opacity: 0, x: -18 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.07,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    onMouseEnter={() => setHoveredCert(cert.id)}
                    onMouseLeave={() => setHoveredCert(null)}
                    className={`group relative flex flex-col gap-1.5 rounded-lg px-3 py-4 transition-all duration-300 sm:flex-row sm:items-center sm:justify-between ${
                      isFocused ? 'bg-white/85 shadow-[0_8px_24px_-16px_rgba(99,91,255,0.4)]' : 'hover:bg-white/60'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[#635bff] transition-transform duration-300 ease-out origin-center ${
                        isFocused ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-100'
                      }`}
                    />

                    <div className="flex items-center gap-4 pl-2">
                      <span className="font-mono text-xs text-zinc-400 tabular-nums transition-colors group-hover:text-[#635bff]">
                        0{idx + 1}
                      </span>
                      <span className="text-sm font-semibold text-[#08080a] transition-transform duration-300 group-hover:translate-x-1 sm:text-base">
                        {cert.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pl-9 sm:pl-0 sm:justify-end whitespace-nowrap shrink-0">
                      <span className="text-xs text-zinc-500 transition-colors group-hover:text-zinc-800">
                        {cert.issuer} · {cert.track}
                      </span>
                      <CheckCircle2
                        aria-hidden="true"
                        className="h-4 w-4 text-[#635bff] opacity-40 transition-all duration-300 group-hover:scale-110 group-hover:opacity-100"
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Education with Animated Scroll-Drawing Vertical Timeline Spine */}
          <div className="lg:col-span-5">
            <div className="flex items-baseline justify-between border-b border-zinc-300 pb-4">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-2xl font-semibold text-[#08080a]">Education</h3>
                <GraduationCap className="h-5 w-5 text-[#635bff]" aria-hidden="true" />
              </div>
              <span className="font-mono text-xs text-zinc-500">Academic Foundation</span>
            </div>

            <div className="relative mt-7 pl-7">
              <div
                aria-hidden="true"
                className="absolute left-[7px] top-2 bottom-4 w-[1.5px] bg-zinc-300/80"
              />
              <motion.div
                aria-hidden="true"
                initial={{ scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-[7px] top-2 bottom-4 w-[1.5px] origin-top bg-gradient-to-b from-[#635bff] via-[#8e87ff] to-[#635bff]/30"
              />

              <div className="space-y-8">
                {EDUCATION.map((edu, idx) => (
                  <motion.div
                    key={edu.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.5,
                      delay: idx * 0.14,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="group relative rounded-xl border border-transparent p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-zinc-300/80 hover:bg-white/80 hover:shadow-[0_12px_28px_-18px_rgba(99,91,255,0.3)]"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-[26px] top-5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[#635bff] bg-[#f5f5f3] transition-transform duration-300 group-hover:scale-125 group-hover:bg-[#635bff]"
                    />

                    <p className="font-mono text-xs font-semibold text-[#635bff] tabular-nums">
                      {edu.period}
                    </p>
                    <h4 className="mt-1.5 font-display text-lg font-semibold text-[#08080a] transition-colors group-hover:text-[#08080a]">
                      {edu.degree}
                    </h4>
                    <p className="mt-1 text-sm font-medium text-zinc-700">{edu.institution}</p>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600">{edu.focus}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
