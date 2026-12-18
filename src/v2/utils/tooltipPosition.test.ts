import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampTooltipRectToBounds,
  computeViewportClampedTooltip,
  getHotspotTooltipAnchor,
  type RectLike,
} from './tooltipPosition.ts';
import { ACT1_INTERACTIVE_CONTAINERS } from '../data/act1Data.ts';
import { ROOM_CONFIGS, ROOM_ORDER } from '../data/roomRegistry.ts';

function makeRect(left: number, top: number, width: number, height: number): RectLike {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  };
}

describe('tooltipPosition', () => {
  it('anchors hotspots across all 4 rooms cleanly above or below without lateral bottom collisions', () => {
    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      for (const hotspot of cfg.hotspots) {
        const anchor = getHotspotTooltipAnchor(hotspot);
        assert.ok(
          anchor.placement === 'top' || anchor.placement === 'bottom',
          `Unexpected placement ${anchor.placement} for ${roomId}/${hotspot.id}`
        );
        assert.ok(anchor.className.length > 0);
      }
    }

    const s1 = new Map(ROOM_CONFIGS.salle1.hotspots.map((h) => [h.id, h]));
    const coffretAnchor = getHotspotTooltipAnchor(s1.get('note-vannes')!);
    assert.equal(coffretAnchor.placement, 'top');
    assert.ok(coffretAnchor.className.includes('left-1/2'));

    const tabletAnchor = getHotspotTooltipAnchor(s1.get('station-n1')!);
    assert.equal(tabletAnchor.placement, 'top');
    assert.ok(tabletAnchor.className.includes('left-0'));

    const exit1Anchor = getHotspotTooltipAnchor(s1.get('exit-hydra-core')!);
    assert.equal(exit1Anchor.placement, 'top');
    assert.ok(exit1Anchor.className.includes('right-0'));

    // Bottom hotspots (y > 84) anchor above instead of colliding sideways
    const badgeAnchor = getHotspotTooltipAnchor(s1.get('badge-clara')!);
    assert.equal(badgeAnchor.placement, 'top');
    assert.ok(badgeAnchor.className.includes('bottom-full'));

    for (const container of ACT1_INTERACTIVE_CONTAINERS) {
      for (const box of [
        container.closedHitbox,
        container.openWithItemHitbox,
        container.openEmptyHitbox,
      ]) {
        const anchor = getHotspotTooltipAnchor(box);
        assert.equal(anchor.placement, 'top');
        assert.ok(anchor.className.includes('bottom-full'));
      }
    }

    const s2 = new Map(ROOM_CONFIGS.salle2.hotspots.map((h) => [h.id, h]));
    assert.equal(getHotspotTooltipAnchor(s2.get('station-n7')!).placement, 'top');
    assert.equal(getHotspotTooltipAnchor(s2.get('journal-baie')!).placement, 'top');

    const s3 = new Map(ROOM_CONFIGS.salle3.hotspots.map((h) => [h.id, h]));
    assert.equal(getHotspotTooltipAnchor(s3.get('avis-juridique')!).placement, 'top');
    assert.ok(
      getHotspotTooltipAnchor(s3.get('exit-symbiose-observatory')!).className.includes('right-0')
    );

    const s4 = new Map(ROOM_CONFIGS.salle4.hotspots.map((h) => [h.id, h]));
    assert.equal(getHotspotTooltipAnchor(s4.get('carnet-agro')!).placement, 'top');
    assert.ok(
      getHotspotTooltipAnchor(s4.get('exit-mission-outro')!).className.includes('right-0')
    );
  });

  it('accounts for topCropRatio in cover-bottom wide viewports', () => {
    const s2 = new Map(ROOM_CONFIGS.salle2.hotspots.map((h) => [h.id, h]));
    const routingCore = s2.get('station-n6')!; // y=46, height=50 -> topEdge=21

    assert.equal(getHotspotTooltipAnchor(routingCore, { topCropRatio: 0 }).placement, 'top');
    assert.equal(getHotspotTooltipAnchor(routingCore, { topCropRatio: 0.2 }).placement, 'bottom');

    const topHotspot = getHotspotTooltipAnchor({ x: 50, y: 12, width: 10, height: 12 });
    assert.equal(topHotspot.placement, 'bottom');
    assert.ok(topHotspot.className.includes('top-full'));
  });

  it('clamps raw tooltip rect into stage bounds with scale and depth-aware parallax margins', () => {
    const stage = makeRect(100, 50, 1000, 562.5);

    // Depth-aware margins: far (0.25) -> padX = 10 + ceil(0.5*28*0.25) = 14; near (1.0) -> padX = 24
    const farPadX = 10 + Math.ceil(0.5 * 28 * 0.25);
    const nearPadX = 10 + Math.ceil(0.5 * 28 * 1.0);

    // Left overflow simulating "Coffret de maintenance" on far plane under scale 1.04
    const leftOverflow = makeRect(82, 200, 164, 30);
    const leftFix = clampTooltipRectToBounds(leftOverflow, stage, {
      scale: 1.04,
      padX: farPadX,
      padY: 12,
    });
    assert.ok(leftFix.dx > 0);
    assert.equal(leftFix.dy, 0);
    assert.ok(Math.abs(leftOverflow.left + leftFix.dx * 1.04 - (stage.left + farPadX)) < 0.05);

    // Near-plane right overflow reserves full 24px margin for 14px parallax swing
    const nearRightOverflow = makeRect(980, 200, 150, 30);
    const nearRightFix = clampTooltipRectToBounds(nearRightOverflow, stage, {
      scale: 1.04,
      padX: nearPadX,
      padY: 17,
    });
    assert.ok(nearRightFix.dx < 0);
    assert.ok(
      Math.abs(nearRightOverflow.right + nearRightFix.dx * 1.04 - (stage.right - nearPadX)) < 0.05
    );

    // Top and bottom overflows
    const topOverflow = makeRect(400, 40, 140, 30);
    assert.equal(clampTooltipRectToBounds(topOverflow, stage).dy, 22);

    const bottomOverflow = makeRect(400, 590, 140, 30);
    assert.equal(clampTooltipRectToBounds(bottomOverflow, stage).dy, -19.5);

    // Already inside bounds -> zero shift
    const inside = makeRect(300, 200, 140, 30);
    assert.deepEqual(clampTooltipRectToBounds(inside, stage), { dx: 0, dy: 0 });
  });

  it('clamps viewport portal tooltips horizontally and flips vertically when clipped', () => {
    const viewport = { width: 800, height: 600 };

    // Near right edge (e.g. Score tooltip in HUD)
    const rightTrigger = makeRect(730, 16, 40, 28);
    const rightResult = computeViewportClampedTooltip(
      rightTrigger,
      { width: 320, height: 80 },
      viewport,
      { preferredPlacement: 'bottom', gap: 10, margin: 12 }
    );
    assert.equal(rightResult.placement, 'bottom');
    assert.equal(rightResult.left, 800 - 320 - 12);
    assert.ok(rightResult.arrowLeft > 160);
    assert.ok(rightResult.arrowLeft <= 320 - 14);

    // Near left edge
    const leftTrigger = makeRect(10, 16, 36, 28);
    const leftResult = computeViewportClampedTooltip(
      leftTrigger,
      { width: 200, height: 40 },
      viewport,
      { preferredPlacement: 'bottom', gap: 10, margin: 12 }
    );
    assert.equal(leftResult.left, 12);
    assert.equal(leftResult.arrowLeft, 16);

    // Near top edge with preferred 'top' -> flips to 'bottom'
    const topTrigger = makeRect(350, 18, 60, 28);
    const flippedBottom = computeViewportClampedTooltip(
      topTrigger,
      { width: 224, height: 72 },
      viewport,
      { preferredPlacement: 'top', gap: 8, margin: 12 }
    );
    assert.equal(flippedBottom.placement, 'bottom');
    assert.equal(flippedBottom.top, 54);

    // Near bottom edge (e.g. InventoryDock on mobile when preferredPlacement='bottom') -> flips to 'top'
    const bottomDockTrigger = makeRect(180, 540, 44, 44);
    const flippedTop = computeViewportClampedTooltip(
      bottomDockTrigger,
      { width: 224, height: 72 },
      viewport,
      { preferredPlacement: 'bottom', gap: 10, margin: 12 }
    );
    assert.equal(flippedTop.placement, 'top');
    assert.equal(flippedTop.top, 540 - 10 - 72);
  });
});
