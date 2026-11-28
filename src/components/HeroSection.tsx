import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';
import { computeScrollMorphState, type IntroPhaseState } from '../utils/particleMath';
import { ParticlePortrait } from './ParticlePortrait';
import { InteractiveGlobeClock } from './InteractiveGlobeClock';
import { MagneticButton, RollingText } from './MagneticButton';

interface HeroSectionProps {
  onOpenContact: () => void;
}

export function HeroSection({ onOpenContact }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stickyRef = useRef<HTMLDivElement | null>(null);
  const uiLayerRef = useRef<HTMLDivElement | null>(null);
  const captionLayerRef = useRef<HTMLDivElement | null>(null);
  const lightOverlayRef = useRef<HTMLDivElement | null>(null);
  const auroraLayerRef = useRef<HTMLDivElement | null>(null);
  const loaderLayerRef = useRef<HTMLDivElement | null>(null);
  const loaderFillRef = useRef<HTMLDivElement | null>(null);
  const loaderPctRef = useRef<HTMLSpanElement | null>(null);

  const scrollProgressRef = useRef<number>(0);
  const introUiOpacityRef = useRef<number>(0);
  const heroThemeRef = useRef<'dark' | 'light'>('dark');

  const [descriptorIdx, setDescriptorIdx] = useState(0);

  const applyLayerTransforms = useCallback(() => {
    const progress = scrollProgressRef.current;
    const morph = computeScrollMorphState(progress);
    const introUi = introUiOpacityRef.current;
    const combinedOpacity = morph.heroUiOpacity * introUi;
    const introOffsetY = (1 - introUi) * 14;
    const scrollOffsetY = -progress * 64;

    if (uiLayerRef.current) {
      uiLayerRef.current.style.opacity = combinedOpacity.toFixed(3);
      uiLayerRef.current.style.transform = `translate3d(0, ${(introOffsetY + scrollOffsetY).toFixed(1)}px, 0)`;
      uiLayerRef.current.style.pointerEvents = combinedOpacity < 0.15 ? 'none' : 'auto';
    }

    if (captionLayerRef.current) {
      captionLayerRef.current.style.opacity = combinedOpacity.toFixed(3);
      captionLayerRef.current.style.transform = `translate3d(0, ${(introOffsetY * 0.5).toFixed(1)}px, 0)`;
    }

    if (lightOverlayRef.current) {
      lightOverlayRef.current.style.opacity = morph.lightTransition.toFixed(3);
    }

    if (auroraLayerRef.current) {
      const auroraOpacity = Math.max(0, 1 - morph.lightTransition * 1.25);
      auroraLayerRef.current.style.opacity = auroraOpacity.toFixed(3);
    }

    const nextTheme: 'dark' | 'light' = morph.lightTransition > 0.52 ? 'light' : 'dark';
    if (sectionRef.current && heroThemeRef.current !== nextTheme) {
      heroThemeRef.current = nextTheme;
      sectionRef.current.setAttribute('data-theme', nextTheme);
      window.dispatchEvent(new CustomEvent('portfolio-theme-sync'));
    }
  }, []);

  const handleIntroFrame = useCallback(
    (intro: IntroPhaseState) => {
      introUiOpacityRef.current = intro.uiOpacity;
      document.documentElement.style.setProperty('--intro-ui-opacity', intro.uiOpacity.toFixed(3));

      if (loaderLayerRef.current) {
        const showLoader = intro.loaderOpacity > 0.004;
        loaderLayerRef.current.style.opacity = intro.loaderOpacity.toFixed(3);
        loaderLayerRef.current.style.visibility = showLoader ? 'visible' : 'hidden';
        const subtleScale = 1 + (1 - intro.loaderOpacity) * 0.03;
        loaderLayerRef.current.style.transform = `scale(${subtleScale.toFixed(4)})`;
      }
      if (loaderFillRef.current) {
        loaderFillRef.current.style.transform = `scaleX(${intro.loadProgress.toFixed(4)})`;
      }
      if (loaderPctRef.current) {
        const pct = Math.round(intro.loadProgress * 100);
        loaderPctRef.current.textContent = String(pct).padStart(2, '0');
      }

      applyLayerTransforms();
    },
    [applyLayerTransforms],
  );

  useLayoutEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const urlAutostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    if (prefersReducedMotion || urlAutostart) {
      introUiOpacityRef.current = 1;
      document.documentElement.style.setProperty('--intro-ui-opacity', '1');
    } else {
      introUiOpacityRef.current = 0;
      document.documentElement.style.setProperty('--intro-ui-opacity', '0');
    }
    return () => {
      document.documentElement.style.setProperty('--intro-ui-opacity', '1');
    };
  }, []);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const descTimer = prefersReducedMotion
      ? 0
      : window.setInterval(() => {
          setDescriptorIdx((prev) => (prev + 1) % PROFILE.descriptors.length);
        }, 3200);

    return () => {
      if (descTimer) window.clearInterval(descTimer);
      document.documentElement.style.setProperty('--intro-ui-opacity', '1');
    };
  }, []);

  // Scroll-scrubbed choreography: Portrait -> Diffuse Burst -> Repeating "Bijay Pal ·" Ribbon -> Zero-Gap Light Handoff
  useEffect(() => {
    const syncScroll = () => {
      const sec = sectionRef.current;
      if (!sec) return;
      const rect = sec.getBoundingClientRect();
      const maxScroll = Math.max(sec.offsetHeight - window.innerHeight, 1);
      const progress = Math.max(0, Math.min(1, -rect.top / maxScroll));
      scrollProgressRef.current = progress;
      applyLayerTransforms();
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll);
    return () => {
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
    };
  }, [applyLayerTransforms]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      id="hero"
      ref={sectionRef}
      data-theme="dark"
      className="relative h-[210vh] w-full bg-[#08080a] text-[#f5f5f3]"
    >
      {/* Pinned Full-Viewport Stage for Unified Intro + Portrait Hover Reveal + Repeating Particle Name Ribbon */}
      <div
        ref={stickyRef}
        className="sticky top-0 flex h-screen w-full flex-col justify-between overflow-hidden pt-16"
      >
        {/* Ambient Living Moving Aurora Gradient Behind Portrait (keeps hero visibly alive even untouched) */}
        <div
          ref={auroraLayerRef}
          data-testid="hero-ambient-aurora"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
        >
          <div className="animate-aurora-a absolute left-[28%] top-[16%] h-[58vh] w-[52vw] max-w-[740px] rounded-full bg-[radial-gradient(circle_at_center,rgba(99,91,255,0.34)_0%,rgba(67,56,202,0.16)_42%,transparent_72%)] blur-[72px]" />
          <div className="animate-aurora-b absolute left-[34%] top-[34%] h-[52vh] w-[46vw] max-w-[660px] rounded-full bg-[radial-gradient(circle_at_center,rgba(198,107,74,0.24)_0%,rgba(142,135,255,0.14)_44%,transparent_74%)] blur-[84px]" />
          <div className="animate-aurora-sheen absolute inset-x-[-15%] top-[18%] h-[64vh] bg-[linear-gradient(115deg,transparent_22%,rgba(99,91,255,0.14)_48%,rgba(198,107,74,0.08)_60%,transparent_78%)] blur-[56px]" />
        </div>

        {/* Smooth Dark-to-Light Background Crossfade right as 01. About rises tightly beneath the repeating ribbon */}
        <div
          ref={lightOverlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] bg-[#f5f5f3] opacity-0"
        />

        {/* Real-Time Three.js WebGL Particle Simulation (Unified Intro Cosmos -> Portrait -> Repeating Ribbon) */}
        <div className="absolute inset-0 z-10">
          <ParticlePortrait
            scrollProgressRef={scrollProgressRef}
            onIntroFrame={handleIntroFrame}
          />
        </div>

        {/* Subtle In-Environment Particle Loader Whisper (No shutter, no opaque curtain, no repeated name) */}
        <div
          ref={loaderLayerRef}
          data-testid="particle-intro-loader"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-6 opacity-0"
        >
          <div className="flex w-44 flex-col items-center gap-3">
            <div className="flex w-full items-baseline justify-between font-mono text-[11px] tracking-[0.18em] text-zinc-400">
              <span className="uppercase text-zinc-500">Loading</span>
              <span ref={loaderPctRef} className="tabular-nums text-zinc-200">
                00
              </span>
            </div>
            <div className="h-[1.5px] w-full overflow-hidden rounded-full bg-white/10">
              <div
                ref={loaderFillRef}
                className="h-full w-full origin-left scale-x-0 bg-gradient-to-r from-[#635bff] via-[#8e87ff] to-white"
              />
            </div>
            <p className="text-[11px] tracking-[0.16em] text-zinc-500">
              Training · Quality · Data
            </p>
          </div>
        </div>

        {/* Subtle top editorial metadata caption */}
        <div
          ref={captionLayerRef}
          className="relative z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 pt-4 text-xs text-zinc-400 opacity-0 sm:px-6 lg:px-10 lg:pt-6"
        >
          <span className="tracking-wide">{PROFILE.role}</span>
        </div>

        {/* Non-Overlapping Framing: Desktop 3-Zone (Left Clock | Center Portrait | Right Headline), Mobile Stacked Below Portrait */}
        <div
          ref={uiLayerRef}
          className="relative z-20 mx-auto flex w-full max-w-[1440px] flex-col justify-end gap-5 px-5 pb-6 pt-4 opacity-0 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:gap-6 lg:px-10 lg:pb-12"
        >
          {/* Left anchor (Desktop bottom-left, Mobile tucked cleanly below CTAs): Borderless Globe + IST Clock */}
          <div className="order-2 flex flex-col gap-2 lg:order-1 lg:w-[310px] xl:w-[330px] lg:shrink-0">
            <InteractiveGlobeClock descriptor={PROFILE.descriptors[descriptorIdx]} />

            <p className="hidden lg:block text-[11px] leading-snug text-zinc-500">
              Hover portrait to reveal photo · Scroll to morph
            </p>
          </div>

          {/* Right anchor (Desktop far-right column clear of portrait, Mobile clean bottom block below portrait) */}
          <div className="order-1 w-full lg:order-2 lg:w-[395px] xl:w-[445px] lg:shrink-0">
            <h1 className="font-display text-[1.95rem] font-semibold leading-[1.06] tracking-tight text-white text-balance sm:text-4xl lg:text-[2.7rem] xl:text-[3.1rem]">
              {PROFILE.heroHeadline}
            </h1>
            <p className="mt-3 text-[13px] leading-relaxed text-zinc-300 sm:text-sm lg:mt-4 lg:text-[15px]">
              {PROFILE.heroSubhead}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-4 lg:mt-7 lg:gap-5">
              <MagneticButton
                type="button"
                maxShift={9}
                onClick={onOpenContact}
                className="group inline-flex items-center gap-2 rounded-lg bg-[#635bff] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249f5] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RollingText text="Let's talk" />
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </MagneticButton>

              <MagneticButton
                type="button"
                maxShift={6}
                onClick={() => scrollToSection('projects')}
                className="group inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-zinc-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RollingText text="Explore work" />
                <ArrowDown
                  className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-y-1"
                  aria-hidden="true"
                />
              </MagneticButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
