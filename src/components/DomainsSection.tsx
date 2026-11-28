import { useCallback, useEffect, useRef, useState } from 'react';
import { METHODOLOGY_PHASES, PROFESSIONAL_DOMAINS } from '../data/portfolioData';
import { computeScrollStepState, computeStepScrollOffset } from '../utils/particleMath';
import { DomainNetwork } from './DomainNetwork';
import { MethodologyVisual } from './MethodologyVisual';

export function DomainsSection() {
  const [activeDomainIdx, setActiveDomainIdx] = useState<number>(0);
  const [domainStepProgress, setDomainStepProgress] = useState<number>(0);

  const [activePhaseIdx, setActivePhaseIdx] = useState<number>(0);
  const [phaseStepProgress, setPhaseStepProgress] = useState<number>(0);

  const domainsSectionRef = useRef<HTMLElement | null>(null);
  const methodologySectionRef = useRef<HTMLElement | null>(null);

  const activeDomain = PROFESSIONAL_DOMAINS[activeDomainIdx] ?? PROFESSIONAL_DOMAINS[0];
  const activePhase = METHODOLOGY_PHASES[activePhaseIdx] ?? METHODOLOGY_PHASES[0];

  // Auto-advance both Domains (01 -> 06) and Methodology (01 -> 06) continuously as the user scrolls
  useEffect(() => {
    const syncScroll = () => {
      const domSec = domainsSectionRef.current;
      if (domSec) {
        const rect = domSec.getBoundingClientRect();
        const scrollable = domSec.offsetHeight - window.innerHeight;
        if (scrollable > 80) {
          const progress = Math.max(0, Math.min(1, -rect.top / scrollable));
          const step = computeScrollStepState(progress, PROFESSIONAL_DOMAINS.length);
          setActiveDomainIdx(step.index);
          setDomainStepProgress(step.stepProgress);
        }
      }

      const methSec = methodologySectionRef.current;
      if (methSec) {
        const rect = methSec.getBoundingClientRect();
        const scrollable = methSec.offsetHeight - window.innerHeight;
        if (scrollable > 80) {
          const progress = Math.max(0, Math.min(1, -rect.top / scrollable));
          const step = computeScrollStepState(progress, METHODOLOGY_PHASES.length);
          setActivePhaseIdx(step.index);
          setPhaseStepProgress(step.stepProgress);
        }
      }
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll);
    return () => {
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  // Optional click still smoothly scrolls to that exact step so manual jumps stay synced with scroll
  const jumpToDomain = useCallback((idx: number) => {
    setActiveDomainIdx(idx);
    const sec = domainsSectionRef.current;
    if (!sec) return;
    const scrollable = sec.offsetHeight - window.innerHeight;
    if (scrollable > 80) {
      const sectionTop = sec.getBoundingClientRect().top + window.scrollY;
      const targetY = computeStepScrollOffset(
        sectionTop,
        scrollable,
        idx,
        PROFESSIONAL_DOMAINS.length,
      );
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, []);

  const jumpToPhase = useCallback((idx: number) => {
    setActivePhaseIdx(idx);
    const sec = methodologySectionRef.current;
    if (!sec) return;
    const scrollable = sec.offsetHeight - window.innerHeight;
    if (scrollable > 80) {
      const sectionTop = sec.getBoundingClientRect().top + window.scrollY;
      const targetY = computeStepScrollOffset(
        sectionTop,
        scrollable,
        idx,
        METHODOLOGY_PHASES.length,
      );
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, []);

  const handleSelectDomainById = useCallback(
    (id: string) => {
      const idx = PROFESSIONAL_DOMAINS.findIndex((d) => d.id === id);
      if (idx >= 0) jumpToDomain(idx);
    },
    [jumpToDomain],
  );

  return (
    <>
      {/* PART A: Light Section — Scroll-Driven Auto-Opening Professional Domains & Living Particle Network */}
      <section
        id="domains"
        ref={domainsSectionRef}
        data-theme="light"
        data-active-domain={activeDomain.id}
        className="relative border-t border-zinc-200 bg-[#f5f5f3] text-[#08080a] lg:h-[340vh]"
      >
        <div className="lg:sticky lg:top-0 lg:flex lg:min-h-screen lg:flex-col lg:justify-center">
          <div className="mx-auto w-full max-w-[1380px] px-6 py-20 lg:px-10 lg:py-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-300/80 pb-4 text-sm text-zinc-600">
              <span className="font-mono text-xs text-zinc-500">02. Professional Domains</span>
              <span>Connected capabilities across people, process &amp; data</span>
            </div>

            <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              {/* Active Domain Detail Panel */}
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div key={activeDomain.id} className="transition-opacity duration-300">
                  <p className="font-mono text-xs font-medium text-[#635bff] tabular-nums">
                    {activeDomain.index} / 0{PROFESSIONAL_DOMAINS.length}
                  </p>
                  <h2 className="mt-2.5 font-display text-4xl font-semibold tracking-tight text-[#08080a] text-balance sm:text-5xl">
                    {activeDomain.title}
                  </h2>
                  <p className="mt-3 text-lg font-medium text-zinc-800">{activeDomain.headline}</p>
                  <p className="mt-3.5 max-w-xl text-base leading-relaxed text-zinc-600">
                    {activeDomain.summary}
                  </p>

                  <ul className="mt-6 space-y-2.5 border-t border-zinc-300/80 pt-5 text-sm text-zinc-800">
                    {activeDomain.deliverables.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="font-mono text-xs text-[#635bff] pt-0.5">—</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Unboxed metadata tools list with typographic separators */}
                  <div className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-zinc-500">
                    <span className="text-zinc-900">Key stack:</span>
                    {activeDomain.tools.map((tool, idx) => (
                      <span key={tool} className="inline-flex items-center gap-2.5">
                        <span>{tool}</span>
                        {idx < activeDomain.tools.length - 1 && (
                          <span aria-hidden="true" className="text-zinc-300">
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Interactive Particle Network Canvas with Scroll Burst */}
              <div className="lg:col-span-6 rounded-2xl border border-zinc-200/90 bg-[#efefe9] p-4 sm:p-6">
                <DomainNetwork
                  activeDomainId={activeDomain.id}
                  onSelectDomain={handleSelectDomainById}
                />
              </div>
            </div>

            {/* Bottom 6-Tab Horizontal Strip — Auto-Advances on Scroll with Live Progress Line */}
            <div
              role="tablist"
              aria-label="Professional domains"
              className="mt-10 grid grid-cols-2 gap-3 border-t border-zinc-300/80 pt-5 sm:grid-cols-3 lg:grid-cols-6"
            >
              {PROFESSIONAL_DOMAINS.map((domain, idx) => {
                const selected = idx === activeDomainIdx;
                const passed = idx < activeDomainIdx;
                return (
                  <button
                    key={domain.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => jumpToDomain(idx)}
                    className={`group relative flex flex-col items-start pt-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'text-[#08080a]'
                        : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[2px] bg-zinc-300/60"
                    >
                      <span
                        className="block h-full bg-[#635bff] transition-[width] duration-150"
                        style={{
                          width: passed
                            ? '100%'
                            : selected
                              ? `${Math.max(14, Math.round(domainStepProgress * 100))}%`
                              : '0%',
                        }}
                      />
                    </span>
                    <span className="font-mono text-xs tabular-nums">{domain.index}</span>
                    <span className="mt-1 text-sm font-semibold whitespace-nowrap">
                      {domain.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* PART B: Dark Section — Scroll-Driven Auto-Opening 6-Phase Lifecycle & Particle Morph Canvas */}
      <section
        id="methodology"
        ref={methodologySectionRef}
        data-theme="dark"
        data-active-phase={activePhase.id}
        className="relative border-t border-white/10 bg-[#08080a] text-[#f5f5f3] lg:h-[320vh]"
      >
        <div className="lg:sticky lg:top-0 lg:flex lg:min-h-screen lg:flex-col lg:justify-center">
          <div className="mx-auto w-full max-w-[1380px] px-6 py-20 lg:px-10 lg:py-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/10 pb-4 text-sm text-zinc-400">
              <span className="font-mono text-xs text-zinc-500">03. Methodology</span>
              <span>How learning turns into measurable lift</span>
            </div>

            <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              {/* Live 380-Particle Morphing Canvas */}
              <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0f0f13] p-5">
                <MethodologyVisual mode={activePhase.visualMode} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-zinc-400">
                  <span className="font-mono text-zinc-300">
                    Stage {activePhase.index}: {activePhase.title}
                  </span>
                  <span className="text-[#8e87ff]">{activePhase.detail}</span>
                </div>
              </div>

              {/* Oversized Editorial Headline */}
              <div className="lg:col-span-6 lg:pl-8">
                <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white text-balance sm:text-5xl">
                  From gap analysis to sustained floor performance.
                </h2>
                <p className="mt-5 max-w-lg text-base leading-relaxed text-zinc-300">
                  {activePhase.summary} {activePhase.detail}
                </p>
              </div>
            </div>

            {/* 6 Auto-Opening Horizontal Stage Columns with Live Scroll Progress Fill */}
            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-6">
              {METHODOLOGY_PHASES.map((phase, idx) => {
                const isSelected = idx === activePhaseIdx;
                const isPassed = idx < activePhaseIdx;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => jumpToPhase(idx)}
                    aria-pressed={isSelected}
                    className={`relative flex flex-col items-start pt-4 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[2px] bg-white/15"
                    >
                      <span
                        className="block h-full bg-[#635bff] transition-[width] duration-150"
                        style={{
                          width: isPassed
                            ? '100%'
                            : isSelected
                              ? `${Math.max(14, Math.round(phaseStepProgress * 100))}%`
                              : '0%',
                        }}
                      />
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isSelected ? 'text-[#8e87ff]' : 'text-zinc-500'
                      }`}
                    >
                      {phase.index}
                    </span>
                    <span className="mt-2 font-display text-xl font-semibold">{phase.title}</span>
                    <span className="mt-2 text-xs leading-relaxed text-zinc-400">
                      {phase.summary}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
