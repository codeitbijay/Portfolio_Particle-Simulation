import { useEffect, useRef } from 'react';
import { PROFESSIONAL_DOMAINS } from '../data/portfolioData';
import { computeNetworkEdges, type NetworkNode } from '../utils/particleMath';

interface DomainNetworkProps {
  activeDomainId: string;
  onSelectDomain: (id: string) => void;
}

interface SimNode extends NetworkNode {
  label: string;
  domainId?: string;
  baseX: number;
  baseY: number;
  phase: number;
}

interface SwarmParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  speed: number;
  size: number;
  isViolet: boolean;
}

export function DomainNetwork({ activeDomainId, onSelectDomain }: DomainNetworkProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeIdRef = useRef(activeDomainId);
  const onSelectRef = useRef(onSelectDomain);

  activeIdRef.current = activeDomainId;
  onSelectRef.current = onSelectDomain;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = canvas.clientWidth || 560;
    let height = canvas.clientHeight || 440;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const nodes: SimNode[] = [];
    const swarm: SwarmParticle[] = [];
    const pointer = { x: -999, y: -999, active: false };
    let hoveredDomainId: string | null = null;
    let lastActiveId = activeIdRef.current;
    let frameId = 0;
    let isVisible = true;
    let elapsed = 0;

    const initNodes = () => {
      nodes.length = 0;
      swarm.length = 0;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const orbitX = Math.min(width * 0.34, 210);
      const orbitY = Math.min(height * 0.34, 155);

      // Central Performance Core node
      nodes.push({
        id: 'core',
        label: 'Performance Core',
        x: cx,
        y: cy,
        baseX: cx,
        baseY: cy,
        vx: 0,
        vy: 0,
        radius: 15,
        isCentral: true,
        phase: 0,
      });

      // 6 Primary domain nodes orbiting the central core
      PROFESSIONAL_DOMAINS.forEach((domain, idx) => {
        const angle = (idx / PROFESSIONAL_DOMAINS.length) * Math.PI * 2 - Math.PI / 2;
        const bx = cx + Math.cos(angle) * orbitX;
        const by = cy + Math.sin(angle) * orbitY;
        nodes.push({
          id: domain.id,
          domainId: domain.id,
          label: domain.shortLabel,
          x: bx,
          y: by,
          baseX: bx,
          baseY: by,
          vx: 0,
          vy: 0,
          radius: 9,
          phase: idx * 1.15,
        });
      });

      // 18 Organic ambient satellite nodes forming a living network system
      const satelliteCount = width < 480 ? 12 : 18;
      for (let i = 0; i < satelliteCount; i++) {
        const angle = (i / satelliteCount) * Math.PI * 2 + 0.3;
        const ring = i % 2 === 0 ? 0.62 : 1.18;
        const bx = cx + Math.cos(angle) * orbitX * ring;
        const by = cy + Math.sin(angle) * orbitY * ring;
        nodes.push({
          id: `sat-${i}`,
          label: '',
          x: bx,
          y: by,
          baseX: bx,
          baseY: by,
          vx: 0,
          vy: 0,
          radius: 2.6 + (i % 3) * 0.8,
          phase: i * 0.87,
        });
      }

      // 180 Reactive micro-particles creating luminous cloud morphs between domain switches (ref 01:04-01:08)
      const swarmCount = width < 480 ? 100 : 180;
      for (let i = 0; i < swarmCount; i++) {
        const a = (i / swarmCount) * Math.PI * 2 * 3.1;
        const r = 24 + ((i * 37) % 100) * 0.85;
        swarm.push({
          x: cx + Math.cos(a) * r,
          y: cy + Math.sin(a) * r,
          vx: 0,
          vy: 0,
          angle: a,
          radius: 18 + ((i * 29) % 72),
          speed: (i % 2 === 0 ? 1 : -1) * (0.45 + ((i * 19) % 10) * 0.08),
          size: i % 4 === 0 ? 2.1 : 1.35,
          isViolet: i % 3 !== 0,
        });
      }
    };

    const triggerSwarmBurst = () => {
      for (let i = 0; i < swarm.length; i++) {
        const p = swarm[i];
        const a = p.angle + (i % 7) * 0.9;
        const impulse = 190 + ((i * 43) % 210);
        p.vx += Math.cos(a) * impulse;
        p.vy += Math.sin(a) * impulse;
      }
    };

    const resize = () => {
      width = canvas.clientWidth || 560;
      height = canvas.clientHeight || 440;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initNodes();
      renderFrame(0.016);
    };

    const hitTestDomain = (x: number, y: number): string | null => {
      for (let i = 1; i <= PROFESSIONAL_DOMAINS.length; i++) {
        const n = nodes[i];
        if (!n || !n.domainId) continue;
        const dist = Math.hypot(x - n.x, y - n.y);
        if (dist <= 30) return n.domainId;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
      hoveredDomainId = hitTestDomain(pointer.x, pointer.y);
      canvas.style.cursor = hoveredDomainId ? 'pointer' : 'default';
    };

    const onPointerLeave = () => {
      pointer.active = false;
      hoveredDomainId = null;
      canvas.style.cursor = 'default';
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const hit = hitTestDomain(e.clientX - rect.left, e.clientY - rect.top);
      if (hit) {
        onSelectRef.current(hit);
      }
    };

    const renderFrame = (dt: number) => {
      elapsed += dt;
      ctx.clearRect(0, 0, width, height);

      const activeId = activeIdRef.current;
      if (activeId !== lastActiveId) {
        lastActiveId = activeId;
        if (!prefersReducedMotion) triggerSwarmBurst();
      }

      let activeNode: SimNode | undefined;
      const coreNode = nodes[0];

      // Update node positions organically
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.domainId === activeId) activeNode = n;

        const driftScale = n.isCentral ? 4 : n.domainId ? 11 : 18;
        const targetX = n.baseX + Math.cos(elapsed * 0.75 + n.phase) * driftScale;
        const targetY = n.baseY + Math.sin(elapsed * 0.65 + n.phase * 1.3) * driftScale;

        let fx = (targetX - n.x) * 4.5;
        let fy = (targetY - n.y) * 4.5;

        if (pointer.active) {
          const dx = n.x - pointer.x;
          const dy = n.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 130) {
            const strength = (1 - dist / 130) * (n.domainId ? 140 : 280);
            const sign = n.domainId ? -0.45 : 1;
            fx += (dx / dist) * strength * sign;
            fy += (dy / dist) * strength * sign;
          }
        }

        n.vx = (n.vx + fx * dt) * 0.86;
        n.vy = (n.vy + fy * dt) * 0.86;
        n.x += n.vx * dt;
        n.y += n.vy * dt;
      }

      // Update & draw swirling micro-particle cloud coalescing between core & active domain
      const focusX = activeNode ? activeNode.x * 0.68 + (coreNode?.x ?? width * 0.5) * 0.32 : width * 0.5;
      const focusY = activeNode ? activeNode.y * 0.68 + (coreNode?.y ?? height * 0.5) * 0.32 : height * 0.5;
      const damp = Math.exp(-5.2 * dt);

      for (let i = 0; i < swarm.length; i++) {
        const p = swarm[i];
        p.angle += p.speed * dt;
        const tx = focusX + Math.cos(p.angle) * p.radius * 1.35;
        const ty = focusY + Math.sin(p.angle * 1.15) * p.radius;

        let ax = (tx - p.x) * 14;
        let ay = (ty - p.y) * 14;

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 95 * 95) {
            const dist = Math.sqrt(distSq);
            const push = Math.pow(1 - dist / 95, 1.5) * 900;
            ax += (dx / dist) * push;
            ay += (dy / dist) * push;
          }
        }

        p.vx = (p.vx + ax * dt) * damp;
        p.vy = (p.vy + ay * dt) * damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const speedNorm = Math.min(1, Math.hypot(p.vx, p.vy) / 260);
        const alpha = p.isViolet ? 0.24 + speedNorm * 0.55 : 0.16 + speedNorm * 0.35;
        ctx.fillStyle = p.isViolet
          ? `rgba(99, 91, 255, ${alpha.toFixed(2)})`
          : `rgba(24, 24, 27, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + speedNorm * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Compute dynamic distance edges
      const maxEdgeDist = Math.min(width, height) * 0.44;
      const edges = computeNetworkEdges(nodes, maxEdgeDist);

      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const a = nodes[e.fromIndex];
        const b = nodes[e.toIndex];
        const involvesActive =
          a.domainId === activeId || b.domainId === activeId || a.isCentral || b.isCentral;

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        if (a.domainId === activeId || b.domainId === activeId) {
          ctx.strokeStyle = `rgba(99, 91, 255, ${Math.min(0.85, e.opacity * 0.95)})`;
          ctx.lineWidth = 1.65;
        } else if (involvesActive) {
          ctx.strokeStyle = `rgba(17, 17, 22, ${e.opacity * 0.24})`;
          ctx.lineWidth = 1.0;
        } else {
          ctx.strokeStyle = `rgba(17, 17, 22, ${e.opacity * 0.13})`;
          ctx.lineWidth = 0.8;
        }
        ctx.stroke();
      }

      // Draw nodes and crisp labels
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const isActive = n.domainId === activeId;
        const isHovered = n.domainId === hoveredDomainId;

        if (n.isCentral) {
          const pulse = 1 + Math.sin(elapsed * 2.1) * 0.14;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius * 2.1 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(99, 91, 255, 0.12)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
          ctx.fillStyle = '#08080a';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(n.x, n.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#635bff';
          ctx.fill();

          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#08080a';
          ctx.textAlign = 'center';
          ctx.fillText('BIJAY CORE', n.x, n.y + n.radius + 17);
        } else if (n.domainId) {
          const drawRadius = isActive ? n.radius + 3.5 : isHovered ? n.radius + 1.8 : n.radius;

          if (isActive || isHovered) {
            ctx.beginPath();
            ctx.arc(n.x, n.y, drawRadius + 10, 0, Math.PI * 2);
            ctx.fillStyle = isActive ? 'rgba(99, 91, 255, 0.16)' : 'rgba(99, 91, 255, 0.08)';
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(n.x, n.y, drawRadius, 0, Math.PI * 2);
          ctx.fillStyle = isActive ? '#635bff' : '#f5f5f3';
          ctx.fill();
          ctx.lineWidth = isActive ? 2 : 1.5;
          ctx.strokeStyle = isActive ? '#635bff' : '#18181b';
          ctx.stroke();

          ctx.font = `${isActive ? '700' : '500'} 12px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = isActive ? '#4f46e5' : '#18181b';
          ctx.textAlign = 'center';
          const labelY = n.y < height * 0.5 ? n.y - drawRadius - 10 : n.y + drawRadius + 18;
          ctx.fillText(n.label, n.x, labelY);
        } else {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(24, 24, 27, 0.25)';
          ctx.fill();
        }
      }
    };

    let lastTs = performance.now();
    const loop = (now: number) => {
      if (!isVisible) return;
      const dt = Math.min(Math.max((now - lastTs) * 0.001, 0.008), 0.04);
      lastTs = now;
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
          lastTs = performance.now();
          frameId = requestAnimationFrame(loop);
        }
      },
      { threshold: 0.05 },
    );

    resize();
    observer.observe(canvas);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onClick);
    window.addEventListener('resize', resize);

    if (!prefersReducedMotion) {
      frameId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative h-[360px] w-full sm:h-[420px]">
      <canvas
        ref={canvasRef}
        data-testid="domain-network-canvas"
        aria-label="Interactive professional domains network visualization"
        className="h-full w-full"
      />
      <p className="pointer-events-none absolute bottom-2 left-0 text-xs text-zinc-500">
        Scroll to cycle domains · Move pointer to ripple particles
      </p>
    </div>
  );
}
