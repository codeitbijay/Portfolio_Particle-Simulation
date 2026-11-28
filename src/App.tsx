import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { NavbarAndMenu } from './components/NavbarAndMenu';
import { HeroSection } from './components/HeroSection';
import { AboutSection } from './components/AboutSection';
import { DomainsSection } from './components/DomainsSection';
import { ProjectsSection } from './components/ProjectsSection';
import { ExperienceSection } from './components/ExperienceSection';
import { SkillsAndCredentialsSection } from './components/SkillsAndCredentialsSection';
import { RecommendationsSection } from './components/RecommendationsSection';
import { ContactSection } from './components/ContactSection';
import { CustomCursor } from './components/CustomCursor';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { OwnerInsightsModal } from './components/OwnerInsightsModal';
import { FirestoreErrorBoundary } from './components/FirestoreErrorBoundary';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const [contactOpen, setContactOpen] = useState(false);
  const [cookiePrefsOpen, setCookiePrefsOpen] = useState(false);
  const [ownerInsightsOpen, setOwnerInsightsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !rootRef.current) return;

    const ctx = gsap.context(() => {
      const headings = gsap.utils.toArray<HTMLElement>('main section h2');
      headings.forEach((heading) => {
        gsap.from(heading, {
          y: 26,
          duration: 0.7,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: heading,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#08080a] text-[#f5f5f3]">
      <NavbarAndMenu onOpenContact={() => setContactOpen(true)} />

      <main>
        <HeroSection onOpenContact={() => setContactOpen(true)} />
        <AboutSection />
        <DomainsSection />
        <ProjectsSection />
        <ExperienceSection />
        <SkillsAndCredentialsSection />
        <RecommendationsSection />
      </main>

      <ContactSection
        modalOpen={contactOpen}
        onOpenModal={() => setContactOpen(true)}
        onCloseModal={() => setContactOpen(false)}
        onOpenCookiePrefs={() => setCookiePrefsOpen(true)}
        onOpenOwnerInsights={() => setOwnerInsightsOpen(true)}
      />

      <FirestoreErrorBoundary>
        <CookieConsentBanner
          forceOpen={cookiePrefsOpen}
          onCloseForceOpen={() => setCookiePrefsOpen(false)}
        />
        <OwnerInsightsModal
          open={ownerInsightsOpen}
          onClose={() => setOwnerInsightsOpen(false)}
        />
      </FirestoreErrorBoundary>

      <CustomCursor onOpenContact={() => setContactOpen(true)} />
    </div>
  );
}
