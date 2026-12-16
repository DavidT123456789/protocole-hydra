import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HYDRA_SCENE_HEIGHT,
  HYDRA_SCENE_WIDTH,
  HYDRA_SMOKE_EMITTERS,
  SMOKE_PUFF_URLS,
  buildSmokePuffDescriptors,
  computeObjectCoverRect,
  getEmittersForPass,
} from './smokePlumeMath';

test('computeObjectCoverRect matches CSS object-cover object-center on wide and narrow viewports', () => {
  const exact = computeObjectCoverRect(2805, 1440);
  assert.equal(exact.offsetX, 0);
  assert.equal(exact.offsetY, 0);
  assert.equal(exact.drawWidth, 2805);
  assert.equal(exact.drawHeight, 1440);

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

test('getEmittersForPass keeps only the main cooling towers behind the building rim', () => {
  const back = getEmittersForPass('back');
  const front = getEmittersForPass('front');
  assert.equal(back.length, 4);
  assert.equal(front.length, 0);
  assert.equal(back.length + front.length, HYDRA_SMOKE_EMITTERS.length);
});

test('buildSmokePuffDescriptors produces pre-staggered upward-right puffs with bounded tilt', () => {
  const backPuffs = buildSmokePuffDescriptors('back');

  assert.ok(backPuffs.length >= 20);

  const validUrls = new Set<string>(SMOKE_PUFF_URLS);
  const durationByEmitter = new Map<string, number>();
  for (const p of backPuffs) {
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
