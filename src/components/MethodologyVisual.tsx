import { useEffect, useRef } from 'react';
import type { MethodologyPhase } from '../data/portfolioData';

interface MethodologyVisualProps {
  mode: MethodologyPhase['visualMode'];
}

interface MorphParticle {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  size: number;
  accent: boolean;
  seed: number;
}

const PARTICLE_COUNT = 380;

function computeFormationTargets(
  mode: MethodologyPhase['visualMode'],
  width: number,
  height: number,
  time: number,
): Array<{ x: number; y: number; accent: boolean }> {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const out: Array<{ x: number; y: number; accent: boolean }> = new Array(PARTICLE_COUNT);

  if (mode === 'wave') {
    // Diagnostic audio/TNI waveform composed of crisp vertical particle columns (ref 01:11)
    const cols = 26;
    const perCol = Math.ceil(PARTICLE_COUNT / cols);
    const spacing = Math.min(16, (width - 64) / cols);
    const startX = cx - ((cols - 1) * spacing) / 2;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const normX = (col / (cols - 1)) * 2 - 1;
      const env = Math.exp(-normX * normX * 2.8);
      const amp = (0.34 + 0.66 * Math.abs(Math.sin(time * 2.2 + col * 0.55))) * env;
      const barH = Math.max(12, amp * height * 0.76);
      const fracY = perCol > 1 ? row / (perCol - 1) - 0.5 : 0;
      out[i] = {
        x: startX + col * spacing,
        y: cy + fracY * barH,
        accent: Math.abs(normX) < 0.28 || Math.abs(fracY) < 0.14,
      };
    }
    return out;
  }

  if (mode === 'grid') {
    // Structured curriculum / LMS blueprint wireframe matrix built from particles (ref 01:14)
    const cols = 19;
    const rows = 20;
    const spanW = Math.min(width - 72, 390);
    const spanH = Math.min(height - 52, 186);
    const left = cx - spanW * 0.5;
    const top = cy - spanH * 0.5;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols) % rows;
      const u = c / (cols - 1);
      const v = r / (rows - 1);
      const wave = Math.sin(time * 2.0 + u * 5.2 + v * 3.8);
      out[i] = {
        x: left + u * spanW,
        y: top + v * spanH + wave * 3.2,
        accent: wave > 0.32,
      };
    }
    return out;
  }

  if (mode === 'nodes') {
    // Global delivery constellation rings with clustered orbital hubs
    const hubs = 6;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const hubIdx = i % hubs;
      const local = Math.floor(i / hubs);
      const hubAngle = (hubIdx / hubs) * Math.PI * 2 + time * 0.22;
      const rx = Math.min(width * 0.34, 150);
      const ry = Math.min(height * 0.34, 86);
      const hx = cx + Math.cos(hubAngle) * rx;
      const hy = cy + Math.sin(hubAngle) * ry;

      if (local < 22) {
        // Cluster around each hub
        const a = (local / 22) * Math.PI * 2 + time * 0.8;
        const rad = 5 + (local % 4) * 5.5;
        out[i] = {
          x: hx + Math.cos(a) * rad,
          y: hy + Math.sin(a) * rad,
          accent: local < 10,
        };
      } else {
        // Streaming particles along connector lines to center
        const t = ((local - 22) / 42 + time * 0.16) % 1;
        out[i] = {
          x: cx + (hx - cx) * t,
          y: cy + (hy - cy) * t,
          accent: t > 0.72,
        };
      }
    }
    return out;
  }

  if (mode === 'bars') {
    // ISO / CMMI quality threshold scorecard bars + dashed benchmark particles
    const bars = 12;
    const barW = Math.min(26, (width - 96) / bars);
    const totalW = bars * barW;
    const startX = cx - totalW * 0.5;
    const base = height - 34;
    const thresholdY = base - height * 0.56;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i < 44) {
        // Horizontal benchmark threshold line
        const u = i / 43;
        out[i] = {
          x: startX - 10 + u * (totalW + 20),
          y: thresholdY,
          accent: true,
        };
      } else {
        const k = i - 44;
        const barIdx = k % bars;
        const slot = Math.floor(k / bars);
        const perBar = Math.ceil((PARTICLE_COUNT - 44) / bars);
        const val = 0.42 + 0.25 * Math.sin(time * 1.4 + barIdx * 0.7) + 0.28 * Math.cos(barIdx * 1.05);
        const h = Math.max(26, Math.min(height * 0.68, val * height * 0.72));
        const colInBar = slot % 3;
        const rowInBar = Math.floor(slot / 3);
        const rows = Math.max(1, Math.ceil(perBar / 3));
        const px = startX + barIdx * barW + 4 + colInBar * ((barW - 10) / 2);
        const py = base - (rowInBar / rows) * h;
        out[i] = {
          x: px,
          y: py,
          accent: base - h <= thresholdY,
        };
      }
    }
    return out;
  }

  if (mode === 'flow') {
    // Power Automate node pipeline with travelling particle stream (-30% TAT)
    const pts = [
      { x: width * 0.16, y: cy },
      { x: width * 0.39, y: cy - 42 },
      { x: width * 0.62, y: cy + 38 },
      { x: width * 0.84, y: cy },
    ];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i < 160) {
        // 4 circular pipeline node rings
        const nIdx = i % pts.length;
        const k = Math.floor(i / pts.length);
        const a = (k / 40) * Math.PI * 2 + time * (nIdx === 3 ? 1.4 : 0.7);
        const r = nIdx === 3 ? 22 : 16;
        out[i] = {
          x: pts[nIdx].x + Math.cos(a) * r,
          y: pts[nIdx].y + Math.sin(a) * r,
          accent: nIdx === 3,
        };
      } else {
        // Animated particles flowing across segments
        const k = i - 160;
        const seg = k % 3;
        const frac = ((Math.floor(k / 3) / 74) + time * 0.38) % 1;
        const a = pts[seg];
        const b = pts[seg + 1];
        const spread = ((k % 5) - 2) * 2.1;
        out[i] = {
          x: a.x + (b.x - a.x) * frac,
          y: a.y + (b.y - a.y) * frac + spread,
          accent: frac > 0.78 || seg === 2,
        };
      }
    }
    return out;
  }

  // 'pulse' — Sustain live KPI ECG pulse trace made of luminous flowing particles (ref 01:17)
  const startX = 28;
  const endX = width - 38;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    if (i < 340) {
      const frac = i / 339;
      const x = startX + frac * (endX - startX);
      const phase = frac * 13 - time * 2.5;
      const spike =
        Math.exp(-Math.pow(((phase % 4 + 4) % 4) - 2, 2) * 14) *
        Math.sin(phase * 4.5) *
        Math.min(72, height * 0.34);
      const bandOffset = ((i % 3) - 1) * 1.8;
      out[i] = {
        x,
        y: cy + spike + bandOffset,
        accent: Math.abs(spike) > 10 || frac > 0.9,
      };
    } else {
      // Glowing live beacon ring at right tip
      const k = i - 340;
      const a = (k / 40) * Math.PI * 2 + time * 2;
      const r = 6 + (k % 3) * 3.5;
      out[i] = {
        x: endX + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
        accent: true,
      };
    }
  }
  return out;
}

export function MethodologyVisual({ mode }: MethodologyVisualProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = canvas.clientWidth || 520;
    let height = canvas.clientHeight || 260;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const particles: MorphParticle[] = [];
    const pointer = { x: -999, y: -999, active: false };
    let lastMode = modeRef.current;
    let burstEnergy = 0;
    let frameId = 0;
    let isVisible = true;
    let elapsed = 0;

    const initParticles = () => {
      particles.length = 0;
      const targets = computeFormationTargets(modeRef.current, width, height, 0);
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const t = targets[i];
        particles.push({
          x: t.x,
          y: t.y,
          tx: t.x,
          ty: t.y,
          vx: 0,
          vy: 0,
          size: i % 5 === 0 ? 2.1 : 1.45,
          accent: t.accent,
          seed: ((i * 73) % 1000) / 1000,
        });
      }
    };

    const triggerMorphBurst = () => {
      burstEnergy = 1.0;
      const cx = width * 0.5;
      const cy = height * 0.5;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const angle = Math.atan2(p.y - cy, p.x - cx) + (p.seed - 0.5) * 1.9;
        const impulse = 190 + p.seed * 280;
        p.vx += Math.cos(angle) * impulse;
        p.vy += Math.sin(angle) * impulse;
      }
    };

    const resize = () => {
      width = canvas.clientWidth || 520;
      height = canvas.clientHeight || 260;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
      renderFrame(0.016);
    };

    const renderFrame = (dt: number) => {
      elapsed += dt;
      if (modeRef.current !== lastMode) {
        lastMode = modeRef.current;
        if (!prefersReducedMotion) triggerMorphBurst();
      }
      burstEnergy = Math.max(0, burstEnergy - dt * 2.2);

      const targets = computeFormationTargets(modeRef.current, width, height, elapsed);
      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric radial backdrop glow during particle morph cloud burst (ref 01:13-01:15)
      if (burstEnergy > 0.04) {
        const grad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          10,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.45,
        );
        grad.addColorStop(0, `rgba(99, 91, 255, ${(burstEnergy * 0.22).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(99, 91, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      const damp = Math.exp(-7.4 * dt);
      const spring = 38;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const t = targets[i];
        p.tx = t.x;
        p.ty = t.y;
        p.accent = t.accent;

        if (prefersReducedMotion) {
          p.x = p.tx;
          p.y = p.ty;
        } else {
          let ax = (p.tx - p.x) * spring;
          let ay = (p.ty - p.y) * spring;

          if (pointer.active) {
            const dx = p.x - pointer.x;
            const dy = p.y - pointer.y;
            const distSq = dx * dx + dy * dy;
            const rad = 74;
            if (distSq > 0.5 && distSq < rad * rad) {
              const dist = Math.sqrt(distSq);
              const push = Math.pow(1 - dist / rad, 1.5) * 1350;
              ax += (dx / dist) * push;
              ay += (dy / dist) * push;
            }
          }

          p.vx = (p.vx + ax * dt) * damp;
          p.vy = (p.vy + ay * dt) * damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }

        const speed = Math.hypot(p.vx, p.vy);
        const energized = speed > 55;
        if (p.accent || energized) {
          ctx.fillStyle = energized
            ? 'rgba(155, 148, 255, 0.94)'
            : modeRef.current === 'pulse' && i >= 340
              ? '#22c55e'
              : '#7c74ff';
        } else {
          ctx.fillStyle = 'rgba(245, 245, 243, 0.78)';
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, energized ? p.size * 1.18 : p.size, 0, Math.PI * 2);
        ctx.fill();
      }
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

    let last = performance.now();
    const loop = (now: number) => {
      if (!isVisible) return;
      const dt = Math.min(Math.max((now - last) * 0.001, 0.008), 0.04);
      last = now;
      renderFrame(dt);
      frameId = requestAnimationFrame(loop);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const wasVisible = isVisible;
        isVisible = entry.isIntersecting;
        if (isVisible && !wasVisible && !prefersReducedMotion) {
          last = performance.now();
          frameId = requestAnimationFrame(loop);
        }
      },
      { threshold: 0.05 },
    );

    resize();
    observer.observe(canvas);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', resize);

    if (!prefersReducedMotion) {
      frameId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="methodology-particle-canvas"
      aria-hidden="true"
      className="h-[220px] w-full cursor-crosshair sm:h-[260px]"
    />
  );
}
