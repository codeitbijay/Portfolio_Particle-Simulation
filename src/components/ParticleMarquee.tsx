import { useEffect, useRef } from 'react';
import { PROFILE } from '../data/portfolioData';

interface MarqueeDot {
  baseX: number;
  baseY: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  isAccent: boolean;
  r: number;
}

export function ParticleMarquee() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = canvas.clientWidth || 1280;
    let height = canvas.clientHeight || 124;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const dots: MarqueeDot[] = [];
    let tileWidth = 560;
    const pointer = { x: -999, y: -999, active: false };
    let scrollOffset = 0;
    let frameId = 0;
    let isVisible = false;

    const buildTile = () => {
      dots.length = 0;
      const off = document.createElement('canvas');
      const fontSize = width < 640 ? 64 : 96;
      const h = Math.max(92, Math.round(height));
      off.height = h;
      const measureCtx = off.getContext('2d');
      if (!measureCtx) return;

      const fontStr = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`;
      measureCtx.font = fontStr;
      const nameText = PROFILE.name;
      const nameW = Math.ceil(measureCtx.measureText(nameText).width);
      const sepGap = Math.round(fontSize * 0.9);
      tileWidth = nameW + sepGap;
      off.width = tileWidth;

      const octx = off.getContext('2d');
      if (!octx) return;
      octx.font = fontStr;
      octx.textBaseline = 'middle';
      octx.textAlign = 'left';
      octx.fillStyle = '#ffffff';
      octx.fillText(nameText, 0, h * 0.54);

      // Separator dot
      octx.beginPath();
      octx.arc(nameW + sepGap * 0.5, h * 0.54, fontSize * 0.085, 0, Math.PI * 2);
      octx.fill();

      const img = octx.getImageData(0, 0, off.width, off.height).data;
      const step = width < 640 ? 4 : 4;

      for (let y = 0; y < off.height; y += step) {
        for (let x = 0; x < off.width; x += step) {
          const alpha = img[(y * off.width + x) * 4 + 3];
          if (alpha > 100) {
            dots.push({
              baseX: x,
              baseY: y,
              ox: 0,
              oy: 0,
              vx: 0,
              vy: 0,
              isAccent: x >= nameW + sepGap * 0.15,
              r: alpha > 210 ? 1.5 : 1.15,
            });
          }
        }
      }
    };

    const drawFrame = (dt: number) => {
      if (!prefersReducedMotion) {
        scrollOffset = (scrollOffset + dt * 42) % tileWidth;
      }
      ctx.clearRect(0, 0, width, height);

      const damp = Math.exp(-7.5 * dt);
      const spring = 34;
      const repeats = Math.ceil(width / tileWidth) + 2;

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];

        // Spring back local pointer displacement
        let ax = -d.ox * spring;
        let ay = -d.oy * spring;

        // Check pointer against whichever tiled copy is nearest
        if (pointer.active) {
          const wrappedBase = ((d.baseX - scrollOffset) % tileWidth + tileWidth) % tileWidth;
          for (let r = -1; r <= repeats; r++) {
            const screenX = wrappedBase + r * tileWidth + d.ox;
            if (screenX < -20 || screenX > width + 20) continue;
            const screenY = d.baseY + d.oy;
            const dx = screenX - pointer.x;
            const dy = screenY - pointer.y;
            const distSq = dx * dx + dy * dy;
            const rad = 76;
            if (distSq > 0.5 && distSq < rad * rad) {
              const dist = Math.sqrt(distSq);
              const push = Math.pow(1 - dist / rad, 1.5) * 1450;
              ax += (dx / dist) * push;
              ay += (dy / dist) * push;
            }
          }
        }

        d.vx = (d.vx + ax * dt) * damp;
        d.vy = (d.vy + ay * dt) * damp;
        d.ox += d.vx * dt;
        d.oy += d.vy * dt;

        const disp = Math.hypot(d.ox, d.oy);
        const wrappedX = ((d.baseX - scrollOffset) % tileWidth + tileWidth) % tileWidth;

        ctx.fillStyle = d.isAccent
          ? '#635bff'
          : disp > 5
            ? '#8e87ff'
            : 'rgba(245, 245, 243, 0.84)';

        for (let r = -1; r <= repeats; r++) {
          const px = wrappedX + r * tileWidth + d.ox;
          if (px < -10 || px > width + 10) continue;
          ctx.beginPath();
          ctx.arc(px, d.baseY + d.oy, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const resize = () => {
      width = canvas.clientWidth || 1280;
      height = canvas.clientHeight || 124;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildTile();
      drawFrame(0.016);
    };

    let lastTs = performance.now();
    const tick = (now: number) => {
      if (!isVisible) return;
      const dt = Math.min(Math.max((now - lastTs) * 0.001, 0.008), 0.04);
      lastTs = now;
      drawFrame(dt);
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
  }, []);

  return (
    <div
      aria-hidden="true"
      className="relative h-[100px] w-full overflow-hidden border-t border-white/10 sm:h-[132px]"
    >
      <canvas
        ref={canvasRef}
        data-testid="particle-footer-marquee"
        className="h-full w-full cursor-crosshair"
      />
    </div>
  );
}
