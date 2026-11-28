import { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { ASSETS, PROFILE } from '../data/portfolioData';
import { MagneticButton, RollingText } from './MagneticButton';

interface NavbarAndMenuProps {
  onOpenContact: () => void;
}

const MENU_ITEMS = [
  { id: 'about', index: '01', label: 'About', hint: 'Who I am & verified impact' },
  { id: 'domains', index: '02', label: 'Domains', hint: 'Interactive capability network' },
  { id: 'methodology', index: '03', label: 'Methodology', hint: 'From TNI to sustained lift' },
  { id: 'projects', index: '04', label: 'Projects', hint: 'BI, automation & LMS initiatives' },
  { id: 'experience', index: '05', label: 'Experience', hint: 'US Tech, Collabera & beyond' },
  { id: 'skills', index: '06', label: 'Skills & Credentials', hint: 'Tools & Microsoft certifications' },
  { id: 'recommendations', index: '07', label: 'Recommendations', hint: 'Verified LinkedIn endorsements' },
  { id: 'contact', index: '08', label: 'Contact', hint: 'Start a conversation' },
] as const;

export function NavbarAndMenu({ onOpenContact }: NavbarAndMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<string>('01');
  const [overLight, setOverLight] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 32);
      const lightSections = document.querySelectorAll<HTMLElement>('[data-theme="light"]');
      const probeY = 42;
      let isLight = false;
      lightSections.forEach((sec) => {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom >= probeY) {
          isLight = true;
        }
      });
      setOverLight(isLight);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    window.addEventListener('portfolio-theme-sync', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('portfolio-theme-sync', handleScroll);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const navigateTo = (sectionId: string) => {
    setMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const barBg = !scrolled
    ? 'bg-transparent border-transparent'
    : overLight
      ? 'bg-[#f5f5f3] border-zinc-200 text-[#08080a]'
      : 'bg-[#08080a] border-white/10 text-[#f5f5f3]';

  const linkTone = overLight
    ? 'text-zinc-600 hover:text-[#08080a]'
    : 'text-zinc-300 hover:text-white';

  const brandTone = overLight ? 'text-[#08080a]' : 'text-white';

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 border-b opacity-[var(--intro-ui-opacity,0)] transition-colors duration-200 ${barBg}`}
      >
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-8 px-6 lg:px-10">
          {/* Zone 1: Single text element wordmark with smooth slot-roll hover */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`group font-display text-lg font-semibold tracking-tight whitespace-nowrap shrink-0 transition-colors ${brandTone}`}
          >
            <RollingText text={PROFILE.name} />
          </a>

          {/* Zone 2: 4 concise single-line nav links with vertical slot-roll hover */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {[
              { href: '#about', label: 'About' },
              { href: '#domains', label: 'Domains' },
              { href: '#projects', label: 'Projects' },
              { href: '#experience', label: 'Experience' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`group relative py-1 whitespace-nowrap shrink-0 transition-colors ${linkTone}`}
              >
                <RollingText text={item.label} />
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[#635bff] transition-transform duration-200 ease-out group-hover:scale-x-100"
                />
              </a>
            ))}
          </nav>

          {/* Zone 3: 1 primary magnetic action */}
          <div className="flex items-center shrink-0">
            <MagneticButton
              type="button"
              maxShift={7}
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-controls="fullscreen-menu"
              aria-label="Open navigation menu"
              className={`group inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                overLight
                  ? 'bg-[#08080a] text-white hover:bg-[#635bff]'
                  : 'bg-white text-[#08080a] hover:bg-[#635bff] hover:text-white'
              }`}
            >
              <RollingText text="Menu" />
              <Menu
                className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90"
                aria-hidden="true"
              />
            </MagneticButton>
          </div>
        </div>
      </header>

      {/* Cinematic Full-Screen Menu Overlay (inspired by reference 00:21–00:39) */}
      {menuOpen && (
        <div
          id="fullscreen-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation menu"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#08080a] text-[#f5f5f3] overflow-y-auto"
        >
          {/* Top overlay header */}
          <div className="mx-auto flex w-full max-w-[1380px] items-center justify-between gap-8 px-6 py-5 lg:px-10">
            <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
              {PROFILE.name}
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenContact();
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Let&apos;s talk</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white hover:text-[#08080a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Close</span>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Main 2-column overlay body */}
          <div className="mx-auto grid w-full max-w-[1380px] flex-1 grid-cols-1 items-center gap-10 px-6 py-6 lg:grid-cols-12 lg:px-10">
            <nav aria-label="Full navigation" className="lg:col-span-7 flex flex-col gap-2 sm:gap-3">
              {MENU_ITEMS.map((item) => {
                const isActive = hoveredIdx === item.index;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(item.index)}
                    onFocus={() => setHoveredIdx(item.index)}
                    onClick={() => navigateTo(item.id)}
                    className="group flex items-baseline gap-5 py-1.5 text-left transition-colors cursor-pointer"
                  >
                    <span className="font-mono text-xs text-zinc-500 tabular-nums transition-colors group-hover:text-[#8e87ff]">
                      ({item.index})
                    </span>
                    <span
                      className={`font-display text-3xl sm:text-5xl font-semibold tracking-tight transition-all duration-200 ${
                        isActive ? 'text-white translate-x-2' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span
                      className={`hidden sm:inline-block text-xs transition-opacity duration-200 ${
                        isActive ? 'opacity-100 text-[#8e87ff]' : 'opacity-0'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Right column: Portrait with giant numeric hover readout */}
            <div className="hidden lg:flex lg:col-span-5 flex-col items-end justify-center relative">
              <div className="relative w-full max-w-[360px]">
                <div
                  aria-hidden="true"
                  className="mb-3 flex items-baseline justify-between border-b border-white/10 pb-2"
                >
                  <span className="text-xs text-zinc-400">{PROFILE.role}</span>
                  <span className="font-mono text-5xl font-semibold tracking-tighter text-[#635bff] tabular-nums">
                    {hoveredIdx}
                  </span>
                </div>
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#121216]">
                  <img
                    src={ASSETS.portrait}
                    alt="Bijay Pal studio portrait"
                    referrerPolicy="no-referrer"
                    className="aspect-[3/4] w-full object-cover object-top grayscale contrast-110 transition-transform duration-500 hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080a] via-transparent to-[#635bff]/15" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom overlay footer */}
          <div className="mx-auto flex w-full max-w-[1380px] flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-5 text-xs text-zinc-400 lg:px-10">
            <span>
              {PROFILE.location} · {PROFILE.regions}
            </span>
            <div className="flex items-center gap-6">
              <a
                href={`mailto:${PROFILE.email}`}
                className="text-zinc-300 hover:text-white transition-colors"
              >
                {PROFILE.email}
              </a>
              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 hover:text-white transition-colors"
              >
                LinkedIn
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
