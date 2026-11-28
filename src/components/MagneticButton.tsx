import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { computeMagneticOffset } from '../utils/particleMath';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  maxShift?: number;
}

/**
 * Interactive button with smooth magnetic pointer pull and compositor-only transform.
 * Automatically disables pointer offset under prefers-reduced-motion or coarse pointers.
 */
export function MagneticButton({
  children,
  maxShift = 8,
  className = '',
  style,
  onPointerMove,
  onPointerLeave,
  ...rest
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e);
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setOffset(computeMagneticOffset(e.clientX, e.clientY, rect, maxShift));
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <button
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        ...style,
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1), background-color 180ms ease, color 180ms ease, border-color 180ms ease'
            : 'transform 90ms ease-out, background-color 180ms ease, color 180ms ease, border-color 180ms ease',
      }}
      className={className}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * Dual-layer vertical slot-roll label used inside interactive buttons & navigation links.
 */
export function RollingText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <span className={`relative inline-flex overflow-hidden align-middle ${className}`}>
      <span className="inline-block transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full">
        {text}
      </span>
      <span
        aria-hidden="true"
        className="absolute inset-0 inline-block translate-y-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0"
      >
        {text}
      </span>
    </span>
  );
}
