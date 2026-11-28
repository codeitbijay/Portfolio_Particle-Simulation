import { useEffect, useRef, useState } from 'react';
import { PROFILE } from '../data/portfolioData';

interface InteractiveGlobeClockProps {
  descriptor: string;
}

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·';

function formatIST(includeSeconds: boolean): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      ...(includeSeconds ? { second: '2-digit' } : {}),
      hour12: false,
    }).format(new Date());
  } catch {
    return includeSeconds ? '12:00:00' : '12:00';
  }
}

export function InteractiveGlobeClock({ descriptor }: InteractiveGlobeClockProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [cityDisplay, setCityDisplay] = useState<string>(PROFILE.location);
  const [timeDisplay, setTimeDisplay] = useState<string>(() => formatIST(false));

  // Tick live time (updates every second when hovered, every 15s otherwise)
  useEffect(() => {
    setTimeDisplay(formatIST(hovered));
    const interval = window.setInterval(
      () => setTimeDisplay(formatIST(hovered)),
      hovered ? 1000 : 15000,
    );
    return () => window.clearInterval(interval);
  }, [hovered]);

  // Crisp glyph scramble micro-animation on location hover (like reference 00:02–00:03)
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = hovered ? 'Noida · UTC+5:30' : PROFILE.location;
    if (prefersReducedMotion) {
      setCityDisplay(target);
      return;
    }

    let step = 0;
    const totalSteps = 10;
    const timer = window.setInterval(() => {
      step += 1;
      const locked = Math.floor((step / totalSteps) * target.length);
      let next = '';
      for (let i = 0; i < target.length; i++) {
        if (i < locked || target[i] === ' ' || target[i] === ',') {
          next += target[i];
        } else {
          next += SCRAMBLE_GLYPHS[(i * 7 + step * 5) % SCRAMBLE_GLYPHS.length];
        }
      }
      setCityDisplay(next);
      if (step >= totalSteps) {
        setCityDisplay(target);
        window.clearInterval(timer);
      }
    }, 26);

    return () => window.clearInterval(timer);
  }, [hovered]);

  // Animated interactive 3D-projection dot & wireframe globe canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = 48;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Precompute Fibonacci sphere surface dots for crisp 3D globe illusion
    const pts: Array<{ lat: number; lon: number }> = [];
    const total = 72;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      const lat = Math.asin(y);
      const lon = golden * i;
      pts.push({ lat, lon });
    }

    let angle = 0.6;
    let speed = 0.55;
    let rafId = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - last) * 0.001, 0.05);
      last = now;
      const targetSpeed = hoveredRef.current ? 2.4 : 0.48;
      speed += (targetSpeed - speed) * Math.min(1, dt * 6);
      if (!prefersReducedMotion) {
        angle += dt * speed;
      }

      ctx.clearRect(0, 0, size, size);
      const cx = size * 0.5;
      const cy = size * 0.5;
      const r = 19;
      const tilt = hoveredRef.current ? 0.34 : 0.18;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      // Outer globe rim
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = hoveredRef.current ? 'rgba(99, 91, 255, 0.14)' : 'rgba(255, 255, 255, 0.03)';
      ctx.fill();
      ctx.strokeStyle = hoveredRef.current ? 'rgba(142, 135, 255, 0.9)' : 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = hoveredRef.current ? 1.4 : 1;
      ctx.stroke();

      // Subtle latitude ring
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.96, r * 0.34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = hoveredRef.current ? 'rgba(142, 135, 255, 0.32)' : 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Project sphere dots
      for (let i = 0; i < pts.length; i++) {
        const { lat, lon } = pts[i];
        const x0 = Math.cos(lat) * Math.sin(lon + angle);
        const y0 = Math.sin(lat);
        const z0 = Math.cos(lat) * Math.cos(lon + angle);

        const y1 = y0 * cosT - z0 * sinT;
        const z1 = y0 * sinT + z0 * cosT;

        if (z1 < -0.15) continue;
        const alpha = Math.max(0.12, (z1 + 0.15) / 1.15);
        const px = cx + x0 * r * 0.88;
        const py = cy - y1 * r * 0.88;

        ctx.beginPath();
        ctx.arc(px, py, z1 > 0.5 ? 1.25 : 0.85, 0, Math.PI * 2);
        ctx.fillStyle = hoveredRef.current
          ? `rgba(175, 169, 255, ${alpha})`
          : `rgba(245, 245, 243, ${alpha * 0.8})`;
        ctx.fill();
      }

      // Highlight Noida / India coordinate beacon rotating on sphere
      const indLat = 0.5; // ~28.5° N
      const indLon = 1.35 + angle;
      const ix = Math.cos(indLat) * Math.sin(indLon);
      const iy = Math.sin(indLat);
      const iz = Math.cos(indLat) * Math.cos(indLon);
      const izT = iy * sinT + iz * cosT;
      if (izT > 0) {
        const bx = cx + ix * r * 0.88;
        const by = cy - (iy * cosT - iz * sinT) * r * 0.88;
        ctx.beginPath();
        ctx.arc(bx, by, hoveredRef.current ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle = '#635bff';
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <button
      type="button"
      onMouseEnter={() => {
        hoveredRef.current = true;
        setHovered(true);
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        setHovered(false);
      }}
      onFocus={() => {
        hoveredRef.current = true;
        setHovered(true);
      }}
      onBlur={() => {
        hoveredRef.current = false;
        setHovered(false);
      }}
      onClick={() => {
        hoveredRef.current = !hoveredRef.current;
        setHovered((prev) => !prev);
      }}
      data-hovered={hovered ? 'true' : 'false'}
      aria-label={`Location and live India time: ${PROFILE.location}, ${timeDisplay} IST`}
      className="group inline-flex items-center gap-3 border-0 bg-transparent p-0 text-left focus:outline-none focus-visible:underline cursor-pointer"
    >
      <div className="relative h-10 w-10 shrink-0 transition-transform duration-300 ease-out group-hover:scale-110 sm:h-11 sm:w-11">
        <canvas ref={canvasRef} aria-hidden="true" className="h-full w-full" />
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-medium text-white sm:text-sm">
          <span className="transition-colors duration-200 group-hover:text-[#b4afff] whitespace-nowrap">
            {cityDisplay}
          </span>
          <span aria-hidden="true" className="text-zinc-500">
            ·
          </span>
          <span className="font-mono text-xs text-zinc-200 tabular-nums transition-colors duration-200 group-hover:text-white whitespace-nowrap">
            {timeDisplay} IST
          </span>
        </div>
        <p className="mt-0.5 truncate text-xs text-zinc-400 transition-colors duration-200 group-hover:text-zinc-200">
          {hovered ? 'Global Training, Quality & BI' : descriptor}
        </p>
      </div>
    </button>
  );
}
