import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getRoomHotspotStatus,
  getRoomStabilizationRatio,
  getRoomVisualStage,
} from './roomRules.ts';
import { ROOM_CONFIGS, ROOM_ORDER, getRoomForLevel } from './roomRegistry.ts';
import { getHotspotTooltipAnchor } from '../utils/tooltipPosition.ts';
import { TERMS_DICTIONARY } from '../../components/TechTerm.tsx';
import type { PlayableLevel } from '../types.ts';

describe('roomRules & 4-room V2 registry', () => {
  it('maps every playable level 1..13 to its room', () => {
    for (let lvl = 1; lvl <= 13; lvl++) {
      const room = getRoomForLevel(lvl);
      assert.ok(room, `Expected room for level ${lvl}`);
    }
    assert.equal(getRoomForLevel(0), null);
    assert.equal(getRoomForLevel(14), null);
  });

  it('computes progressive stabilization ratios and discrete visual stages across rooms', () => {
    assert.equal(getRoomStabilizationRatio(4, 4, 8, false), 0);
    assert.equal(getRoomStabilizationRatio(6, 4, 8, false), 0.4);
    assert.equal(getRoomStabilizationRatio(8, 4, 8, true), 1);

    assert.equal(getRoomVisualStage(4, 4, 8, false), 0);
    assert.equal(getRoomVisualStage(8, 4, 8, false), 4);
    assert.equal(getRoomVisualStage(8, 4, 8, true), 5);

    assert.equal(getRoomVisualStage(9, 9, 10, false), 0);
    assert.equal(getRoomVisualStage(10, 9, 10, false), 1);
    assert.equal(getRoomVisualStage(10, 9, 10, true), 2);
  });

  it('enforces sequential progression and unlocks exit only after room completion', () => {
    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      const startState = {
        currentLevel: cfg.startLevel,
        roomCompleted: false,
        collectedItems: cfg.keyItemForLevel?.[cfg.startLevel]
          ? [cfg.keyItemForLevel[cfg.startLevel]!]
          : [],
        isDevMode: false,
      };

      const startPuzzle = cfg.hotspots.find((h) => h.puzzleLevel === cfg.startLevel);
      const endPuzzle = cfg.hotspots.find((h) => h.puzzleLevel === cfg.endLevel);
      const exitHotspot = cfg.hotspots.find((h) => h.kind === 'exit');

      assert.ok(startPuzzle, `Missing start puzzle hotspot in ${roomId}`);
      assert.ok(endPuzzle, `Missing end puzzle hotspot in ${roomId}`);
      assert.ok(exitHotspot, `Missing exit hotspot in ${roomId}`);

      assert.equal(
        getRoomHotspotStatus(startPuzzle, startState, { keyItemForLevel: cfg.keyItemForLevel }),
        'active-objective'
      );
      if (cfg.startLevel < cfg.endLevel) {
        assert.equal(
          getRoomHotspotStatus(endPuzzle, startState, { keyItemForLevel: cfg.keyItemForLevel }),
          'locked'
        );
      }
      assert.equal(
        getRoomHotspotStatus(exitHotspot, startState, { keyItemForLevel: cfg.keyItemForLevel }),
        'locked'
      );

      const completedState = {
        ...startState,
        currentLevel: cfg.endLevel,
        roomCompleted: true,
      };
      assert.equal(
        getRoomHotspotStatus(endPuzzle, completedState, { keyItemForLevel: cfg.keyItemForLevel }),
        'completed'
      );
      assert.equal(
        getRoomHotspotStatus(exitHotspot, completedState, { keyItemForLevel: cfg.keyItemForLevel }),
        'active-objective'
      );

      const devState = {
        currentLevel: cfg.startLevel,
        roomCompleted: false,
        collectedItems: [],
        isDevMode: true,
      };
      assert.equal(
        getRoomHotspotStatus(exitHotspot, devState, { keyItemForLevel: cfg.keyItemForLevel }),
        'locked'
      );
      if (cfg.startLevel < cfg.endLevel) {
        assert.equal(
          getRoomHotspotStatus(endPuzzle, devState, { keyItemForLevel: cfg.keyItemForLevel }),
          'locked'
        );
      }
      if (cfg.keyItemForLevel?.[cfg.startLevel]) {
        assert.equal(
          getRoomHotspotStatus(startPuzzle, devState, { keyItemForLevel: cfg.keyItemForLevel }),
          'locked'
        );
      }
    }
  });

  it('covers all TERMS_DICTIONARY terms across the 4 rooms with valid keys', () => {
    const validTerms = new Set(Object.keys(TERMS_DICTIONARY));
    const coveredTerms = new Set<string>();

    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      for (const item of cfg.items) {
        for (const term of item.glossaryTerms ?? []) {
          assert.ok(validTerms.has(term), `Unknown glossary term "${term}" on item ${item.id}`);
          coveredTerms.add(term);
        }
      }
      for (let lvl = cfg.startLevel; lvl <= cfg.endLevel; lvl++) {
        const report = cfg.reports[lvl as PlayableLevel];
        assert.ok(report, `Missing stabilization report for level ${lvl} in ${roomId}`);
        assert.ok(report.glossaryTerms.length >= 1);
        for (const term of report.glossaryTerms) {
          assert.ok(validTerms.has(term), `Unknown glossary term "${term}" on report N${lvl}`);
          coveredTerms.add(term);
        }
      }
    }

    for (const expectedTerm of validTerms) {
      assert.ok(coveredTerms.has(expectedTerm), `Glossary term "${expectedTerm}" is not referenced in any V2 room`);
    }
  });

  it('never leaks puzzle answers in stabilization reports (anti-triche)', () => {
    const forbiddenPatterns: Partial<Record<PlayableLevel, RegExp[]>> = {
      1: [/12\s*mL/i],
      2: [/135\s*L\/s/i],
      3: [/capteur\s*c/i, /zone industrielle/i],
      4: [/lule[åa]/i, /1[,.]08/i],
      5: [/00\s*[:h]\s*00/i, /06\s*[:h]\s*00/i],
      6: [/44\s*kWh/i, /10\s*000\s*000/i],
      7: [/dimm_b2/i, /15\s*L/i, /1\s*185/i],
      8: [/réseau de chaleur/i, /85\s*%/i],
      9: [/70\s*To/i, /australie/i, /quartier nord/i],
      10: [/transparence obligatoire/i, /chaleur fatale/i],
      11: [/`or`/i, /previsions/i, /aube/i],
      12: [/35\s*U/i, /40\s*U/i, /0\s*U/i],
      13: [/moteur de recherche/i, /one-shot/i],
    };

    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      for (let lvl = cfg.startLevel; lvl <= cfg.endLevel; lvl++) {
        const report = cfg.reports[lvl as PlayableLevel];
        assert.ok(report);
        const text = `${report.title} ${report.summary}`;
        for (const rx of forbiddenPatterns[lvl as PlayableLevel] ?? []) {
          assert.equal(rx.test(text), false, `Answer leak in N${lvl} report: ${rx}`);
        }
      }
    }
  });

  it('defines valid coordinates and tooltip anchors for all room hotspots', () => {
    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      assert.ok(cfg.hotspots.length >= 4, `Expected >=4 hotspots in ${roomId}`);
      for (const h of cfg.hotspots) {
        assert.ok(h.x > 0 && h.x < 100, `Invalid x=${h.x} on ${h.id}`);
        assert.ok(h.y > 0 && h.y < 100, `Invalid y=${h.y} on ${h.id}`);
        assert.ok((h.width ?? 10) > 0 && (h.height ?? 12) > 0);
        const anchor = getHotspotTooltipAnchor(h);
        assert.ok(anchor.className.length > 0);
      }
    }
  });

  it('defines existing transparent item sprites, 3-plane parallax assets, and welded sceneProps across all 4 rooms', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    assert.equal(
      fs.existsSync(path.join(publicDir, 'v2/rooms/patches')),
      false,
      'Legacy public/v2/rooms/patches directory should be deleted'
    );

    const removablePropIds: string[] = [];
    const fixedItemIds: string[] = [];

    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      const expectedPlaneOrder =
        roomId === 'salle1'
          ? ['far', 'mid', 'near']
          : ['far', 'mid', 'near', 'fore'];
      assert.ok(
        cfg.parallaxPlanes && cfg.parallaxPlanes.length === expectedPlaneOrder.length,
        `Room ${roomId} must define ${expectedPlaneOrder.length} parallax planes`
      );
      const planeIds = new Set(cfg.parallaxPlanes.map((p) => p.id));

      assert.deepEqual(
        cfg.parallaxPlanes.map((p) => p.id),
        expectedPlaneOrder,
        `Expected ordered [${expectedPlaneOrder.join(', ')}] parallax planes in ${roomId}`
      );
      for (let i = 1; i < cfg.parallaxPlanes.length; i++) {
        assert.ok(
          cfg.parallaxPlanes[i].depth > cfg.parallaxPlanes[i - 1].depth,
          `Expected strictly increasing parallax depth in ${roomId}`
        );
      }
      for (const plane of cfg.parallaxPlanes) {
        const alertPath = path.join(publicDir, plane.alertSrc.split('?')[0].replace(/^\//, ''));
        const stabPath = path.join(publicDir, plane.stabilizedSrc.split('?')[0].replace(/^\//, ''));
        assert.ok(fs.existsSync(alertPath), `Missing alert parallax plane ${alertPath}`);
        assert.ok(fs.existsSync(stabPath), `Missing stabilized parallax plane ${stabPath}`);
      }
      for (const hotspot of cfg.hotspots) {
        assert.ok(
          hotspot.layer && planeIds.has(hotspot.layer),
          `Hotspot ${hotspot.id} in multi-plane room ${roomId} must declare a valid layer`
        );
        assert.notEqual(
          hotspot.layer,
          'fore',
          `Decorative fore plane must not carry interactive hotspot ${hotspot.id} in ${roomId}`
        );
      }
      for (const mask of cfg.stageVisuals.revealMasks) {
        if (mask.layers) {
          assert.ok(mask.layers.length > 0, `Empty revealMask.layers in ${roomId}`);
          for (const layerId of mask.layers) {
            assert.ok(planeIds.has(layerId), `Invalid revealMask layer ${layerId} in ${roomId}`);
          }
        }
      }

      for (const item of cfg.items) {
        assert.ok(item.spriteUrl, `Missing spriteUrl on ${item.id}`);
        const spritePath = path.join(publicDir, item.spriteUrl.split('?')[0].replace(/^\//, ''));
        assert.ok(fs.existsSync(spritePath), `Missing sprite file ${spritePath}`);

        if (item.sceneProp) {
          removablePropIds.push(item.id);
          const sp = item.sceneProp;
          assert.ok(sp.left >= 0 && sp.left < 100 && sp.top >= 0 && sp.top < 100);
          assert.ok(sp.width > 0 && sp.height > 0);
          const propPath = path.join(publicDir, sp.src.split('?')[0].replace(/^\//, ''));
          assert.ok(fs.existsSync(propPath), `Missing sceneProp file ${propPath}`);
          if (sp.stabilizedSrc) {
            const stabPropPath = path.join(publicDir, sp.stabilizedSrc.split('?')[0].replace(/^\//, ''));
            assert.ok(fs.existsSync(stabPropPath), `Missing stabilized sceneProp ${stabPropPath}`);
          }
          assert.ok(planeIds.has(sp.layer), `sceneProp ${item.id} references unknown layer ${sp.layer}`);
          // Hotspot and sceneProp must be welded to the exact same parallax plane
          const matchingHotspot = cfg.hotspots.find((h) => h.itemId === item.id);
          assert.ok(matchingHotspot, `Missing hotspot for sceneProp item ${item.id}`);
          assert.equal(
            matchingHotspot.layer,
            sp.layer,
            `Hotspot ${matchingHotspot.id} layer (${matchingHotspot.layer}) must match sceneProp layer (${sp.layer})`
          );
        } else {
          fixedItemIds.push(item.id);
        }
      }
    }

    assert.equal(removablePropIds.length, 12, `Expected 12 removable sceneProps, got ${removablePropIds.length}`);
    assert.deepEqual(
      fixedItemIds.sort(),
      ['compteur-mw', 'journal-03h'],
      'Expected exactly the 2 fixed architectural items without sceneProp'
    );
  });

  it('prevents higher parallax layer hotspots from intercepting clicks on lower layer hotspots', () => {
    const rank: Record<string, number> = { far: 0, mid: 1, near: 2, fore: 3 };
    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      for (const lower of cfg.hotspots) {
        for (const higher of cfg.hotspots) {
          if (lower.id === higher.id) continue;
          if (rank[higher.layer ?? 'far'] <= rank[lower.layer ?? 'far']) continue;
          const hw = (higher.width ?? 10) / 2;
          const hh = (higher.height ?? 12) / 2;
          const coversCenter =
            lower.x >= higher.x - hw &&
            lower.x <= higher.x + hw &&
            lower.y >= higher.y - hh &&
            lower.y <= higher.y + hh;
          assert.equal(
            coversCenter,
            false,
            `Higher-layer hotspot ${higher.id} (${higher.layer}) overlaps center of ${lower.id} (${lower.layer}) in ${roomId}`
          );
        }
      }
    }
  });

  it('uses neutral for active room guidance and happy once a room is stabilized across all 4 rooms', () => {
    for (const roomId of ROOM_ORDER) {
      const cfg = ROOM_CONFIGS[roomId];
      for (let lvl = cfg.startLevel; lvl <= cfg.endLevel; lvl++) {
        const activeGuide = cfg.getGuideMessage({
          currentLevel: lvl as PlayableLevel,
          roomCompleted: false,
          collectedItems: [],
          isDevMode: false,
        });
        assert.equal(
          activeGuide.emotion,
          'neutral',
          `Expected neutral guidance in ${roomId} at level ${lvl}, got ${activeGuide.emotion}`
        );
      }

      const completedGuide = cfg.getGuideMessage({
        currentLevel: cfg.endLevel,
        roomCompleted: true,
        collectedItems: [],
        isDevMode: false,
      });
      assert.equal(
        completedGuide.emotion,
        'happy',
        `Expected happy guidance once ${roomId} is completed`
      );
    }
  });
});
