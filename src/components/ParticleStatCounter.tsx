import { useEffect, useRef } from 'react';

interface ParticleStatCounterProps {
  value: number;
  prefix?: string;
  suffix?: string;
  active: boolean;
}

interface StatDot {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  isAccent: boolean;
  r: number;
}

export function ParticleStatCounter({
  value,
  prefix = '',
  suffix = '',
  active,
}: ParticleStatCounterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  const formatted = `${prefix}${value.toLocaleString('en-IN')}${suffix}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = canvas.clientWidth || 260;
    let height = canvas.clientHeight || 76;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const dots: StatDot[] = [];
    const pointer = { x: -999, y: -999, active: false };
    let frameId = 0;
    let isVisible = false;
    let hasAssembled = false;

    const buildDots = () => {
      dots.length = 0;
      const off = document.createElement('canvas');
      off.width = Math.max(120, Math.round(width));
      off.height = Math.max(60, Math.round(height));
      const octx = off.getContext('2d');
      if (!octx) return;

      const baseText = `${prefix}${value.toLocaleString('en-IN')}`;
      const fullText = `${baseText}${suffix}`;

      const fontSize = Math.min(58, Math.max(42, Math.floor(width / Math.max(3.3, fullText.length * 0.62))));
      octx.font = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`;
      octx.textBaseline = 'middle';
      octx.textAlign = 'left';

      const baseW = octx.measureText(baseText).width;
      const yMid = off.height * 0.54;
      octx.fillStyle = '#08080a';
      octx.fillText(fullText, 2, yMid);

      const img = octx.getImageData(0, 0, off.width, off.height).data;
      const step = 2.5;

      for (let y = 0; y < off.height; y += step) {
        const yi = Math.round(y);
        for (let x = 0; x < off.width; x += step) {
          const xi = Math.round(x);
          const alpha = img[(yi * off.width + xi) * 4 + 3];
          if (alpha > 115) {
            const isAccent = suffix.length > 0 && xi >= baseW + 1;
            const spread = prefersReducedMotion ? 0 : 8;
            const angle = ((xi * 31 + yi * 17) % 360) * (Math.PI / 180);
            const dist = (((xi * 13 + yi * 29) % 100) / 100) * spread;
            dots.push({
              x: prefersReducedMotion ? xi : xi + Math.cos(angle) * dist,
              y: prefersReducedMotion ? yi : yi + Math.sin(angle) * dist,
              tx: xi,
              ty: yi,
              vx: 0,
              vy: 0,
              isAccent,
              r: alpha > 210 ? 1.15 : 0.9,
            });
          }
        }
      }
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        ctx.fillStyle = d.isAccent ? '#635bff' : '#111116';
        ctx.beginPath();
        ctx.arc(d.tx, d.ty, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      width = canvas.clientWidth || 260;
      height = canvas.clientHeight || 76;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildDots();
      if (prefersReducedMotion || !isVisible) {
        drawStatic();
      }
    };

    let lastTs = performance.now();
    const tick = (now: number) => {
      if (!isVisible) return;
      const dt = Math.min(Math.max((now - lastTs) * 0.001, 0.008), 0.04);
      lastTs = now;

      ctx.clearRect(0, 0, width, height);
      const damp = Math.exp(-13.5 * dt);
      const spring = activeRef.current || hasAssembled ? 125 : 85;
      if (activeRef.current) hasAssembled = true;

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        let ax = (d.tx - d.x) * spring;
        let ay = (d.ty - d.y) * spring;

        if (pointer.active) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const rad = 54;
          if (distSq > 0.5 && distSq < rad * rad) {
            const dist = Math.sqrt(distSq);
            const push = Math.pow(1 - dist / rad, 1.5) * 1850;
            ax += (dx / dist) * push;
            ay += (dy / dist) * push;
          }
        }

        d.vx = (d.vx + ax * dt) * damp;
        d.vy = (d.vy + ay * dt) * damp;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        const disp = Math.hypot(d.x - d.tx, d.y - d.ty);
        ctx.fillStyle =
          disp > 4.5 ? '#635bff' : d.isAccent ? '#635bff' : '#111116';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      frameId = requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const wasVisible = isVisible;
        isVisible = entry.isIntersecting;
        if (isVisible && !wasVisible && !prefersReducedMotion) {
          lastTs = performance.now();
          frameId = requestAnimationFrame(tick);
        }
      },
      { threshold: 0.05 },
    );

    resize();
    // Re-build once web fonts settle so Bricolage Grotesque metrics match cleanly
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (canvasRef.current) resize();
      });
    }

    observer.observe(canvas);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
    };
  }, [prefix, suffix, value]);

  return (
    <div className="relative h-[74px] w-full">
      <span className="sr-only">{formatted}</span>
      <canvas
        ref={canvasRef}
        data-testid={`particle-stat-${value}`}
        aria-hidden="true"
        className="h-full w-full cursor-crosshair"
      />
    </div>
  );
}
