import { useEffect, useRef, useState } from 'react';
import { ASSETS, PROFILE, VERIFIED_STATS } from '../data/portfolioData';
import { ParticleStatCounter } from './ParticleStatCounter';

export function AboutSection() {
  const statsRef = useRef<HTMLDivElement | null>(null);
  const [statsVisible, setStatsVisible] = useState(false);

  useEffect(() => {
    const el = statsRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStatsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="about"
      data-theme="light"
      className="relative z-20 -mt-[44vh] bg-[#f5f5f3] text-[#08080a]"
    >
      {/* Main About Editorial Spread */}
      <div className="mx-auto max-w-[1380px] px-6 pt-4 pb-20 lg:px-10 lg:pt-6 lg:pb-28">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-300/80 pb-5 text-sm text-zinc-600">
          <span className="font-mono text-xs text-zinc-500">01. About</span>
          <span>Training · Quality · Data · Global Delivery</span>
        </div>

        <div className="mt-12 grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Editorial Narrative Column */}
          <div className="lg:col-span-8">
            <h2 className="font-display text-3xl font-normal leading-[1.2] tracking-tight text-zinc-700 text-balance sm:text-4xl lg:text-[2.85rem]">
              I don&apos;t just train people.{' '}
              <strong className="font-semibold text-[#08080a]">
                I identify performance gaps, build capability, strengthen processes, and turn
                learning into measurable performance.
              </strong>
            </h2>

            <div className="mt-9 grid grid-cols-1 gap-6 text-base leading-relaxed text-zinc-700 sm:grid-cols-2">
              {PROFILE.aboutStory.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            {/* Structured Capability Contributions (clean unboxed hairline list) */}
            <div className="mt-10 border-t border-zinc-300/80 pt-7">
              <p className="text-xs font-semibold text-zinc-500">What I deliver every week</p>
              <ul className="mt-4 grid grid-cols-1 gap-3 text-sm text-zinc-800 sm:grid-cols-2">
                {PROFILE.corePillars.map((pillar, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#635bff] pt-0.5 tabular-nums">
                      0{idx + 1}
                    </span>
                    <span>{pillar}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: Masked Portrait with Rotating Circular Seal (reference 00:47–00:58) */}
          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="relative flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80">
              {/* Rotating circular SVG seal */}
              <svg
                viewBox="0 0 260 260"
                aria-hidden="true"
                className="animate-slow-spin absolute inset-0 h-full w-full"
              >
                <defs>
                  <path
                    id="bijay-seal-path"
                    d="M 130, 130 m -108, 0 a 108,108 0 1,1 216,0 a 108,108 0 1,1 -216,0"
                  />
                </defs>
                <text
                  fill="#18181b"
                  fontSize="10.5"
                  fontWeight="600"
                  letterSpacing="3.4"
                  className="font-mono"
                >
                  <textPath href="#bijay-seal-path" startOffset="0%">
                    TRAINING · QUALITY · DATA · AUTOMATION · ISO &amp; CMMI ·
                  </textPath>
                </text>
              </svg>

              {/* Circular Masked Studio Portrait */}
              <div className="relative h-52 w-52 overflow-hidden rounded-full border border-zinc-300 bg-[#1e1d1b] shadow-sm sm:h-56 sm:w-56">
                <img
                  src={ASSETS.portrait}
                  alt="Bijay Pal, Training and Quality Analyst"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top scale-[1.06]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Verified Career Statistics Strip — Interactive Particle Numerals (reference 00:54–00:59) */}
        <div
          ref={statsRef}
          className="mt-20 grid grid-cols-1 gap-8 border-t border-zinc-300/90 pt-12 sm:grid-cols-2 lg:grid-cols-4"
        >
          {VERIFIED_STATS.map((stat) => (
            <div key={stat.id} className="flex flex-col gap-2">
              <ParticleStatCounter
                value={stat.value}
                prefix={stat.prefix}
                suffix={stat.suffix}
                active={statsVisible}
              />
              <p className="text-sm font-semibold text-[#08080a]">{stat.label}</p>
              <p className="text-xs leading-relaxed text-zinc-600">{stat.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
