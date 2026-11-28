import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { EXPERIENCE_TIMELINE, PROFILE } from '../data/portfolioData';

export function ExperienceSection() {
  const [activeYear, setActiveYear] = useState<string>(EXPERIENCE_TIMELINE[0].year);
  const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [revealManual, setRevealManual] = useState(false);
  const [showFormula, setShowFormula] = useState(false);

  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const spotlightBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const elements = itemRefs.current.filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const yr = entry.target.getAttribute('data-year');
            if (yr) setActiveYear(yr);
          }
        });
      },
      { rootMargin: '-28% 0px -52% 0px', threshold: 0.05 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleSpotlightMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = spotlightBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    setSpotlight({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <section
      id="experience"
      data-theme="dark"
      className="border-t border-white/10 bg-[#08080a] text-[#f5f5f3]"
    >
      <div className="mx-auto max-w-[1380px] px-6 py-20 lg:px-10 lg:py-28">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/10 pb-5 text-sm text-zinc-400">
          <span className="font-mono text-xs text-zinc-500">05. Career Experience</span>
          <span>Since 2020 · India &amp; USA Operations</span>
        </div>

        {/* Interactive Spotlight Opening Statement (inspired by reference 01:42–01:51) */}
        <div className="mt-12">
          <div
            ref={spotlightBoxRef}
            onPointerMove={handleSpotlightMove}
            onPointerLeave={() => setSpotlight((prev) => ({ ...prev, active: false }))}
            className="relative select-none overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d11] p-7 sm:p-10 lg:p-14"
          >
            {/* Base dark text layer */}
            <h2 className="font-display text-3xl font-normal leading-[1.18] tracking-tight text-zinc-200 text-balance sm:text-4xl lg:text-5xl">
              Since <strong className="font-semibold text-white">2023</strong> I&apos;ve bridged
              enterprise IT recruitment,{' '}
              <strong className="font-semibold text-white">quality governance</strong>, and
              data-backed training across India and USA teams.
            </h2>

            {/* Inverted light circular hover spotlight overlay */}
            <div
              aria-hidden={!revealManual}
              className="pointer-events-none absolute inset-0 flex items-center bg-[#f5f5f3] p-7 text-[#08080a] transition-opacity duration-200 sm:p-10 lg:p-14"
              style={{
                clipPath: revealManual
                  ? 'circle(150% at 50% 50%)'
                  : spotlight.active
                    ? `circle(125px at ${spotlight.x}px ${spotlight.y}px)`
                    : 'circle(0px at 50% 50%)',
              }}
            >
              <p className="font-display text-3xl font-semibold leading-[1.18] tracking-tight text-[#08080a] text-balance sm:text-4xl lg:text-5xl">
                Started on the recruiter&apos;s side of the table — now turning operational data
                into floor-ready capability.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
            <a
              href={PROFILE.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-300 hover:text-white hover:underline underline-offset-4"
            >
              <span>Full career record on LinkedIn</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setRevealManual((prev) => !prev)}
              className="text-xs font-medium text-[#8e87ff] hover:text-white transition-colors cursor-pointer"
            >
              {revealManual ? 'Return to career overview' : 'Hover statement or click to reveal perspective'}
            </button>
          </div>
        </div>

        {/* Sticky Oversized Year Timeline (inspired by reference 01:54–01:55) */}
        <div className="mt-20 grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left Sticky Year Numeral */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <p className="font-mono text-xs text-zinc-500">Career Milestone</p>
              <div
                aria-live="polite"
                className="mt-2 font-display text-7xl font-bold leading-none tracking-tighter text-white tabular-nums sm:text-8xl lg:text-[9.5rem]"
              >
                {activeYear}
              </div>
              <p className="mt-4 max-w-xs text-sm text-zinc-400">
                1+ year dedicated to Training &amp; Quality built on 3+ years of corporate
                execution.
              </p>

              {/* Quick year jump strip */}
              <div className="mt-6 flex flex-wrap gap-3">
                {EXPERIENCE_TIMELINE.map((item) => {
                  const isCurrent = activeYear === item.year;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveYear(item.year);
                        document
                          .getElementById(`exp-${item.id}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className={`font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                        isCurrent
                          ? 'text-[#8e87ff] underline underline-offset-4 font-semibold'
                          : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      {item.year}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Scrolling Role Ledger with High-Contrast Company Logo Plates */}
          <div className="lg:col-span-7 space-y-12">
            {EXPERIENCE_TIMELINE.map((exp, idx) => (
              <div key={exp.id}>
                <article
                  id={`exp-${exp.id}`}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  data-year={exp.year}
                  className="border-t border-white/15 pt-8"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs text-[#8e87ff]">{exp.period}</p>
                      <h3 className="mt-2 font-display text-2xl font-semibold text-white sm:text-3xl">
                        {exp.role}
                      </h3>
                      <p className="mt-1 text-sm text-zinc-400">
                        <span className="font-medium text-zinc-200">{exp.company}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{exp.location}</span>
                      </p>
                    </div>

                    {/* Transparent Company Logo mounted on crisp high-contrast off-white plate */}
                    {exp.logo && (
                      <div className="flex h-12 items-center justify-center rounded-lg border border-white/15 bg-[#f5f5f3] px-4 py-2 shadow-sm shrink-0">
                        <img
                          src={exp.logo}
                          alt={exp.logoAlt ?? `${exp.company} logo`}
                          referrerPolicy="no-referrer"
                          className="h-7 w-auto max-w-[132px] object-contain"
                        />
                      </div>
                    )}
                  </div>

                  <p className="mt-5 text-sm leading-relaxed text-zinc-300 sm:text-base">
                    {exp.summary}
                  </p>

                  <ul className="mt-5 space-y-2.5 text-sm leading-relaxed text-zinc-300">
                    {exp.highlights.map((bullet, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-3">
                        <span className="font-mono text-xs text-[#635bff] pt-1">—</span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </article>

                {exp.noteAfter && (
                  <div className="mt-8 flex items-center gap-4 text-xs text-zinc-500">
                    <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                    <span>{exp.noteAfter}</span>
                    <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Signature Philosophy Interlude (inspired by reference 01:57–02:04 "Good code is invisible.") */}
        <div className="mt-28 border-t border-white/10 pt-24 pb-8 text-center">
          <p className="font-mono text-xs text-zinc-500">Operating Philosophy</p>

          {!showFormula ? (
            <div className="mt-6">
              <h3 className="mx-auto max-w-3xl font-display text-5xl font-bold leading-[1.02] tracking-tight text-white text-balance sm:text-6xl lg:text-7xl">
                Good training{' '}
                <br />
                is <span className="text-[#635bff]">measurable.</span>
              </h3>
              <p className="mx-auto mt-5 max-w-md text-sm text-zinc-400">
                Better capability decisions start with operational insights, structured TNI, and
                disciplined follow-through.
              </p>
            </div>
          ) : (
            <div className="mx-auto mt-8 max-w-4xl rounded-2xl border border-white/15 bg-[#101016] p-6 text-left sm:p-8">
              <p className="font-mono text-xs text-[#8e87ff]">Capability Engine Equation</p>
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-4">
                {[
                  { step: '01', label: 'Operational Data', note: 'Quality scores, KPIs & floor audits' },
                  { step: '02', label: 'Targeted TNI', note: 'Pinpoint exact skill & process gaps' },
                  { step: '03', label: 'Practical Delivery', note: 'Workshops, Moodle LMS & 1-on-1 coaching' },
                  { step: '04', label: 'Verified Lift', note: 'Power BI ROI, -30% TAT & audit readiness' },
                ].map((stage) => (
                  <div key={stage.step} className="border-t border-white/15 pt-4">
                    <span className="font-mono text-xs text-[#8e87ff] tabular-nums">
                      {stage.step}
                    </span>
                    <p className="mt-2 font-display text-lg font-semibold text-white">
                      {stage.label}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">{stage.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setShowFormula((prev) => !prev)}
              className="rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white hover:text-[#08080a] whitespace-nowrap cursor-pointer"
            >
              {showFormula ? 'Back to statement' : 'See the framework'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
