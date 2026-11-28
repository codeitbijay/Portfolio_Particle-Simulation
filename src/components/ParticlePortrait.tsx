import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ASSETS, PROFILE } from '../data/portfolioData';
import {
  computeIntroPhaseState,
  computeScrollMorphState,
  computeStudioPortraitAlpha,
  type IntroPhaseState,
} from '../utils/particleMath';

interface ParticlePortraitProps {
  scrollProgressRef: React.MutableRefObject<number>;
  onIntroFrame?: (state: IntroPhaseState) => void;
  className?: string;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface RibbonSampleResult {
  targets: Float32Array;
  accents: Float32Array;
  ribbonSpan: number;
}

/**
 * Samples a modern geometric ("Outfit") repeating name tile ("Bijay Pal ·") onto an
 * offscreen canvas and tiles it symmetrically across the viewport width so the particle
 * ribbon spans edge-to-edge and loops continuously without gaps or seams.
 */
function sampleRepeatingNameRibbon(
  totalCount: number,
  viewWorldW: number,
  isMobile: boolean,
): RibbonSampleResult {
  const targets = new Float32Array(totalCount * 3);
  const accents = new Float32Array(totalCount);
  const label = PROFILE.name;
  const fontSize = 186;
  const tracking = 5;
  const fontSpec = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`;

  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) return { targets, accents, ribbonSpan: Math.max(viewWorldW * 1.6, 12) };
  measureCtx.font = fontSpec;

  const chars = Array.from(label);
  const charWidths = chars.map((ch) => measureCtx.measureText(ch).width);
  const textW =
    charWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, chars.length - 1) * tracking;
  const sepGap = Math.round(fontSize * 0.72);
  const tilePxW = Math.max(Math.ceil(textW + sepGap), 640);
  const tilePxH = Math.round(fontSize * 1.32);

  const canvas = document.createElement('canvas');
  canvas.width = tilePxW;
  canvas.height = tilePxH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { targets, accents, ribbonSpan: Math.max(viewWorldW * 1.6, 12) };

  ctx.clearRect(0, 0, tilePxW, tilePxH);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec;

  let cursorX = Math.round(sepGap * 0.14);
  const baselineY = tilePxH * 0.52;
  for (let idx = 0; idx < chars.length; idx++) {
    ctx.fillText(chars[idx], cursorX, baselineY);
    cursorX += charWidths[idx] + tracking;
  }

  // Crisp geometric violet-accent separator dot between repeated names
  const dotCenterX = cursorX + sepGap * 0.36;
  const dotRadius = fontSize * 0.082;
  ctx.beginPath();
  ctx.arc(dotCenterX, baselineY, dotRadius, 0, Math.PI * 2);
  ctx.fill();

  const pixels = ctx.getImageData(0, 0, tilePxW, tilePxH).data;
  const hits: Array<[number, number, number]> = [];
  const accentBoundaryX = cursorX + sepGap * 0.12;

  for (let y = 0; y < tilePxH; y += 2) {
    for (let x = 0; x < tilePxW; x += 2) {
      const a = pixels[(y * tilePxW + x) * 4 + 3];
      if (a > 135) {
        const isDot = x >= accentBoundaryX ? 1 : 0;
        hits.push([x / tilePxW, 0.5 - y / tilePxH, isDot]);
      }
    }
  }

  if (hits.length === 0) {
    return { targets, accents, ribbonSpan: Math.max(viewWorldW * 1.6, 12) };
  }

  const tileAspect = tilePxW / tilePxH;
  // Scale tile so ~1.7-2 full repeating copies fill the viewport width edge-to-edge
  const desiredTileW = isMobile ? Math.min(viewWorldW * 0.98, 4.2) : Math.min(viewWorldW * 0.62, 5.55);
  const ribbonWorldH = Math.min(isMobile ? 0.96 : 1.48, desiredTileW / tileAspect);
  const tileWorldW = ribbonWorldH * tileAspect;

  const numTiles = Math.max(3, Math.ceil((viewWorldW * 1.85) / tileWorldW));
  const ribbonSpan = numTiles * tileWorldW;
  const halfSpan = ribbonSpan * 0.5;
  // Sit in upper-middle band so 01. About glides directly underneath with zero empty gap
  const ribbonCenterY = isMobile ? 0.38 : 0.58;

  // Reserve 2.5% subtle atmospheric dust; 97.5% forms dense crisp repeating letterforms
  const glyphCount = Math.floor(totalCount * 0.975);
  const goldenRatio = 0.61803398875;

  for (let i = 0; i < totalCount; i++) {
    const i3 = i * 3;
    if (i < glyphCount) {
      const tileIdx = i % numTiles;
      const localIdx = Math.floor(i / numTiles);
      const pickIdx = Math.floor((((localIdx + tileIdx * 0.317) * goldenRatio) % 1) * hits.length);
      const pick = hits[pickIdx];
      const jitterX = Math.sin(i * 17.13) * 0.0035;
      const jitterY = Math.cos(i * 29.71) * 0.0035;

      const worldX = -halfSpan + (tileIdx + pick[0]) * tileWorldW + jitterX;
      targets[i3] = worldX;
      targets[i3 + 1] = ribbonCenterY + pick[1] * ribbonWorldH + jitterY;
      targets[i3 + 2] = Math.sin(i * 11.3) * 0.035;
      accents[i] = pick[2];
    } else {
      const s1 = Math.abs(Math.sin(i * 19.19 + 1.3) * 43758.5453) % 1;
      const s2 = Math.abs(Math.sin(i * 41.73 + 2.7) * 29173.1234) % 1;
      targets[i3] = (s1 - 0.5) * ribbonSpan;
      targets[i3 + 1] = ribbonCenterY + (s2 - 0.5) * ribbonWorldH * 2.6;
      targets[i3 + 2] = Math.sin(i * 7.7) * 0.32;
      accents[i] = s1 > 0.62 ? 1 : 0;
    }
  }

  return { targets, accents, ribbonSpan };
}

/**
 * Generates a single canonical borderless, transparent-background studio cutout canvas
 * of Bijay's portrait so both the hover-reveal photo and the Three.js particle field
 * share the exact same pixel-accurate alpha matte across every viewport and reload.
 */
function buildCutoutPortraitCanvas(img: HTMLImageElement): {
  canvas: HTMLCanvasElement | null;
  dataUrl: string;
} {
  const maxW = 560;
  const w = Math.min(img.naturalWidth || maxW, maxW);
  const h = Math.round(w * ((img.naturalHeight || 720) / Math.max(img.naturalWidth || 560, 1)));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { canvas: null, dataUrl: ASSETS.portrait };

  ctx.drawImage(img, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h);
  const data = frame.data;
  const alphaMatte = computeStudioPortraitAlpha(data, w, h);

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    // Softly dissolve bottom blazer hem into #08080a so there is zero horizontal cut border
    const bottomFade = ny > 0.85 ? Math.max(0, 1 - (ny - 0.85) / 0.15) : 1;
    // Softly dissolve outer lower side edges of the cropped frame so no side edge ever shows
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const sideFade =
        nx < 0.03 ? nx / 0.03 : nx > 0.97 ? (1 - nx) / 0.03 : 1;
      const idx = y * w + x;
      const p4 = idx * 4;
      const finalAlpha = Math.round(alphaMatte[idx] * bottomFade * sideFade);
      data[p4 + 3] = finalAlpha;
    }
  }

  ctx.putImageData(frame, 0, 0);
  return { canvas: c, dataUrl: c.toDataURL('image/png') };
}

export function ParticlePortrait({
  scrollProgressRef,
  onIntroFrame,
  className = '',
}: ParticlePortraitProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const revealWrapperRef = useRef<HTMLDivElement | null>(null);
  const revealImgRef = useRef<HTMLImageElement | null>(null);
  const onIntroFrameRef = useRef(onIntroFrame);
  onIntroFrameRef.current = onIntroFrame;
  const [cutoutUrl, setCutoutUrl] = useState<string>('');
  const [fallbackMode, setFallbackMode] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const mount = webglMountRef.current;
    if (!container || !mount) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const urlAutostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    const skipIntro = prefersReducedMotion || urlAutostart;
    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onIntroFrameRef.current?.(computeIntroPhaseState(4.0));
      setFallbackMode(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'particle-portrait-canvas');
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1),
      0.1,
      100,
    );
    camera.position.set(0, 0, 7.6);

    let disposed = false;
    let isVisible = true;
    let frameId = 0;
    let pointsMesh: THREE.Points | null = null;
    let geometry: THREE.BufferGeometry | null = null;
    let material: THREE.ShaderMaterial | null = null;

    // Portrait layout geometry in world units (dynamically sized for zero overlap on desktop & mobile)
    let portraitAspect = 1.333;
    let portraitScaleW = 3.05;
    let portraitScaleH = portraitScaleW * portraitAspect;
    let portraitOffsetX = -0.32;
    let portraitOffsetY = -0.14;

    const computePortraitPlacement = (viewW: number, viewH: number, aspectRatio: number) => {
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
      const halfW = halfH * (viewW / Math.max(viewH, 1));
      if (viewW < 1024) {
        // Mobile & tablet: sit cleanly in the upper-middle band ABOVE headline & clock
        const maxH = halfH * 0.94;
        const maxW = halfW * 1.44;
        const wFromH = maxH / aspectRatio;
        portraitScaleW = Math.min(maxW, wFromH, 2.25);
        portraitScaleH = portraitScaleW * aspectRatio;
        portraitOffsetX = 0;
        portraitOffsetY = halfH * 0.28;
      } else {
        // Desktop: sit cleanly in center-left lane BETWEEN left clock (0..22%) and right headline (67..97%)
        portraitScaleW = Math.min(3.15, halfW * 0.68);
        portraitScaleH = portraitScaleW * aspectRatio;
        portraitOffsetX = -halfW * 0.085;
        portraitOffsetY = -0.14;
      }
    };
    computePortraitPlacement(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
      portraitAspect,
    );

    // Flat typed arrays for zero-GC animation loop
    let count = 0;
    let posArr: Float32Array = new Float32Array(0);
    let introScatterArr: Float32Array = new Float32Array(0);
    let portraitTargetArr: Float32Array = new Float32Array(0);
    let portraitNormArr: Float32Array = new Float32Array(0);
    let nameTargetArr: Float32Array = new Float32Array(0);
    let nameAccentArr: Float32Array = new Float32Array(0);
    let ribbonSpan = 14;
    let burstArr: Float32Array = new Float32Array(0);
    let seedArr: Float32Array = new Float32Array(0);
    let isAmbientArr: Uint8Array = new Uint8Array(0);

    // Pointer & smooth reveal lens state
    const pointer = {
      x: 99,
      y: 99,
      clientX: 0,
      clientY: 0,
      localX: 0,
      localY: 0,
      nx: 0,
      ny: 0,
      active: false,
      overPortrait: false,
    };
    let revealRadiusPx = 0;
    let smoothRevealX = 0;
    let smoothRevealY = 0;
    let smoothScroll = 0;
    let elapsed = 0;
    let introElapsed = skipIntro ? 4.0 : 0.0;
    let lastTime = performance.now();

    // Scratch vectors allocated once outside loop
    const _tl = new THREE.Vector3();
    const _br = new THREE.Vector3();

    const syncRevealImageBounds = () => {
      const imgEl = revealImgRef.current;
      if (!imgEl || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;

      camera.updateMatrixWorld();
      _tl.set(portraitOffsetX - portraitScaleW * 0.5, portraitOffsetY + portraitScaleH * 0.5, 0);
      _br.set(portraitOffsetX + portraitScaleW * 0.5, portraitOffsetY - portraitScaleH * 0.5, 0);
      _tl.project(camera);
      _br.project(camera);

      const left = ((_tl.x + 1) * 0.5) * w;
      const right = ((_br.x + 1) * 0.5) * w;
      const top = ((1 - _tl.y) * 0.5) * h;
      const bottom = ((1 - _br.y) * 0.5) * h;

      imgEl.style.left = `${left}px`;
      imgEl.style.top = `${top}px`;
      imgEl.style.width = `${Math.max(1, right - left)}px`;
      imgEl.style.height = `${Math.max(1, bottom - top)}px`;
    };

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const insideBox = localX >= 0 && localX <= rect.width && localY >= 0 && localY <= rect.height;

      if (!insideBox) {
        pointer.active = false;
        pointer.overPortrait = false;
        return;
      }

      const nx = (localX / rect.width) * 2 - 1;
      const ny = -((localY / rect.height) * 2 - 1);
      pointer.clientX = clientX;
      pointer.clientY = clientY;
      pointer.localX = localX;
      pointer.localY = localY;
      pointer.nx = nx;
      pointer.ny = ny;

      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
      const halfW = halfH * camera.aspect;
      pointer.x = nx * halfW;
      pointer.y = ny * halfH;
      pointer.active = true;

      // Check whether pointer is near Bijay's portrait region
      const dx = (pointer.x - portraitOffsetX) / (portraitScaleW * 0.58);
      const dy = (pointer.y - portraitOffsetY) / (portraitScaleH * 0.58);
      pointer.overPortrait = dx * dx + dy * dy < 1.25;
      if (revealRadiusPx < 2) {
        smoothRevealX = localX;
        smoothRevealY = localY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('button, a, input, textarea, [data-no-portrait-reveal]')) {
        pointer.active = false;
        pointer.overPortrait = false;
        return;
      }
      updatePointerFromClient(e.clientX, e.clientY);
    };
    const onPointerLeave = () => {
      pointer.active = false;
      pointer.overPortrait = false;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updatePointerFromClient(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (material) {
        material.uniforms.uPixelRatio.value = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
      }

      computePortraitPlacement(w, h, portraitAspect);
      // Re-project portrait particle targets cleanly when switching between desktop and mobile sizes
      if (count > 0 && portraitNormArr.length === count * 3) {
        for (let i = 0; i < count; i++) {
          if (isAmbientArr[i] === 1) continue;
          const i3 = i * 3;
          portraitTargetArr[i3] = portraitNormArr[i3] * portraitScaleW + portraitOffsetX;
          portraitTargetArr[i3 + 1] = portraitNormArr[i3 + 1] * portraitScaleH + portraitOffsetY;
        }
      }
      syncRevealImageBounds();
      if (pointsMesh) {
        renderer.render(scene, camera);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('resize', onResize);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const wasVisible = isVisible;
        isVisible = entry.isIntersecting;
        if (isVisible && !wasVisible && !disposed && pointsMesh) {
          lastTime = performance.now();
          scheduleNext();
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(container);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed || !isVisible) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    };

    const scheduleNext = () => {
      if (disposed || !isVisible) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed || !pointsMesh || !geometry || !material) return;
      const now = performance.now();
      const rawDt = (now - lastTime) * 0.001;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.008), 0.16);
      elapsed += dt;

      // Never trap a user who scrolls immediately; otherwise advance balanced wall-clock intro
      if (scrollProgressRef.current > 0.02 && introElapsed < 3.0) {
        introElapsed = 3.0;
      } else if (introElapsed < 4.0) {
        introElapsed += dt;
      }

      const intro = computeIntroPhaseState(introElapsed);
      container.setAttribute('data-intro-phase', intro.phase);
      onIntroFrameRef.current?.(intro);

      // Frame-rate-independent scroll smoothing so morph settles identically on 60fps GPU & software WebGL
      smoothScroll = THREE.MathUtils.damp(smoothScroll, scrollProgressRef.current, 11.0, dt);
      const morph = computeScrollMorphState(smoothScroll);

      // Underlying real photo radial spotlight reveal (active only once portrait has settled)
      const introAllowsReveal = intro.portraitForm > 0.92;
      const wantReveal =
        introAllowsReveal && pointer.active && pointer.overPortrait && morph.photoRevealAllowed > 0.05;
      const targetRadius = wantReveal ? (isMobile ? 108 : 172) : 0;
      const lerpFactor = 1 - Math.exp(-14 * dt);
      revealRadiusPx += (targetRadius - revealRadiusPx) * lerpFactor;
      smoothRevealX += (pointer.localX - smoothRevealX) * (1 - Math.exp(-18 * dt));
      smoothRevealY += (pointer.localY - smoothRevealY) * (1 - Math.exp(-18 * dt));

      const revealWrap = revealWrapperRef.current;
      if (revealWrap) {
        const effectiveOpacity = morph.photoRevealAllowed * (revealRadiusPx > 1.5 ? 1 : 0);
        revealWrap.style.opacity = effectiveOpacity.toFixed(3);
        revealWrap.setAttribute('data-reveal-active', wantReveal ? 'true' : 'false');
        revealWrap.setAttribute('data-morph-phase', morph.nameMorph > 0.55 ? 'name' : 'portrait');
        if (revealRadiusPx > 1.5 && morph.photoRevealAllowed > 0.01) {
          const r = revealRadiusPx.toFixed(1);
          const maskGrad = `radial-gradient(circle ${r}px at ${smoothRevealX.toFixed(1)}px ${smoothRevealY.toFixed(1)}px, rgba(0,0,0,1) 0%, rgba(0,0,0,0.96) 62%, rgba(0,0,0,0) 100%)`;
          revealWrap.style.maskImage = maskGrad;
          revealWrap.style.webkitMaskImage = maskGrad;
        } else {
          revealWrap.style.maskImage = 'radial-gradient(circle 0px at 50% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 100%)';
          revealWrap.style.webkitMaskImage =
            'radial-gradient(circle 0px at 50% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 100%)';
        }
      }

      // Keep camera steady during hover reveal so photo and particles align 1:1 to the millimeter
      const parallaxScale = (1 - morph.nameMorph * 0.75) * intro.portraitForm;
      const targetCamX =
        pointer.active && !pointer.overPortrait ? pointer.nx * 0.14 * parallaxScale : 0;
      const targetCamY =
        pointer.active && !pointer.overPortrait ? pointer.ny * 0.08 * parallaxScale : 0;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 5.5, dt);
      camera.lookAt(0, 0, 0);
      if (Math.abs(camera.position.x) > 0.002 || Math.abs(camera.position.y) > 0.002) {
        syncRevealImageBounds();
      }

      const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
      const repRadius = isMobile ? 0.98 : 1.32;
      const repRadiusSq = repRadius * repRadius;
      const maxPush = morph.nameMorph > 0.45 ? 0.72 : 0.74;

      // Balanced frame-rate-independent convergence: organic glide during intro, crisp lock right on cue
      const followRate =
        intro.phase === 'loading'
          ? 4.6
          : intro.phase === 'coalescing'
            ? 9.2
            : morph.nameMorph > 0.35
              ? 13.5
              : 12.0;
      const followAlpha = 1 - Math.exp(-followRate * dt);
      const ambientAlpha = 1 - Math.exp(-4.2 * dt);

      // Continuous horizontal marquee advance for the repeating edge-to-edge particle name ribbon
      const marqueeWeight = THREE.MathUtils.smoothstep(morph.nameMorph, 0.36, 0.72);
      const marqueeStep = prefersReducedMotion ? 0 : dt * (isMobile ? 0.48 : 0.68) * marqueeWeight;
      const halfSpan = ribbonSpan * 0.5;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const seed = seedArr[i];
        const ambient = isAmbientArr[i] === 1;

        // Advance repeating ribbon tile coordinate & wrap cleanly off-screen (zero cross-screen streaks)
        if (marqueeStep > 0) {
          let nxRibbon = nameTargetArr[i3] - marqueeStep;
          if (nxRibbon < -halfSpan) {
            nxRibbon += ribbonSpan;
            if (morph.nameMorph > 0.38) {
              posArr[i3] += ribbonSpan;
            }
          }
          nameTargetArr[i3] = nxRibbon;
        }

        const ptx = portraitTargetArr[i3];
        const pty = portraitTargetArr[i3 + 1];
        const ptz = portraitTargetArr[i3 + 2];

        const ntx = nameTargetArr[i3];
        const nty = nameTargetArr[i3 + 1];
        const ntz = nameTargetArr[i3 + 2];

        let targetX: number;
        let targetY: number;
        let targetZ: number;

        if (intro.scatterAmount > 0.001 && morph.nameMorph < 0.02) {
          // Unified Intro: wide cosmic scatter -> organic staggered inward swirl into Bijay's portrait
          const staggerStart = seed * 0.22;
          const localForm = THREE.MathUtils.clamp(
            (intro.portraitForm - staggerStart) / Math.max(1 - staggerStart, 0.001),
            0,
            1,
          );
          const easedForm = localForm * localForm * (3 - 2 * localForm);
          const localScatter = 1 - easedForm;

          const sx = introScatterArr[i3];
          const sy = introScatterArr[i3 + 1];
          const sz = introScatterArr[i3 + 2];

          // Gentle cosmic orbital drift while scattered + subtle spiral arc while converging
          const orbit = elapsed * (0.18 + seed * 0.14);
          const driftX = Math.sin(orbit + seed * 12.566) * 0.22 * localScatter;
          const driftY = Math.cos(orbit * 0.85 + seed * 9.424) * 0.16 * localScatter;
          const swirlArc = Math.sin(easedForm * Math.PI) * 0.42 * (seed - 0.5);

          const baseX = THREE.MathUtils.lerp(sx + driftX, ptx, easedForm);
          const baseY = THREE.MathUtils.lerp(sy + driftY, pty, easedForm);
          const baseZ = THREE.MathUtils.lerp(sz, ptz, easedForm);

          targetX = baseX - (baseY - portraitOffsetY) * swirlArc;
          targetY = baseY + (baseX - portraitOffsetX) * swirlArc * 0.65;
          targetZ = baseZ + Math.sin(easedForm * Math.PI) * (seed - 0.5) * 0.8;
        } else {
          // Scroll Choreography: Portrait -> Cosmic Dispersion Burst -> Repeating "Bijay Pal ·" Ribbon
          const burst = morph.burstFactor;
          const swirlAngle = burst * 1.45 * (seed - 0.5);
          const bx = burstArr[i3] * burst;
          const by = burstArr[i3 + 1] * burst;
          const bz = burstArr[i3 + 2] * burst;

          targetX = THREE.MathUtils.lerp(ptx, ntx, morph.nameMorph) + bx * Math.cos(swirlAngle);
          targetY = THREE.MathUtils.lerp(pty, nty, morph.nameMorph) + by;
          targetZ = THREE.MathUtils.lerp(ptz, ntz, morph.nameMorph) + bz;

          // Subtle living micro-drift (tightened in name mode so modern Outfit letterforms stay razor-sharp)
          if (!prefersReducedMotion) {
            const driftAmp =
              ambient && morph.nameMorph < 0.25 ? 0.16 : morph.nameMorph > 0.55 ? 0.004 : 0.015;
            targetX += Math.sin(elapsed * 0.95 + seed * 12.566) * driftAmp;
            targetY += Math.cos(elapsed * 0.78 + seed * 9.424) * driftAmp;
            targetZ += Math.sin(elapsed * 0.65 + seed * 6.283) * (driftAmp * 0.6);
          }
        }

        // Elastic pointer parting: opens clean hover lens over Bijay's face OR ripples repeating name letters
        if (pointer.active && intro.portraitForm > 0.65) {
          const dx = targetX - pointer.x;
          const dy = targetY - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.00001 && distSq < repRadiusSq) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / repRadius;
            const push = Math.pow(falloff, 0.78) * maxPush;
            const nx = dx / dist;
            const ny = dy / dist;
            const swirl = (seed - 0.5) * 0.16 * falloff;
            targetX += (nx - ny * swirl) * push;
            targetY += (ny + nx * swirl) * push;
            targetZ += falloff * 0.55;
          }
        }

        const alpha = ambient && morph.nameMorph < 0.25 ? ambientAlpha : followAlpha;
        posArr[i3] += (targetX - posArr[i3]) * alpha;
        posArr[i3 + 1] += (targetY - posArr[i3 + 1]) * alpha;
        posArr[i3 + 2] += (targetZ - posArr[i3 + 2]) * alpha;
      }

      posAttr.needsUpdate = true;
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uLightMode.value = morph.lightTransition;
      material.uniforms.uNameMorph.value = morph.nameMorph;
      material.uniforms.uIntroScatter.value = intro.scatterAmount;
      material.uniforms.uPointerWorld.value.set(pointer.x, pointer.y);
      material.uniforms.uRevealWindow.value = wantReveal ? 1.0 : 0.0;

      renderer.render(scene, camera);
      scheduleNext();
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;

      // 1. Build single canonical borderless studio cutout shared by both hover photo & particles
      const cutout = buildCutoutPortraitCanvas(img);
      setCutoutUrl(cutout.dataUrl);

      // 2. Sample portrait pixels directly from the canonical cutout canvas for guaranteed 1:1 alignment
      const sampleW = isMobile ? 148 : 232;
      const sampleH = Math.round(sampleW * (img.naturalHeight / Math.max(img.naturalWidth, 1)));
      portraitAspect = sampleH / sampleW;
      computePortraitPlacement(
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
        portraitAspect,
      );

      const offscreen = document.createElement('canvas');
      offscreen.width = sampleW;
      offscreen.height = sampleH;
      const ctx = offscreen.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setFallbackMode(true);
        return;
      }

      ctx.clearRect(0, 0, sampleW, sampleH);
      ctx.drawImage(cutout.canvas ?? img, 0, 0, sampleW, sampleH);
      const imageData = ctx.getImageData(0, 0, sampleW, sampleH).data;

      // Precompute luminance grid so we can accentuate crisp facial feature contours (eyes, glasses, collar)
      const lumGrid = new Float32Array(sampleW * sampleH);
      for (let i = 0; i < sampleW * sampleH; i++) {
        const p4 = i * 4;
        lumGrid[i] = (0.299 * imageData[p4] + 0.587 * imageData[p4 + 1] + 0.114 * imageData[p4 + 2]) / 255;
      }

      const portraitPts: Array<{
        normX: number;
        normY: number;
        tx: number;
        ty: number;
        tz: number;
        size: number;
        r: number;
        g: number;
        b: number;
        alpha: number;
        ambient: boolean;
      }> = [];

      for (let py = 0; py < sampleH; py++) {
        const ny = py / sampleH;
        const bottomFade = ny > 0.87 ? Math.max(0, 1 - (ny - 0.87) / 0.13) : 1;
        for (let px = 0; px < sampleW; px++) {
          const idx = py * sampleW + px;
          const p4 = idx * 4;
          const matteA = imageData[p4 + 3];
          if (matteA < 140) continue;

          const nx = px / sampleW;
          const r = imageData[p4];
          const g = imageData[p4 + 1];
          const b = imageData[p4 + 2];
          const lum = lumGrid[idx];

          // Local gradient for razor-sharp glasses rims, eyes, eyebrows, lips, and lapel folds
          const lumL = px > 0 ? lumGrid[idx - 1] : lum;
          const lumR = px < sampleW - 1 ? lumGrid[idx + 1] : lum;
          const lumU = py > 0 ? lumGrid[idx - sampleW] : lum;
          const lumD = py < sampleH - 1 ? lumGrid[idx + sampleW] : lum;
          const edgeMag = Math.min(1, (Math.abs(lumR - lumL) + Math.abs(lumD - lumU)) * 2.8);

          const inFace = ny > 0.19 && ny < 0.54 && nx > 0.28 && nx < 0.66;
          const inHair = ny > 0.11 && ny < 0.35 && nx > 0.25 && nx < 0.65 && lum < 0.16;

          // Structured high-likeness sampling: near-continuous detail on face so Bijay is instantly recognizable untouched
          const hash = Math.abs(Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1;
          let keepProb: number;
          if (inFace) {
            keepProb = 0.84 + lum * 0.16 + edgeMag * 0.25;
          } else if (inHair) {
            keepProb = 0.72 + edgeMag * 0.28;
          } else {
            keepProb = (0.64 + lum * 0.34 + edgeMag * 0.25) * (0.45 + 0.55 * bottomFade);
          }
          if (hash > Math.min(0.99, keepProb)) continue;

          // Ultra-tight micro-jitter keeps eyes, glasses rims, nose, lips & collar razor-sharp
          const jAmt = inFace ? 0.0016 : 0.0032;
          const normX = nx - 0.5 + (hash - 0.5) * jAmt;
          const normY = 0.5 - ny + (((hash * 17) % 1) - 0.5) * jAmt;
          const tx = normX * portraitScaleW + portraitOffsetX;
          const ty = normY * portraitScaleH + portraitOffsetY;
          const tz = (lum - 0.38) * 0.48 + (inFace ? 0.22 : 0);

          // Photographic S-curve shading: luminous highlights & midtones while preserving crisp dark eyes/brows/glasses
          const nr = r / 255;
          const ng = g / 255;
          const nb = b / 255;

          let cr: number;
          let cg: number;
          let cb: number;
          let ptSize: number;
          let ptAlpha: number;

          if (inHair) {
            // Crisp rim-lit charcoal-silver hair contour so styled hair silhouette reads clearly on #08080a
            const hairShade = 0.3 + lum * 1.5 + edgeMag * 0.35;
            cr = Math.min(0.68, hairShade * 0.92);
            cg = Math.min(0.7, hairShade * 0.95);
            cb = Math.min(0.78, hairShade * 1.06);
            ptSize = 1.55 + edgeMag * 0.65;
            ptAlpha = Math.min(0.9, 0.58 + edgeMag * 0.32);
          } else if (inFace) {
            // S-curve preserves genuine eye/eyebrow/glasses depth while lifting skin tones for vivid likeness
            const lifted = Math.min(1, Math.pow(lum, 0.72) * 1.18);
            const faceVal = lum < 0.28 ? lifted * 0.68 : lifted;
            cr = THREE.MathUtils.lerp(faceVal * 0.98, Math.min(1, nr * 1.15), 0.42);
            cg = THREE.MathUtils.lerp(faceVal * 0.97, Math.min(1, ng * 1.12), 0.42);
            cb = THREE.MathUtils.lerp(faceVal * 1.0, Math.min(1, nb * 1.1), 0.36);
            ptSize = 1.55 + faceVal * 1.35 + edgeMag * 0.3;
            ptAlpha = Math.min(0.98, 0.44 + faceVal * 0.54);
          } else {
            // Crisp white dress shirt + authentic warm terracotta blazer texture
            const chroma = Math.max(nr, ng, nb) - Math.min(nr, ng, nb);
            const isBlazer = chroma > 0.14 && lum < 0.72;
            const bodyVal = Math.min(1, Math.pow(lum, 0.74) * 1.18);
            if (isBlazer) {
              cr = THREE.MathUtils.lerp(bodyVal * 0.96, Math.min(1, nr * 1.18), 0.55);
              cg = THREE.MathUtils.lerp(bodyVal * 0.9, Math.min(1, ng * 1.08), 0.55);
              cb = THREE.MathUtils.lerp(bodyVal * 0.94, Math.min(1, nb * 1.08), 0.5);
              ptSize = 1.5 + bodyVal * 1.2;
              ptAlpha = Math.min(0.95, (0.5 + bodyVal * 0.45) * bottomFade);
            } else {
              // Crisp bright white shirt
              cr = Math.min(1, bodyVal * 0.98);
              cg = Math.min(1, bodyVal * 0.99);
              cb = Math.min(1, bodyVal * 1.0);
              ptSize = 1.55 + bodyVal * 1.25;
              ptAlpha = Math.min(0.98, (0.56 + bodyVal * 0.42) * bottomFade);
            }
          }

          // Smooth anti-aliased edge feathering directly from flood-fill matte
          const matteFactor = Math.min(1, (matteA - 155) / 100);
          ptAlpha *= 0.45 + 0.55 * matteFactor;

          portraitPts.push({
            normX,
            normY,
            tx,
            ty,
            tz,
            size: ptSize,
            r: cr,
            g: cg,
            b: cb,
            alpha: ptAlpha,
            ambient: false,
          });
        }
      }

      // Delicate surrounding ambient dust particles (kept well outside the portrait silhouette)
      const ambientCount = isMobile ? 160 : 380;
      for (let i = 0; i < ambientCount; i++) {
        const s1 = Math.abs(Math.sin(i * 19.19 + 1.3) * 43758.5453) % 1;
        const s2 = Math.abs(Math.sin(i * 41.73 + 2.7) * 29173.1234) % 1;
        const s3 = Math.abs(Math.sin(i * 73.11 + 5.1) * 18371.9182) % 1;
        const angle = s1 * Math.PI * 2;
        const dist = 2.45 + s2 * 3.8;
        const isViolet = s3 > 0.65;
        portraitPts.push({
          normX: 0,
          normY: 0,
          tx: Math.cos(angle) * dist * 1.5,
          ty: Math.sin(angle) * dist * 0.92,
          tz: (s3 - 0.5) * 2.6 - 0.8,
          size: 0.9 + s2 * 1.15,
          r: isViolet ? 0.5 : 0.72,
          g: isViolet ? 0.46 : 0.74,
          b: isViolet ? 1.0 : 0.82,
          alpha: 0.14 + s1 * 0.2,
          ambient: true,
        });
      }

      count = portraitPts.length;
      posArr = new Float32Array(count * 3);
      introScatterArr = new Float32Array(count * 3);
      portraitTargetArr = new Float32Array(count * 3);
      portraitNormArr = new Float32Array(count * 3);
      burstArr = new Float32Array(count * 3);
      seedArr = new Float32Array(count);
      isAmbientArr = new Uint8Array(count);

      // 3. Sample repeating edge-to-edge particle name ribbon ("Bijay Pal · Bijay Pal ·") in modern Outfit typeface
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
      const halfW = halfH * camera.aspect;
      const viewWorldW = halfW * 2;
      const initialRibbon = sampleRepeatingNameRibbon(count, viewWorldW, isMobile);
      nameTargetArr = initialRibbon.targets;
      nameAccentArr = initialRibbon.accents;
      ribbonSpan = initialRibbon.ribbonSpan;

      // Re-sample once Google Font ("Outfit") finishes loading for crisp geometric display glyphs
      if (document.fonts && typeof document.fonts.ready?.then === 'function') {
        document.fonts.ready.then(() => {
          if (!disposed && count > 0) {
            const refreshed = sampleRepeatingNameRibbon(count, viewWorldW, isMobile);
            nameTargetArr = refreshed.targets;
            nameAccentArr = refreshed.accents;
            ribbonSpan = refreshed.ribbonSpan;
            if (geometry) {
              const accAttr = geometry.getAttribute('aNameAccent') as THREE.BufferAttribute | undefined;
              if (accAttr) {
                (accAttr.array as Float32Array).set(nameAccentArr);
                accAttr.needsUpdate = true;
              }
            }
          }
        });
      }

      const colorArr = new Float32Array(count * 3);
      const sizeArr = new Float32Array(count);
      const alphaArr = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const pt = portraitPts[i];
        const i3 = i * 3;
        const seed = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
        const seed2 = Math.abs(Math.sin(i * 39.3468 + 11.135) * 28461.917) % 1;
        const seed3 = Math.abs(Math.sin(i * 73.156 + 2.718) * 19384.231) % 1;
        const burstAngle = seed * Math.PI * 2;
        const burstR = 1.65 + ((seed * 31.7) % 1) * 3.5;

        portraitTargetArr[i3] = pt.tx;
        portraitTargetArr[i3 + 1] = pt.ty;
        portraitTargetArr[i3 + 2] = pt.tz;

        portraitNormArr[i3] = pt.normX;
        portraitNormArr[i3 + 1] = pt.normY;
        portraitNormArr[i3 + 2] = pt.tz;

        // Wide full-viewport luminous scatter field for the unified intro environment
        const scatterAngle = seed * Math.PI * 2;
        const scatterRad = Math.sqrt(seed2) * 1.18 + 0.08;
        introScatterArr[i3] = Math.cos(scatterAngle) * scatterRad * halfW * 1.22;
        introScatterArr[i3 + 1] = Math.sin(scatterAngle) * scatterRad * halfH * 1.18;
        introScatterArr[i3 + 2] = (seed3 - 0.5) * 3.4 - 0.3;

        burstArr[i3] = Math.cos(burstAngle) * burstR * 1.5;
        burstArr[i3 + 1] = Math.sin(burstAngle) * burstR * 0.92;
        burstArr[i3 + 2] = (((seed * 17.3) % 1) - 0.5) * 3.8;

        if (skipIntro) {
          posArr[i3] = pt.tx;
          posArr[i3 + 1] = pt.ty;
          posArr[i3 + 2] = pt.tz;
        } else {
          posArr[i3] = introScatterArr[i3];
          posArr[i3 + 1] = introScatterArr[i3 + 1];
          posArr[i3 + 2] = introScatterArr[i3 + 2];
        }

        colorArr[i3] = pt.r;
        colorArr[i3 + 1] = pt.g;
        colorArr[i3 + 2] = pt.b;

        sizeArr[i] = pt.size;
        alphaArr[i] = pt.alpha;
        seedArr[i] = seed;
        isAmbientArr[i] = pt.ambient ? 1 : 0;
      }

      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(colorArr, 3));
      geometry.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
      geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphaArr, 1));
      geometry.setAttribute('aSeed', new THREE.BufferAttribute(seedArr, 1));
      geometry.setAttribute('aNameAccent', new THREE.BufferAttribute(nameAccentArr, 1));

      material = new THREE.ShaderMaterial({
        uniforms: {
          uPixelRatio: { value: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2) },
          uTime: { value: 0 },
          uLightMode: { value: 0 },
          uNameMorph: { value: 0 },
          uIntroScatter: { value: skipIntro ? 0 : 1 },
          uPointerWorld: { value: new THREE.Vector2(99, 99) },
          uRevealWindow: { value: 0 },
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aAlpha;
          attribute float aSeed;
          attribute float aNameAccent;

          uniform float uPixelRatio;
          uniform float uTime;
          uniform float uLightMode;
          uniform float uNameMorph;
          uniform float uIntroScatter;
          uniform vec2 uPointerWorld;
          uniform float uRevealWindow;

          varying vec3 vColor;
          varying float vAlpha;

          void main() {
            // Subtle luminous silver & violet starlight tint during wide intro scatter
            vec3 introDust = mix(vec3(0.76, 0.78, 0.88), vec3(0.55, 0.51, 1.0), step(0.78, aSeed));
            vec3 portraitColor = mix(aColor, introDust, uIntroScatter * 0.78);

            // Clean alabaster letters + crisp violet geometric separator dots in repeating ribbon
            vec3 darkName = mix(
              vec3(0.95, 0.96, 1.0),
              vec3(0.47, 0.43, 1.0),
              max(aNameAccent, step(0.91, aSeed) * 0.55)
            );
            vec3 lightName = mix(
              vec3(0.07, 0.07, 0.10),
              vec3(0.39, 0.36, 1.0),
              max(aNameAccent, step(0.92, aSeed) * 0.5)
            );
            vec3 darkModeColor = mix(portraitColor, darkName, uNameMorph);
            vColor = mix(darkModeColor, lightName, uLightMode);

            vec3 shiftedPos = position;

            // Softly open the inner hover lens so Bijay's real photo shines cleanly through parted particles
            float pDist = distance(shiftedPos.xy, uPointerWorld);
            float lensFade = mix(1.0, smoothstep(0.32, 1.05, pDist), uRevealWindow);

            float shimmer = 0.88 + 0.12 * sin(uTime * 1.9 + aSeed * 18.84);
            float introAlpha = mix(aAlpha, 0.34 + aSeed * 0.42, uIntroScatter);
            float baseAlpha = mix(introAlpha, 0.95, uNameMorph);
            vAlpha = baseAlpha * shimmer * lensFade;

            vec4 mvPosition = modelViewMatrix * vec4(shiftedPos, 1.0);
            float introSize = mix(aSize, 1.05 + aSeed * 1.05, uIntroScatter);
            float ptSize = mix(introSize, 1.78 + aSeed * 0.5 + aNameAccent * 0.35, uNameMorph);
            gl_PointSize = ptSize * uPixelRatio * (7.2 / max(-mvPosition.z, 1.5));
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vAlpha;

          void main() {
            vec2 uv = gl_PointCoord - vec2(0.5);
            float dist = length(uv);
            if (dist > 0.5) discard;
            float core = smoothstep(0.5, 0.08, dist);
            gl_FragColor = vec4(vColor, core * vAlpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });

      pointsMesh = new THREE.Points(geometry, material);
      pointsMesh.frustumCulled = false;
      scene.add(pointsMesh);

      syncRevealImageBounds();
      const initialIntro = computeIntroPhaseState(introElapsed);
      container.setAttribute('data-intro-phase', initialIntro.phase);
      onIntroFrameRef.current?.(initialIntro);
      renderer.render(scene, camera);
      setReady(true);
      lastTime = performance.now();
      scheduleNext();
    };

    img.onerror = () => {
      if (!disposed) {
        onIntroFrameRef.current?.(computeIntroPhaseState(4.0));
        setFallbackMode(true);
      }
    };
    img.src = ASSETS.portrait;

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      container.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('resize', onResize);
      geometry?.dispose();
      material?.dispose();
      renderer.dispose();
    };
  }, [scrollProgressRef]);

  if (fallbackMode) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden ${className}`}
        data-testid="particle-portrait-fallback"
      >
        <img
          src={ASSETS.portrait}
          alt="Bijay Pal portrait"
          referrerPolicy="no-referrer"
          className="h-[74vh] max-h-[680px] w-auto object-cover opacity-85 grayscale contrast-125"
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-ready={ready ? 'true' : 'false'}
      className={`relative h-full w-full overflow-hidden ${className}`}
    >
      {/* Underlying Real Portrait Layer — revealed cleanly only where particles part under mouse hover, vanishes on scroll */}
      <div
        ref={revealWrapperRef}
        data-testid="portrait-photo-reveal"
        data-reveal-active="false"
        data-morph-phase="portrait"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-200"
      >
        {cutoutUrl && (
          <img
            ref={revealImgRef}
            src={cutoutUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute object-contain select-none contrast-[1.05] brightness-[1.03] saturate-[0.94]"
          />
        )}
      </div>

      {/* Foreground Three.js WebGL Particle Simulation Layer */}
      <div ref={webglMountRef} className="relative z-10 h-full w-full" />
    </div>
  );
}
