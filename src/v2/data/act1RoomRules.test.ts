import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getAct1StabilizationRatio,
  getHotspotStatus,
  getAct1RoomGuideMessage,
} from './act1RoomRules.ts';
import { ACT1_ITEMS, ACT1_STABILIZATION_REPORTS } from './act1Data.ts';
import type { RoomHotspot } from '../types.ts';

const BADGE_HOTSPOT: RoomHotspot = {
  id: 'badge-clara',
  label: "Badge d'accès",
  subtitle: 'Bureau',
  kind: 'item',
  x: 17,
  y: 86,
  itemId: 'badge-clara',
};

const N1_HOTSPOT: RoomHotspot = {
  id: 'station-n1',
  label: 'Tablette de relevé',
  subtitle: 'Niveau 1',
  kind: 'puzzle',
  x: 10,
  y: 79,
  puzzleLevel: 1,
  stationVariant: 'tablet',
  requiresItemId: 'badge-clara',
};

const N2_HOTSPOT: RoomHotspot = {
  id: 'station-n2',
  label: 'Panneau des vannes',
  subtitle: 'Niveau 2',
  kind: 'puzzle',
  x: 29,
  y: 56,
  puzzleLevel: 2,
  stationVariant: 'valves',
};

const EXIT_HOTSPOT: RoomHotspot = {
  id: 'exit-hydra-core',
  label: 'Sas vers HYDRA',
  subtitle: 'Acte II',
  kind: 'exit',
  x: 88,
  y: 54,
};

describe('act1RoomRules', () => {
  it('computes progressive stabilization ratios', () => {
    assert.equal(getAct1StabilizationRatio(1, false), 0);
    assert.equal(getAct1StabilizationRatio(2, false), 0.34);
    assert.equal(getAct1StabilizationRatio(3, false), 0.68);
    assert.equal(getAct1StabilizationRatio(3, true), 1);
  });

  it('requires badge-clara on level 1 in normal mode, then unlocks N1 once collected', () => {
    const beforeBadge = {
      currentLevel: 1 as const,
      act1Completed: false,
      collectedItems: [],
      isDevMode: false,
    };
    assert.equal(getHotspotStatus(BADGE_HOTSPOT, beforeBadge), 'active-objective');
    assert.equal(getHotspotStatus(N1_HOTSPOT, beforeBadge), 'locked');
    assert.equal(getHotspotStatus(N2_HOTSPOT, beforeBadge), 'locked');

    const afterBadge = {
      ...beforeBadge,
      collectedItems: ['badge-clara'],
    };
    assert.equal(getHotspotStatus(BADGE_HOTSPOT, afterBadge), 'collected');
    assert.equal(getHotspotStatus(N1_HOTSPOT, afterBadge), 'active-objective');
  });

  it('enforces the exact same badge, station, exit, and NAÏA rules in teacher mode as in student mode', () => {
    const devStateBeforeBadge = {
      currentLevel: 1 as const,
      act1Completed: false,
      collectedItems: [],
      isDevMode: true,
    };
    assert.equal(getHotspotStatus(BADGE_HOTSPOT, devStateBeforeBadge), 'active-objective');
    assert.equal(getHotspotStatus(N1_HOTSPOT, devStateBeforeBadge), 'locked');
    assert.equal(getHotspotStatus(N2_HOTSPOT, devStateBeforeBadge), 'locked');
    assert.equal(getHotspotStatus(EXIT_HOTSPOT, devStateBeforeBadge), 'locked');
    assert.equal(getAct1RoomGuideMessage(devStateBeforeBadge).emotion, 'neutral');
    assert.match(getAct1RoomGuideMessage(devStateBeforeBadge).message, /tiroir/i);

    const devStateAfterBadge = {
      ...devStateBeforeBadge,
      collectedItems: ['badge-clara'],
    };
    assert.equal(getHotspotStatus(BADGE_HOTSPOT, devStateAfterBadge), 'collected');
    assert.equal(getHotspotStatus(N1_HOTSPOT, devStateAfterBadge), 'active-objective');
    assert.equal(getHotspotStatus(N2_HOTSPOT, devStateAfterBadge), 'locked');
    assert.equal(getHotspotStatus(EXIT_HOTSPOT, devStateAfterBadge), 'locked');
    assert.equal(getAct1RoomGuideMessage(devStateAfterBadge).emotion, 'neutral');
  });

  it('marks solved puzzles as completed and opens exit only after N3 completion', () => {
    const atLevel3 = {
      currentLevel: 3 as const,
      act1Completed: false,
      collectedItems: ['badge-clara'],
      isDevMode: false,
    };
    assert.equal(getHotspotStatus(N1_HOTSPOT, atLevel3), 'completed');
    assert.equal(getHotspotStatus(N2_HOTSPOT, atLevel3), 'completed');
    assert.equal(getHotspotStatus(EXIT_HOTSPOT, atLevel3), 'locked');

    const completed = {
      ...atLevel3,
      act1Completed: true,
    };
    assert.equal(getHotspotStatus(EXIT_HOTSPOT, completed), 'active-objective');
    assert.equal(getAct1RoomGuideMessage(completed).emotion, 'happy');
  });

  it('provides valid glossary terms and never leaks puzzle answers in stabilization reports', () => {
    const allowedAct1Terms = new Set([
      'IA',
      'Datacenter',
      'Refroidissement',
      'Serveur',
      'Hydrologie',
      'Eau indirecte',
      'Requête',
    ]);

    for (const item of ACT1_ITEMS) {
      assert.ok((item.glossaryTerms?.length ?? 0) >= 1, `Missing terms on ${item.id}`);
      for (const term of item.glossaryTerms ?? []) {
        assert.ok(allowedAct1Terms.has(term), `Unexpected term ${term}`);
      }
    }

    for (const lvl of [1, 2, 3] as const) {
      const report = ACT1_STABILIZATION_REPORTS[lvl];
      assert.ok(report, `Missing report for level ${lvl}`);
      assert.ok(report.glossaryTerms.length >= 1);
      for (const term of report.glossaryTerms) {
        assert.ok(allowedAct1Terms.has(term), `Unexpected report term ${term}`);
      }
      const combinedText = `${report.title} ${report.summary}`;
      assert.equal(/12\s*mL/i.test(combinedText), false);
      assert.equal(/135\s*L\/s/i.test(combinedText), false);
      assert.equal(/capteur\s*c/i.test(combinedText), false);
      assert.equal(/zone industrielle/i.test(combinedText), false);
    }
  });
});
