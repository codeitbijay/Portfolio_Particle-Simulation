import { useEffect, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';

interface CustomCursorProps {
  onOpenContact: () => void;
}

export function CustomCursor({ onOpenContact }: CustomCursorProps) {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [showFloatingBtn, setShowFloatingBtn] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const heroThreshold = Math.max(window.innerHeight * 0.72, 480);
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 420;
      setShowFloatingBtn(window.scrollY > heroThreshold && !nearBottom);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || prefersReducedMotion) return;

    const dot = dotRef.current;
    if (!dot) return;

    let visible = false;
    let rafId = 0;
    let targetX = -100;
    let targetY = -100;
    let currX = -100;
    let currY = -100;
    let hoveringInteractive = false;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        currX = targetX;
        currY = targetY;
        dot.style.opacity = '1';
      }
      const target = e.target as HTMLElement | null;
      hoveringInteractive = Boolean(target?.closest('a, button, input, select, textarea'));
    };

    const onLeave = () => {
      visible = false;
      dot.style.opacity = '0';
    };

    const animate = () => {
      currX += (targetX - currX) * 0.24;
      currY += (targetY - currY) * 0.24;
      const scale = hoveringInteractive ? 1.85 : 1;
      dot.style.transform = `translate3d(${currX - 6}px, ${currY - 6}px, 0) scale(${scale})`;
      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <>
      {/* Subtle desktop-only pointer dot */}
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-50 hidden h-3 w-3 rounded-full bg-[#635bff] opacity-0 mix-blend-difference transition-opacity duration-200 lg:block"
      />

      {/* Compact Floating Circular Contact Shortcut (inspired by reference floating violet orb) */}
      {showFloatingBtn && (
        <button
          type="button"
          onClick={onOpenContact}
          aria-label="Open quick contact dialog"
          className="fixed right-5 bottom-5 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#635bff] text-white shadow-lg transition-transform duration-200 hover:scale-105 hover:bg-[#5249f5] active:scale-95 cursor-pointer"
        >
          <MessageSquare className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </>
  );
}
