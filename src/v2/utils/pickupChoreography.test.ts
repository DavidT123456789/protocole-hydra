import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computePickupOrigin,
  computeStowDuration,
  computeStowEndScale,
  computeStowStartScale,
  computeStowTrajectory,
  getWorldHiddenItemIds,
  resolveDiscoveryCloseAction,
  sampleQuadraticBezier,
  sampleStowFrame,
} from './pickupChoreography';

describe('pickupChoreography', () => {
  it('computes exact center pickup origin from sourceRect and falls back cleanly', () => {
    const origin = computePickupOrigin(
      { left: 200, top: 600, width: 80, height: 60 },
      { width: 1440, height: 900 }
    );
    assert.deepEqual(origin, { x: 240, y: 630 });

    const fallback = computePickupOrigin(undefined, { width: 1440, height: 900 });
    assert.deepEqual(fallback, { x: 720, y: 396 });
  });

  it('computes gentle viewport-safe stow trajectory for both bottom-right and top-right docks', () => {
    const heroRect = { left: 420, top: 340, width: 224, height: 224 };
    const bottomRightSlot = { left: 1200, top: 820, width: 48, height: 48 };
    const bottomArc = computeStowTrajectory(heroRect, bottomRightSlot);

    assert.equal(bottomArc.startX, 532);
    assert.equal(bottomArc.startY, 452);
    assert.equal(bottomArc.endX, 1224);
    assert.equal(bottomArc.endY, 844);
    const chordMidY = (bottomArc.startY + bottomArc.endY) / 2;
    assert.ok(bottomArc.midY < chordMidY, 'control point bows gently above chord midpoint');
    assert.ok(bottomArc.midX > bottomArc.startX && bottomArc.midX < bottomArc.endX);

    const topRightSlot = { left: 1200, top: 64, width: 48, height: 48 };
    const topArc = computeStowTrajectory(heroRect, topRightSlot);
    assert.ok(topArc.midY >= 36, 'top-right dock control point never clips above viewport');
    assert.ok(topArc.midX > topArc.startX && topArc.midX < topArc.endX);
  });

  it('samples a single continuous quadratic Bézier flight with monotonic horizontal progress and zero mid-flight stall', () => {
    const heroRect = { left: 420, top: 340, width: 224, height: 224 };
    const bottomRightSlot = { left: 1200, top: 820, width: 48, height: 48 };
    const arc = computeStowTrajectory(heroRect, bottomRightSlot);

    const start = sampleStowFrame(arc, 1.5, 0.28, 0);
    const mid = sampleStowFrame(arc, 1.5, 0.28, 0.5);
    const end = sampleStowFrame(arc, 1.5, 0.28, 1);

    assert.equal(start.x, arc.startX);
    assert.equal(start.y, arc.startY);
    assert.equal(start.scale, 1.5);
    assert.equal(start.rotateDeg, 0);

    assert.equal(end.x, arc.endX);
    assert.equal(end.y, arc.endY);
    assert.equal(end.scale, 0.28);
    assert.ok(Math.abs(end.rotateDeg) < 1e-9);

    // Midpoint stays strictly between endpoints horizontally and curves smoothly above the chord
    assert.ok(mid.x > start.x && mid.x < end.x);
    assert.ok(mid.y < (start.y + end.y) / 2);
    assert.ok(mid.scale < start.scale && mid.scale > end.scale);

    // Consecutive samples keep smooth positive speed (never halting mid-flight)
    let prev = sampleQuadraticBezier(arc, 0);
    for (let i = 1; i <= 10; i += 1) {
      const curr = sampleQuadraticBezier(arc, i / 10);
      const stepDist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      assert.ok(stepDist > 40, `step ${i} maintains continuous forward motion`);
      prev = curr;
    }

    const shortDuration = computeStowDuration({
      startX: 100,
      startY: 100,
      midX: 150,
      midY: 80,
      endX: 200,
      endY: 100,
    });
    const longDuration = computeStowDuration(arc);
    assert.ok(shortDuration >= 0.34 && shortDuration <= longDuration && longDuration <= 0.46);
  });

  it('matches stow start and end scales accurately for seamless visual handoff', () => {
    const startScale = computeStowStartScale(
      { left: 640, top: 200, width: 160, height: 160 },
      128
    );
    assert.equal(startScale, 1.25);

    const desktopHeroScale = computeStowStartScale(
      { left: 420, top: 260, width: 256, height: 256 },
      128
    );
    assert.equal(desktopHeroScale, 2);

    const endScale = computeStowEndScale(
      { left: 1200, top: 820, width: 48, height: 48 },
      128
    );
    assert.ok(endScale > 0.24 && endScale < 0.32);
  });

  it('hides collected, actively discovered, and in-flight items from the 2.5D room stage without duplicates', () => {
    const hidden = getWorldHiddenItemIds(
      ['badge-clara'],
      'rapport-bassin',
      ['note-vannes', 'badge-clara']
    );
    assert.deepEqual(hidden.sort(), ['badge-clara', 'note-vannes', 'rapport-bassin']);
  });

  it('selects stow-flight only when sprite, slot rect, and motion preference allow it', () => {
    assert.equal(
      resolveDiscoveryCloseAction({
        hasSpriteUrl: true,
        prefersReducedMotion: false,
        hasTargetSlotRect: true,
      }),
      'stow-flight'
    );
    assert.equal(
      resolveDiscoveryCloseAction({
        hasSpriteUrl: true,
        prefersReducedMotion: true,
        hasTargetSlotRect: true,
      }),
      'commit-immediately'
    );
    assert.equal(
      resolveDiscoveryCloseAction({
        hasSpriteUrl: false,
        prefersReducedMotion: false,
        hasTargetSlotRect: true,
      }),
      'commit-immediately'
    );
    assert.equal(
      resolveDiscoveryCloseAction({
        hasSpriteUrl: true,
        prefersReducedMotion: false,
        hasTargetSlotRect: false,
      }),
      'commit-immediately'
    );
  });
});
