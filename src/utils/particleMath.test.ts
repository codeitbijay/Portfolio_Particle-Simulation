import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepParticle,
  evaluatePortraitMask,
  computeNetworkEdges,
  filterSkillsByCategory,
  validateContactForm,
  type ParticleState,
} from './particleMath';
import { SKILLS_MATRIX } from '../data/portfolioData';

test('stepParticle pulls displaced particle back toward target when pointer is inactive', () => {
  const p: ParticleState = {
    x: 2.0,
    y: -1.5,
    z: 0.5,
    tx: 0,
    ty: 0,
    tz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  };
  const cfg = {
    attraction: 18,
    damping: 0.85,
    repulsionRadius: 1.2,
    repulsionStrength: 30,
    noiseAmp: 0,
  };
  const startDist = Math.hypot(p.x - p.tx, p.y - p.ty, p.z - p.tz);
  for (let i = 0; i < 90; i++) {
    stepParticle(p, 0, 0, false, i * 0.016, 0.25, 0.016, cfg);
  }
  const endDist = Math.hypot(p.x - p.tx, p.y - p.ty, p.z - p.tz);
  assert.ok(endDist < startDist * 0.2, `Expected particle to converge toward target, got ${endDist}`);
});

test('stepParticle repels particle away from active pointer inside repulsion radius', () => {
  const p: ParticleState = {
    x: 0.3,
    y: 0,
    z: 0,
    tx: 0.3,
    ty: 0,
    tz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  };
  const cfg = {
    attraction: 5,
    damping: 0.9,
    repulsionRadius: 1.5,
    repulsionStrength: 40,
    noiseAmp: 0,
  };
  stepParticle(p, 0, 0, true, 0, 0.5, 0.016, cfg);
  assert.ok(p.x > 0.3, 'Expected particle to move in +X away from pointer at origin');
  assert.ok(p.vx > 0, 'Expected positive X velocity from repulsion');
});

test('evaluatePortraitMask strips dark studio corners while preserving shirt and warm blazer', () => {
  const bgCorner = evaluatePortraitMask(34, 32, 30, 0.08, 0.12);
  assert.equal(bgCorner.keep, false);

  const whiteShirt = evaluatePortraitMask(235, 235, 232, 0.50, 0.72);
  assert.equal(whiteShirt.keep, true);
  assert.ok(whiteShirt.luminance > 0.85);

  const terracottaBlazer = evaluatePortraitMask(195, 108, 78, 0.28, 0.80);
  assert.equal(terracottaBlazer.keep, true);
  assert.ok(terracottaBlazer.accentWeight > 0.5);
});

test('computeNetworkEdges creates edges only within distance threshold and boosts central node', () => {
  const nodes = [
    { id: 'center', x: 0, y: 0, vx: 0, vy: 0, radius: 12, isCentral: true },
    { id: 'near', x: 50, y: 0, vx: 0, vy: 0, radius: 6 },
    { id: 'far', x: 400, y: 400, vx: 0, vy: 0, radius: 6 },
  ];
  const edges = computeNetworkEdges(nodes, 120);
  assert.equal(edges.length, 1);
  assert.equal(edges[0].fromIndex, 0);
  assert.equal(edges[0].toIndex, 1);
  assert.ok(edges[0].opacity > 0.3);
});

test('filterSkillsByCategory filters accurately and returns full set for All', () => {
  const all = filterSkillsByCategory(SKILLS_MATRIX, 'All');
  assert.equal(all.length, SKILLS_MATRIX.length);

  const bi = filterSkillsByCategory(SKILLS_MATRIX, 'Analytics & BI');
  assert.ok(bi.length >= 3);
  assert.ok(bi.every((s) => s.category === 'Analytics & BI'));
});

test('validateContactForm rejects empty or malformed fields and accepts valid submissions', () => {
  const bad = validateContactForm({ name: 'A', email: 'not-an-email', topic: 'Training', message: 'Hi' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.message);

  const good = validateContactForm({
    name: 'Priya Sharma',
    email: 'priya@example.com',
    topic: 'BI & Analytics',
    message: 'Would love to discuss a Power BI KPI dashboard and training program.',
  });
  assert.equal(good.valid, true);
  assert.deepEqual(good.errors, {});
});

test('computeIntroPhaseState flows smoothly from scattered loading cosmos to coalescing portrait to ready', async () => {
  const { computeIntroPhaseState } = await import('./particleMath');

  const early = computeIntroPhaseState(0.5);
  assert.equal(early.phase, 'loading');
  assert.equal(early.scatterAmount, 1);
  assert.equal(early.portraitForm, 0);
  assert.equal(early.uiOpacity, 0);
  assert.ok(early.loadProgress > 0.2 && early.loadProgress < 0.7);
  assert.ok(early.loaderOpacity > 0.8);

  const handoff = computeIntroPhaseState(1.36);
  assert.equal(handoff.phase, 'coalescing');
  assert.equal(handoff.loadProgress, 1);
  assert.ok(handoff.scatterAmount > 0.9, 'Particles should start scattered right as loading completes');

  const midCoalesce = computeIntroPhaseState(2.15);
  assert.equal(midCoalesce.phase, 'coalescing');
  assert.equal(midCoalesce.loaderOpacity, 0);
  assert.ok(midCoalesce.portraitForm > 0.4 && midCoalesce.portraitForm < 0.8);
  assert.ok(midCoalesce.uiOpacity > 0.05 && midCoalesce.uiOpacity < 0.6);

  const ready = computeIntroPhaseState(3.2);
  assert.equal(ready.phase, 'ready');
  assert.equal(ready.scatterAmount, 0);
  assert.equal(ready.portraitForm, 1);
  assert.equal(ready.uiOpacity, 1);
  assert.equal(ready.loaderOpacity, 0);
});

test('computeScrollMorphState transitions cleanly from portrait to burst to repeating particle ribbon and light handoff', async () => {
  const { computeScrollMorphState } = await import('./particleMath');

  const start = computeScrollMorphState(0);
  assert.equal(start.photoRevealAllowed, 1);
  assert.equal(start.nameMorph, 0);
  assert.equal(start.lightTransition, 0);

  const midBurst = computeScrollMorphState(0.22);
  assert.equal(midBurst.photoRevealAllowed, 0);
  assert.ok(midBurst.burstFactor > 0.6, `Expected strong dispersion burst at 0.22, got ${midBurst.burstFactor}`);

  const nameFormed = computeScrollMorphState(0.45);
  assert.equal(nameFormed.photoRevealAllowed, 0);
  assert.equal(nameFormed.nameMorph, 1);
  assert.equal(nameFormed.burstFactor, 0);
  assert.equal(nameFormed.lightTransition, 0);

  const handoff = computeScrollMorphState(0.65);
  assert.equal(handoff.lightTransition, 1);
});

test('computeMagneticOffset bounds shift within maxShift and centers at zero', async () => {
  const { computeMagneticOffset } = await import('./particleMath');
  const rect = { left: 100, top: 200, width: 120, height: 40 };

  assert.deepEqual(computeMagneticOffset(160, 220, rect, 10), { x: 0, y: 0 });
  const rightEdge = computeMagneticOffset(260, 240, rect, 10);
  assert.equal(rightEdge.x, 10);
  assert.equal(rightEdge.y, 10);
});

test('computeStudioPortraitAlpha strips studio backdrop and warm shoulder glow while preserving subject', async () => {
  const { computeStudioPortraitAlpha } = await import('./particleMath');
  const w = 40;
  const h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);

  // Fill with dark charcoal studio backdrop transitioning smoothly into warm brown glow on right
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const warmShift = Math.round((x / w) * 28);
      rgba[idx] = 36 + warmShift;     // r up to 64
      rgba[idx + 1] = 35 + Math.round(warmShift * 0.6); // g up to 52
      rgba[idx + 2] = 34 + Math.round(warmShift * 0.3); // b up to 42
      rgba[idx + 3] = 255;
    }
  }

  // Paint jet-black hair crown with specular right-side hair highlight (67,63,63) and warm temple shadow (111,76,51)
  for (let y = 5; y < 12; y++) {
    for (let x = 14; x < 24; x++) {
      const idx = (y * w + x) * 4;
      if (x >= 20 && y <= 8) {
        // Specular shine on right edge of dark hair
        rgba[idx] = 67; rgba[idx + 1] = 63; rgba[idx + 2] = 63;
      } else {
        rgba[idx] = 12; rgba[idx + 1] = 12; rgba[idx + 2] = 13;
      }
    }
  }
  // Paint centered bright face with warm left-temple shadow (111,76,51) & terracotta blazer torso
  for (let y = 12; y < 24; y++) {
    for (let x = 14; x < 25; x++) {
      const idx = (y * w + x) * 4;
      if (x <= 15 && y <= 15) {
        rgba[idx] = 111; rgba[idx + 1] = 76; rgba[idx + 2] = 51;
      } else {
        rgba[idx] = 210; rgba[idx + 1] = 178; rgba[idx + 2] = 152;
      }
    }
  }
  for (let y = 24; y < 40; y++) {
    for (let x = 8; x < 32; x++) {
      const idx = (y * w + x) * 4;
      rgba[idx] = 195; rgba[idx + 1] = 105; rgba[idx + 2] = 74;
    }
  }

  const alpha = computeStudioPortraitAlpha(rgba, w, h);
  // Top-left corner & warm-brown glow above left shoulder must be completely transparent
  assert.equal(alpha[2 * w + 2], 0);
  assert.equal(alpha[16 * w + 34], 0);
  // Dark hair, specular hair highlight, temple shadow, face, and terracotta blazer must all remain solid
  assert.ok(alpha[8 * w + 17] > 230, `Expected solid dark hair alpha, got ${alpha[8 * w + 17]}`);
  assert.ok(alpha[7 * w + 21] > 230, `Expected solid hair highlight alpha, got ${alpha[7 * w + 21]}`);
  assert.ok(alpha[13 * w + 15] > 230, `Expected solid temple skin shadow alpha, got ${alpha[13 * w + 15]}`);
  assert.ok(alpha[18 * w + 20] > 230, `Expected solid face alpha, got ${alpha[18 * w + 20]}`);
  assert.ok(alpha[32 * w + 20] > 230, `Expected solid blazer alpha, got ${alpha[32 * w + 20]}`);
});

test('computeScrollStepState advances cleanly across all steps and clamps endpoints', async () => {
  const { computeScrollStepState, computeStepScrollOffset } = await import('./particleMath');

  assert.deepEqual(computeScrollStepState(0, 6), { index: 0, stepProgress: 0 });
  const mid = computeScrollStepState(0.5, 6);
  assert.equal(mid.index, 3);
  assert.ok(mid.stepProgress < 0.01);

  const end = computeScrollStepState(1, 6);
  assert.equal(end.index, 5);
  assert.equal(end.stepProgress, 1);

  const offset = computeStepScrollOffset(1000, 2400, 2, 6);
  assert.ok(offset > 1000 && offset < 3400);
  const mappedBack = computeScrollStepState((offset - 1000) / 2400, 6);
  assert.equal(mappedBack.index, 2);
});



