import type { SkillCategory, SkillItem } from '../data/portfolioData';

export interface ParticleState {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface ForceConfig {
  attraction: number;
  damping: number;
  repulsionRadius: number;
  repulsionStrength: number;
  noiseAmp: number;
}

/**
 * Computes one stable semi-implicit Euler integration step for a particle
 * combining target spring attraction, radial pointer repulsion, organic noise,
 * and exponential-safe velocity damping.
 */
export function stepParticle(
  p: ParticleState,
  pointerX: number,
  pointerY: number,
  pointerActive: boolean,
  time: number,
  seed: number,
  dt: number,
  cfg: ForceConfig,
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

  // Spring attraction toward target
  let fx = (p.tx - p.x) * cfg.attraction;
  let fy = (p.ty - p.y) * cfg.attraction;
  let fz = (p.tz - p.z) * cfg.attraction;

  // Organic multi-frequency drift noise
  fx += Math.sin(time * 0.9 + seed * 6.283) * cfg.noiseAmp;
  fy += Math.cos(time * 0.75 + seed * 9.424) * cfg.noiseAmp;
  fz += Math.sin(time * 0.6 + seed * 3.141) * (cfg.noiseAmp * 0.5);

  // Pointer repulsion
  if (pointerActive) {
    const dx = p.x - pointerX;
    const dy = p.y - pointerY;
    const distSq = dx * dx + dy * dy;
    const rSq = cfg.repulsionRadius * cfg.repulsionRadius;
    if (distSq > 0.0001 && distSq < rSq) {
      const dist = Math.sqrt(distSq);
      const falloff = 1 - dist / cfg.repulsionRadius;
      const push = falloff * falloff * cfg.repulsionStrength;
      fx += (dx / dist) * push;
      fy += (dy / dist) * push;
      fz += falloff * cfg.repulsionStrength * 0.35;
    }
  }

  p.vx = (p.vx + fx * safeDt) * cfg.damping;
  p.vy = (p.vy + fy * safeDt) * cfg.damping;
  p.vz = (p.vz + fz * safeDt) * cfg.damping;

  p.x += p.vx * safeDt;
  p.y += p.vy * safeDt;
  p.z += p.vz * safeDt;
}

/**
 * Evaluates whether a sampled portrait pixel belongs to the foreground subject
 * (removing the uniform dark charcoal studio backdrop while preserving hair,
 * face, glasses, white shirt, and blazer silhouette).
 */
export function evaluatePortraitMask(
  r: number,
  g: number,
  b: number,
  nx: number, // normalized [0, 1] left-to-right
  ny: number, // normalized [0, 1] top-to-bottom
): { keep: boolean; luminance: number; accentWeight: number } {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = (maxC - minC) / 255;

  // Distance from upper-center head/torso silhouette ellipse
  const dx = (nx - 0.49) / 0.44;
  const dy = (ny - 0.58) / 0.52;
  const radial = dx * dx + dy * dy;

  // Background in Bijay's photo is very low-chroma dark charcoal (lum ~0.13-0.25)
  // while blazer has warm orange chroma (>0.12), shirt is bright (>0.75), face is warm & bright (>0.34),
  // and hair sits inside the upper-center crown ellipse.
  const hairDx = (nx - 0.45) / 0.19;
  const hairDy = (ny - 0.25) / 0.13;
  const inHairRegion = hairDx * hairDx + hairDy * hairDy < 1.0 && ny > 0.12 && ny < 0.37;
  const isHair = inHairRegion && lum < 0.22;
  const isWarmForeground = chroma > 0.085 && lum > 0.18;
  const isBrightForeground = lum > 0.30;

  // Softly trim extreme top-left / top-right corners where studio backdrop dominates
  const isCornerBg = ny < 0.46 && (nx < 0.18 || nx > 0.80) && lum < 0.32 && chroma < 0.08;

  const keep = !isCornerBg && (isBrightForeground || isWarmForeground || (isHair && radial < 0.95));

  // Accent weight marks warm blazer/edge highlights that pick up restrained violet tint
  const accentWeight = chroma > 0.16 && lum < 0.68 ? Math.min(1, chroma * 2.1) : 0;

  return { keep, luminance: lum, accentWeight };
}

/**
 * Computes a smooth, borderless, resolution-independent alpha matte [0..255] for a studio
 * portrait by modeling the smooth studio backdrop gradient from the image's own outer borders
 * and flood-filling only border-connected pixels that remain close to that backdrop model.
 * Protects dark hair, specular hair highlights, warm temple/ear skin shadows, face, shirt,
 * and terracotta blazer so no part of the head or body is ever erased.
 */
export function computeStudioPortraitAlpha(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
): Uint8ClampedArray {
  const total = w * h;
  if (total === 0) return new Uint8ClampedArray(0);

  const bg = new Uint8Array(total); // 1 = background
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // 1. Estimate smooth studio backdrop color along left and right borders for each row.
  //    Where shoulders/blazer touch lower side edges, carry forward the last clean backdrop row.
  const leftBgR = new Float32Array(h);
  const leftBgG = new Float32Array(h);
  const leftBgB = new Float32Array(h);
  const rightBgR = new Float32Array(h);
  const rightBgG = new Float32Array(h);
  const rightBgB = new Float32Array(h);

  const isCleanBackdropEdge = (r: number, g: number, b: number): boolean => {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = (maxC - minC) / 255;
    return lum >= 0.08 && lum <= 0.30 && chroma <= 0.15 && r - b <= 28;
  };

  // Seed initial fallback from top-left and top-right corners
  let lastLR = rgba[0];
  let lastLG = rgba[1];
  let lastLB = rgba[2];
  const tr4 = (w - 1) * 4;
  let lastRR = rgba[tr4];
  let lastRG = rgba[tr4 + 1];
  let lastRB = rgba[tr4 + 2];

  const edgeSpan = Math.max(1, Math.min(3, Math.floor(w * 0.015)));
  for (let y = 0; y < h; y++) {
    const ny = y / Math.max(h, 1);
    let lSumR = 0;
    let lSumG = 0;
    let lSumB = 0;
    let lCnt = 0;
    let rSumR = 0;
    let rSumG = 0;
    let rSumB = 0;
    let rCnt = 0;

    if (ny < 0.62) {
      for (let dx = 0; dx < edgeSpan; dx++) {
        const lp = (y * w + dx) * 4;
        if (isCleanBackdropEdge(rgba[lp], rgba[lp + 1], rgba[lp + 2])) {
          lSumR += rgba[lp];
          lSumG += rgba[lp + 1];
          lSumB += rgba[lp + 2];
          lCnt++;
        }
        const rp = (y * w + (w - 1 - dx)) * 4;
        if (isCleanBackdropEdge(rgba[rp], rgba[rp + 1], rgba[rp + 2])) {
          rSumR += rgba[rp];
          rSumG += rgba[rp + 1];
          rSumB += rgba[rp + 2];
          rCnt++;
        }
      }
    }

    if (lCnt > 0) {
      lastLR = lSumR / lCnt;
      lastLG = lSumG / lCnt;
      lastLB = lSumB / lCnt;
    }
    if (rCnt > 0) {
      lastRR = rSumR / rCnt;
      lastRG = rSumG / rCnt;
      lastRB = rSumB / rCnt;
    }

    leftBgR[y] = lastLR;
    leftBgG[y] = lastLG;
    leftBgB[y] = lastLB;
    rightBgR[y] = lastRR;
    rightBgG[y] = lastRG;
    rightBgB[y] = lastRB;
  }

  // Smooth the per-row border curves vertically to suppress JPEG block noise
  const smoothRow = (arr: Float32Array) => {
    const copy = new Float32Array(arr);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - 3);
      const y1 = Math.min(h - 1, y + 3);
      let s = 0;
      for (let yy = y0; yy <= y1; yy++) s += copy[yy];
      arr[y] = s / (y1 - y0 + 1);
    }
  };
  smoothRow(leftBgR);
  smoothRow(leftBgG);
  smoothRow(leftBgB);
  smoothRow(rightBgR);
  smoothRow(rightBgG);
  smoothRow(rightBgB);

  const invW = 1 / Math.max(w - 1, 1);
  const invH = 1 / Math.max(h - 1, 1);

  const isBackgroundCandidate = (
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
  ): boolean => {
    const nx = x * invW;
    const ny = y * invH;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Interpolated local studio backdrop color at (x, y)
    const expR = leftBgR[y] + (rightBgR[y] - leftBgR[y]) * nx;
    const expG = leftBgG[y] + (rightBgG[y] - leftBgG[y]) * nx;
    const expB = leftBgB[y] + (rightBgB[y] - leftBgB[y]) * nx;
    const expLum = (0.299 * expR + 0.587 * expG + 0.114 * expB) / 255;

    // Hard foreground protections (never erase illuminated skin, hair highlights, dark hair, or blazer):
    // 1. Illuminated face, skin, glasses reflection, white shirt
    if (lum > 0.31) return false;

    // 2. Warm skin shadows (temples, ears, jaw) & terracotta blazer (much redder/warmer than studio grey-brown)
    if (r > 86 && r - b > 28) return false;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = (maxC - minC) / 255;
    if (chroma > 0.16 && lum > 0.21) return false;

    // 3. Dark hair (upper head) & deep under-chin/collar shadow: clearly darker than local studio backdrop
    const inHairCrown = nx > 0.24 && nx < 0.62 && ny > 0.10 && ny < 0.26;
    const inUpperHead = nx > 0.24 && nx < 0.64 && ny > 0.10 && ny < 0.37;
    const inUnderChin = nx > 0.34 && nx < 0.62 && ny > 0.44 && ny < 0.62;
    if ((inUpperHead && lum < expLum - 0.022) || (inUnderChin && lum < expLum - 0.045)) {
      return false;
    }

    // 4. Specular hair highlights / cool grey hair sheen on the hair crown:
    //    Cool/neutral specular reflection (low R-B, high B vs warm charcoal studio backdrop),
    //    never triggered by the warm studio backlight glow beside the temple.
    if (inHairCrown && b - expB > 12 && r - b < 12) {
      return false;
    }

    // 5. RGB proximity to the local border-modeled studio backdrop (smooth across entire frame,
    //    no hard rectangular cutoff box so the studio backlight halo beside temples & shoulders clears cleanly)
    const dr = r - expR;
    const dg = g - expG;
    const db = b - expB;
    const modelDistSq = dr * dr + dg * dg + db * db;
    const maxModelDist = 34;
    if (modelDistSq > maxModelDist * maxModelDist) {
      return false;
    }

    return true;
  };

  const enqueueSeed = (x: number, y: number) => {
    const idx = y * w + x;
    if (bg[idx]) return;
    const p4 = idx * 4;
    if (!isBackgroundCandidate(x, y, rgba[p4], rgba[p4 + 1], rgba[p4 + 2])) return;
    bg[idx] = 1;
    queue[tail++] = idx;
  };

  // Seed along top border and upper left/right borders where studio backdrop touches frame
  for (let x = 0; x < w; x++) {
    enqueueSeed(x, 0);
    if (h > 1) enqueueSeed(x, 1);
  }
  const sideMaxY = Math.floor(h * 0.64);
  for (let y = 0; y < sideMaxY; y++) {
    enqueueSeed(0, y);
    enqueueSeed(w - 1, y);
  }

  // 4-connected flood-fill anchored strictly to the local backdrop model + smooth step check
  const dirs = [-1, 1, -w, w];
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    const c4 = cur * 4;
    const cr = rgba[c4];
    const cg = rgba[c4 + 1];
    const cb = rgba[c4 + 2];

    for (let d = 0; d < 4; d++) {
      const next = cur + dirs[d];
      if (next < 0 || next >= total || bg[next]) continue;
      const nxPx = next % w;
      const nyPx = (next - nxPx) / w;
      if (Math.abs(nxPx - cx) + Math.abs(nyPx - cy) !== 1) continue;

      const n4 = next * 4;
      const nr = rgba[n4];
      const ng = rgba[n4 + 1];
      const nb = rgba[n4 + 2];

      if (!isBackgroundCandidate(nxPx, nyPx, nr, ng, nb)) continue;

      const dr = nr - cr;
      const dg = ng - cg;
      const db = nb - cb;
      const stepDistSq = dr * dr + dg * dg + db * db;
      if (stepDistSq < 16 * 16) {
        bg[next] = 1;
        queue[tail++] = next;
      }
    }
  }

  // Convert to raw foreground mask (1 = subject, 0 = background)
  const fg = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    fg[i] = bg[i] ? 0 : 1;
  }

  // Close tiny interior horizontal gaps within the hair crown only (never bridges external background)
  const maxGap = Math.max(2, Math.round(w * 0.025));
  const crownEndY = Math.min(h - 1, Math.floor(h * 0.28));
  for (let y = 1; y < crownEndY; y++) {
    const row = y * w;
    let lastFg = -1;
    for (let x = 0; x < w; x++) {
      if (fg[row + x]) {
        if (lastFg >= 0 && x - lastFg > 1 && x - lastFg <= maxGap) {
          for (let fx = lastFg + 1; fx < x; fx++) {
            fg[row + fx] = 1;
          }
        }
        lastFg = x;
      }
    }
  }

  // Keep only the single largest connected foreground component so stray isolated backdrop specks vanish
  const visited = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  let bestSeed = -1;
  let bestSize = 0;
  for (let i = 0; i < total; i++) {
    if (!fg[i] || visited[i]) continue;
    let qh = 0;
    let qt = 0;
    visited[i] = 1;
    compQueue[qt++] = i;
    while (qh < qt) {
      const cur = compQueue[qh++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      for (let d = 0; d < 4; d++) {
        const next = cur + dirs[d];
        if (next < 0 || next >= total || !fg[next] || visited[next]) continue;
        const nxPx = next % w;
        const nyPx = (next - nxPx) / w;
        if (Math.abs(nxPx - cx) + Math.abs(nyPx - cy) !== 1) continue;
        visited[next] = 1;
        compQueue[qt++] = next;
      }
    }
    if (qt > bestSize) {
      bestSize = qt;
      bestSeed = i;
    }
  }

  const rawAlpha = new Uint8ClampedArray(total);
  if (bestSeed >= 0) {
    visited.fill(0);
    let qh = 0;
    let qt = 0;
    visited[bestSeed] = 1;
    compQueue[qt++] = bestSeed;
    rawAlpha[bestSeed] = 255;
    while (qh < qt) {
      const cur = compQueue[qh++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      for (let d = 0; d < 4; d++) {
        const next = cur + dirs[d];
        if (next < 0 || next >= total || !fg[next] || visited[next]) continue;
        const nxPx = next % w;
        const nyPx = (next - nxPx) / w;
        if (Math.abs(nxPx - cx) + Math.abs(nyPx - cy) !== 1) continue;
        visited[next] = 1;
        rawAlpha[next] = 255;
        compQueue[qt++] = next;
      }
    }
  }

  // Smooth 1-pixel contour notches along outer edge
  const closed = new Uint8ClampedArray(rawAlpha);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (rawAlpha[idx] === 255) continue;
      let fgNeighbors = 0;
      if (rawAlpha[idx - w - 1] === 255) fgNeighbors++;
      if (rawAlpha[idx - w] === 255) fgNeighbors++;
      if (rawAlpha[idx - w + 1] === 255) fgNeighbors++;
      if (rawAlpha[idx - 1] === 255) fgNeighbors++;
      if (rawAlpha[idx + 1] === 255) fgNeighbors++;
      if (rawAlpha[idx + w - 1] === 255) fgNeighbors++;
      if (rawAlpha[idx + w] === 255) fgNeighbors++;
      if (rawAlpha[idx + w + 1] === 255) fgNeighbors++;
      if (fgNeighbors >= 5) {
        closed[idx] = 255;
      }
    }
  }

  // Single-pass gentle 3x3 feather on boundary transitions for smooth anti-aliased edges
  // (keeps full subject opacity intact without eroding into hair or ears)
  const out = new Uint8ClampedArray(total);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (y >= h - 2) {
        out[idx] = closed[idx];
        continue;
      }
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(w - 1, x + 1);
      let sum = 0;
      let cnt = 0;
      for (let yy = y0; yy <= y1; yy++) {
        const r = yy * w;
        for (let xx = x0; xx <= x1; xx++) {
          sum += closed[r + xx];
          cnt++;
        }
      }
      out[idx] = Math.round(sum / cnt);
    }
  }

  return out;
}

export interface NetworkNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isCentral?: boolean;
}

export interface NetworkEdge {
  fromIndex: number;
  toIndex: number;
  opacity: number;
}

/**
 * Computes dynamic connection edges between nodes whose distance falls below threshold.
 */
export function computeNetworkEdges(
  nodes: NetworkNode[],
  maxDistance: number,
): NetworkEdge[] {
  const edges: NetworkEdge[] = [];
  if (maxDistance <= 0) return edges;
  const maxSq = maxDistance * maxDistance;

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const distSq = dx * dx + dy * dy;
      if (distSq < maxSq) {
        const dist = Math.sqrt(distSq);
        const raw = 1 - dist / maxDistance;
        const boost = nodes[i].isCentral || nodes[j].isCentral ? 1.25 : 1.0;
        edges.push({
          fromIndex: i,
          toIndex: j,
          opacity: Math.min(1, raw * raw * boost),
        });
      }
    }
  }
  return edges;
}

/**
 * Filters skills cleanly by category.
 */
export function filterSkillsByCategory(
  skills: SkillItem[],
  category: SkillCategory,
): SkillItem[] {
  if (category === 'All') return skills;
  return skills.filter((item) => item.category === category);
}

export interface ContactFormInput {
  name: string;
  email: string;
  topic: string;
  message: string;
}

export interface ContactValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof ContactFormInput, string>>;
}

/**
 * Validates the contact inquiry form without silently substituting empty inputs.
 */
export function validateContactForm(input: ContactFormInput): ContactValidationResult {
  const errors: Partial<Record<keyof ContactFormInput, string>> = {};
  const trimmedName = input.name.trim();
  const trimmedEmail = input.email.trim();
  const trimmedMessage = input.message.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (trimmedMessage.length < 10) {
    errors.message = 'Please share a brief note (at least 10 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface ScrollMorphState {
  /** 0 = pure portrait, 1 = fully morphed into particle name */
  nameMorph: number;
  /** Peak dispersion burst during transition between portrait and name */
  burstFactor: number;
  /** Multiplier [0..1] controlling whether hover can reveal the underlying real photo */
  photoRevealAllowed: number;
  /** Opacity [0..1] of the foreground hero copy/controls */
  heroUiOpacity: number;
  /** 0 = dark obsidian canvas, 1 = light off-white handoff into About */
  lightTransition: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 0.0001));
  return t * t * (3 - 2 * t);
}

export type IntroPhase = 'loading' | 'coalescing' | 'ready';

export interface IntroPhaseState {
  phase: IntroPhase;
  /** Loading completion [0..1] for the subtle in-environment progress filament */
  loadProgress: number;
  /** Opacity [0..1] of the minimal in-environment loader filament */
  loaderOpacity: number;
  /** 1 = full-viewport scattered cosmos, 0 = assembled portrait */
  scatterAmount: number;
  /** 0 = scattered cosmos, 1 = crisp assembled portrait */
  portraitForm: number;
  /** Opacity [0..1] of foreground hero UI & navbar during intro handoff */
  uiOpacity: number;
}

/**
 * Computes balanced, continuous timing for the in-environment particle intro:
 * - 0.00s -> 1.35s: luminous scattered particle cosmos + subtle progress filament (0..100%)
 * - 1.35s -> 2.95s: loader dissolves while scattered particles swirl smoothly into portrait & UI glides in
 * - >= 2.95s: steady interactive portrait state
 */
export function computeIntroPhaseState(elapsedSec: number): IntroPhaseState {
  const t = Math.max(0, elapsedSec);

  // Smoothly eased 0 -> 100% progress over 1.25s so users naturally follow the sequence
  const rawLoad = clamp01(t / 1.25);
  const loadProgress = rawLoad * rawLoad * (3 - 2 * rawLoad);

  // Subtle fade-in at start and soft dissolve right as particles begin converging (no flashy shutters)
  const loaderIn = smoothstep(0.04, 0.22, t);
  const loaderOut = 1 - smoothstep(1.12, 1.42, t);
  const loaderOpacity = clamp01(loaderIn * loaderOut);

  // Exact moment loading finishes (~1.35s), particles start wide-scattered and smoothly assemble portrait
  const portraitForm = smoothstep(1.32, 2.85, t);
  const scatterAmount = 1 - portraitForm;

  // Hero UI and navbar glide gently into view as portrait likeness crystallizes
  const uiOpacity = smoothstep(1.92, 2.88, t);

  const phase: IntroPhase =
    t < 1.35 ? 'loading' : t < 2.95 ? 'coalescing' : 'ready';

  return {
    phase,
    loadProgress,
    loaderOpacity,
    scatterAmount,
    portraitForm,
    uiOpacity,
  };
}

/**
 * Maps normalized pinned hero scroll progress [0..1] into coordinated
 * portrait -> diffuse scatter -> repeating edge-to-edge particle name ribbon -> seamless light handoff into About.
 */
export function computeScrollMorphState(progress: number): ScrollMorphState {
  const p = clamp01(progress);
  const photoRevealAllowed = 1 - smoothstep(0.02, 0.14, p);
  const heroUiOpacity = 1 - smoothstep(0.03, 0.20, p);
  const nameMorph = smoothstep(0.18, 0.42, p);

  // Bell-shaped dispersion wave peaking around p = 0.22 while portrait scatters into repeating name ribbon
  const burstIn = smoothstep(0.05, 0.22, p);
  const burstOut = 1 - smoothstep(0.22, 0.40, p);
  const burstFactor = clamp01(burstIn * burstOut * 1.75);

  // Smooth dark-to-light crossfade completing at p = 0.61 right as 01. About glides up tightly beneath the ribbon
  const lightTransition = smoothstep(0.48, 0.61, p);

  return {
    nameMorph,
    burstFactor,
    photoRevealAllowed,
    heroUiOpacity,
    lightTransition,
  };
}

/**
 * Computes bounded magnetic offset (px) pulling an interactive control softly toward pointer.
 */
export function computeMagneticOffset(
  pointerX: number,
  pointerY: number,
  rect: { left: number; top: number; width: number; height: number },
  maxShift = 10,
): { x: number; y: number } {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const nx = Math.max(-1, Math.min(1, (pointerX - cx) / (rect.width * 0.5)));
  const ny = Math.max(-1, Math.min(1, (pointerY - cy) / (rect.height * 0.5)));
  return {
    x: Number((nx * maxShift).toFixed(2)),
    y: Number((ny * maxShift).toFixed(2)),
  };
}

export interface ScrollStepState {
  /** Active zero-based step index in [0, stepCount - 1] */
  index: number;
  /** Local progress [0, 1] within the currently active step */
  stepProgress: number;
}

/**
 * Maps normalized pinned section scroll progress [0..1] into a discrete active step index
 * and local intra-step progress [0..1] for scroll-driven auto-opening cards & tabs.
 */
export function computeScrollStepState(progress: number, stepCount: number): ScrollStepState {
  if (stepCount <= 1) {
    return { index: 0, stepProgress: clamp01(progress) };
  }
  const p = clamp01(progress);
  const scaled = p * stepCount;
  const index = Math.min(stepCount - 1, Math.floor(scaled));
  const stepProgress = index === stepCount - 1 && p >= 1 ? 1 : clamp01(scaled - index);
  return { index, stepProgress };
}

/**
 * Computes the document scrollY target that lands cleanly inside a chosen step index
 * for a pinned scroll-scrubbed section.
 */
export function computeStepScrollOffset(
  sectionTop: number,
  scrollableDistance: number,
  index: number,
  stepCount: number,
): number {
  if (stepCount <= 1 || scrollableDistance <= 0) return sectionTop;
  const clampedIdx = Math.max(0, Math.min(stepCount - 1, index));
  const targetProgress = (clampedIdx + 0.35) / stepCount;
  return Math.round(sectionTop + targetProgress * scrollableDistance);
}


