import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HYDRA_SCENE_HEIGHT,
  HYDRA_SCENE_WIDTH,
  HYDRA_SMOKE_EMITTERS,
  SMOKE_PUFF_URLS,
  buildSmokePuffDescriptors,
  computeObjectCoverRect,
  computeSmokeCanvasCropRect,
  evaluateSmokePuffFrame,
  getEmittersForPass,
} from './smokePlumeMath';

test('computeObjectCoverRect matches CSS object-cover object-center on wide and narrow viewports', () => {
  const exact = computeObjectCoverRect(3840, 2160);
  assert.equal(exact.offsetX, 0);
  assert.equal(exact.offsetY, 0);
  assert.equal(exact.drawWidth, 3840);
  assert.equal(exact.drawHeight, 2160);

  const laptop = computeObjectCoverRect(1440, 900);
  assert.equal(laptop.drawHeight, 900);
  assert.ok(laptop.drawWidth > 1440);
  assert.equal(laptop.offsetY, 0);
  assert.ok(laptop.offsetX < 0);
  assert.ok(Math.abs(laptop.offsetX * 2 + laptop.drawWidth - 1440) < 1e-6);

  const ultrawide = computeObjectCoverRect(2560, 1080);
  assert.equal(ultrawide.drawWidth, 2560);
  assert.ok(ultrawide.drawHeight > 1080);
  assert.equal(ultrawide.offsetX, 0);
  assert.ok(ultrawide.offsetY < 0);
  assert.ok(Math.abs(ultrawide.offsetY * 2 + ultrawide.drawHeight - 1080) < 1e-6);

  const empty = computeObjectCoverRect(0, 0, HYDRA_SCENE_WIDTH, HYDRA_SCENE_HEIGHT);
  assert.equal(empty.drawWidth, 0);
  assert.equal(empty.drawHeight, 0);
});

test('getEmittersForPass renders the 4 roof cooling stacks in front of the merged city-HYDRA plane', () => {
  const back = getEmittersForPass('back');
  const front = getEmittersForPass('front');
  assert.equal(back.length, 0);
  assert.equal(front.length, 4);
  assert.equal(back.length + front.length, HYDRA_SMOKE_EMITTERS.length);
});

test('buildSmokePuffDescriptors produces pre-staggered continuous overlapping puffs with bounded tilt', () => {
  const frontPuffs = buildSmokePuffDescriptors('front');

  assert.ok(frontPuffs.length >= 80, 'expected dense continuous plumes across all 4 stacks');

  for (const emitter of HYDRA_SMOKE_EMITTERS) {
    const travelW = Math.hypot(emitter.driftX, (Math.abs(emitter.driftY) * HYDRA_SCENE_HEIGHT) / HYDRA_SCENE_WIDTH);
    const centerSpacingW = travelW / emitter.count;
    // Smoke sprites fill ~74% vertically; ensure initial visible puff height overlaps the next puff
    const visibleStartHeightW = emitter.startSize * 0.74;
    assert.ok(
      visibleStartHeightW > centerSpacingW,
      `${emitter.id}: initial visible height (${visibleStartHeightW.toFixed(4)}) must exceed spacing (${centerSpacingW.toFixed(4)})`
    );
  }

  const validUrls = new Set<string>(SMOKE_PUFF_URLS);
  const durationByEmitter = new Map<string, number>();
  for (const p of frontPuffs) {
    assert.ok(validUrls.has(p.spriteUrl), `unexpected spriteUrl ${p.spriteUrl}`);
    assert.ok(p.driftXFrac > 0, 'puffs must drift rightward with wind');
    assert.ok(p.driftYFrac < 0, 'puffs must rise upward');
    assert.ok(p.endScale > p.startScale, 'puffs must expand as they climb');
    assert.ok(Math.abs(p.startRotDeg) + Math.abs(p.deltaRotDeg) <= 25, 'rotation stays upright for red underglow');
    assert.ok(p.delaySec <= 0 && p.delaySec >= -p.durationSec, 'negative delay pre-populates frame 0');
    assert.ok(p.opacity > 0 && p.opacity <= 1);
    const prevDuration = durationByEmitter.get(p.emitterId);
    if (prevDuration === undefined) {
      durationByEmitter.set(p.emitterId, p.durationSec);
    } else {
      assert.equal(p.durationSec, prevDuration, 'puffs in same chimney share exact duration to prevent gaps');
    }
  }
});

test('computeSmokeCanvasCropRect tightly bounds all emitters inside container', () => {
  const containerW = 1280;
  const containerH = 720;
  const cover = computeObjectCoverRect(containerW, containerH);
  const emitters = getEmittersForPass('front');
  const crop = computeSmokeCanvasCropRect(emitters, cover, containerW, containerH);

  assert.ok(crop.left >= 0 && crop.top >= 0, 'crop origin stays inside container');
  assert.ok(crop.left + crop.width <= containerW, 'crop right stays inside container');
  assert.ok(crop.top + crop.height <= containerH, 'crop bottom stays inside container');
  assert.ok(crop.width > 0 && crop.height > 0, 'crop has non-zero area');

  const fullArea = containerW * containerH;
  const cropArea = crop.width * crop.height;
  assert.ok(cropArea < fullArea * 0.45, `expected tight crop (<45% viewport), got ${(cropArea / fullArea * 100).toFixed(1)}%`);

  // Empty inputs return zero crop
  assert.deepEqual(computeSmokeCanvasCropRect([], cover, containerW, containerH), {
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });
});

test('evaluateSmokePuffFrame pre-populates t=0, rises and expands, and wraps cleanly', () => {
  const puffs = buildSmokePuffDescriptors('front');
  const puff = puffs[0];
  const drawW = 1280;
  const drawH = 720;
  const spawnY = 12;

  const atZero = evaluateSmokePuffFrame(puff, spawnY, drawW, drawH, 0);
  assert.ok(atZero.phase > 0 && atZero.phase < 1, 'negative delay pre-populates frame 0');
  assert.ok(atZero.opacity > 0 && atZero.opacity <= puff.opacity);

  const atPeriod = evaluateSmokePuffFrame(puff, spawnY, drawW, drawH, puff.durationSec);
  assert.ok(Math.abs(atPeriod.phase - atZero.phase) < 1e-6, 'phase wraps modulo durationSec');
  assert.ok(Math.abs(atPeriod.x - atZero.x) < 1e-4, 'x wraps cleanly');
  assert.ok(Math.abs(atPeriod.y - atZero.y) < 1e-4, 'y wraps cleanly');

  // Evaluate at start vs near end by shifting elapsedSec relative to delaySec
  const tStart = puff.delaySec;
  const tMid = puff.delaySec + puff.durationSec * 0.54;
  const tEnd = puff.delaySec + puff.durationSec * 0.999;

  const fStart = evaluateSmokePuffFrame(puff, spawnY, drawW, drawH, tStart);
  const fMid = evaluateSmokePuffFrame(puff, spawnY, drawW, drawH, tMid);
  const fEnd = evaluateSmokePuffFrame(puff, spawnY, drawW, drawH, tEnd);

  assert.ok(fMid.y < fStart.y && fEnd.y < fMid.y, 'puff rises monotonically upward');
  assert.ok(fMid.sizePx > fStart.sizePx && fEnd.sizePx > fMid.sizePx, 'puff expands as it climbs');
  assert.ok(fEnd.opacity < 0.01, 'puff fades to transparent at end of lifecycle');
});
