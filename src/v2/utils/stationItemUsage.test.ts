import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveStationDocumentContext,
  resolveKeyScanRitual,
  getEffectiveUsedItemIds,
  resolveInventoryItemStatus,
  resolvePersistentScannedTargets,
  resolveRoomScannerCost,
  selectNextScannerTargetItem,
  getKeyGateNaiaPrompt,
} from './stationItemUsage.ts';
import { ACT1_HOTSPOTS, ACT1_ITEMS } from '../data/act1Data.ts';
import { SALLE2_HOTSPOTS, SALLE2_ITEMS } from '../data/act2CoreData.ts';
import { SALLE3_HOTSPOTS, SALLE3_ITEMS } from '../data/act2GovData.ts';
import { SALLE4_HOTSPOTS, SALLE4_ITEMS } from '../data/act3SymbioseData.ts';

describe('stationItemUsage', () => {
  it('triggers key scan ritual on first access to tablet after collecting badge-clara', () => {
    const tabletHotspot = ACT1_HOTSPOTS.find((h) => h.id === 'station-n1')!;

    // Before collecting badge -> no ritual (station is locked)
    const beforeCollect = resolveKeyScanRitual({
      hotspot: tabletHotspot,
      roomItems: ACT1_ITEMS,
      collectedItems: [],
      usedItemIds: [],
      currentLevel: 1,
      roomCompleted: false,
    });
    assert.equal(beforeCollect.shouldPlayRitual, false);
    assert.equal(beforeCollect.keyItem, null);

    // First click after collecting badge -> ritual plays!
    const firstAccess = resolveKeyScanRitual({
      hotspot: tabletHotspot,
      roomItems: ACT1_ITEMS,
      collectedItems: ['badge-clara'],
      usedItemIds: [],
      currentLevel: 1,
      roomCompleted: false,
    });
    assert.equal(firstAccess.shouldPlayRitual, true);
    assert.equal(firstAccess.keyItem?.id, 'badge-clara');

    // Subsequent click after badge is marked used -> no repeat ritual
    const secondAccess = resolveKeyScanRitual({
      hotspot: tabletHotspot,
      roomItems: ACT1_ITEMS,
      collectedItems: ['badge-clara'],
      usedItemIds: ['badge-clara'],
      currentLevel: 1,
      roomCompleted: false,
    });
    assert.equal(secondAccess.shouldPlayRitual, false);

    // If level 1 is already solved -> no ritual
    const afterSolved = resolveKeyScanRitual({
      hotspot: tabletHotspot,
      roomItems: ACT1_ITEMS,
      collectedItems: ['badge-clara'],
      usedItemIds: [],
      currentLevel: 2,
      roomCompleted: false,
    });
    assert.equal(afterSolved.shouldPlayRitual, false);
  });

  it('marks key item as effectively used once the required puzzle level is passed or explicitly used', () => {
    const atLevel1Unused = getEffectiveUsedItemIds({
      roomItems: ACT1_ITEMS,
      roomHotspots: ACT1_HOTSPOTS,
      collectedItems: ['badge-clara'],
      explicitUsedIds: [],
      currentLevel: 1,
      roomCompleted: false,
    });
    assert.deepEqual(atLevel1Unused, []);

    const atLevel1Explicit = getEffectiveUsedItemIds({
      roomItems: ACT1_ITEMS,
      roomHotspots: ACT1_HOTSPOTS,
      collectedItems: ['badge-clara'],
      explicitUsedIds: ['badge-clara'],
      currentLevel: 1,
      roomCompleted: false,
    });
    assert.deepEqual(atLevel1Explicit, ['badge-clara']);

    const atLevel2Auto = getEffectiveUsedItemIds({
      roomItems: ACT1_ITEMS,
      roomHotspots: ACT1_HOTSPOTS,
      collectedItems: ['badge-clara'],
      explicitUsedIds: [],
      currentLevel: 2,
      roomCompleted: false,
    });
    assert.deepEqual(atLevel2Auto, ['badge-clara']);
  });

  it('resolves linked clue documents and missing room documents for each station across all 4 rooms', () => {
    // Level 1: badge-clara is a key item, not a clue document
    const n1Ctx = resolveStationDocumentContext(
      1,
      ACT1_ITEMS,
      ACT1_HOTSPOTS,
      ['badge-clara']
    );
    assert.equal(n1Ctx.requiredKeyItem?.id, 'badge-clara');
    assert.equal(n1Ctx.linkedItems.length, 0);

    // Level 2: note-vannes is linked to Level 2
    const n2Missing = resolveStationDocumentContext(
      2,
      ACT1_ITEMS,
      ACT1_HOTSPOTS,
      ['badge-clara']
    );
    assert.equal(n2Missing.linkedItems.length, 1);
    assert.equal(n2Missing.collectedLinkedItems.length, 0);
    assert.equal(n2Missing.missingLinkedItems[0].id, 'note-vannes');

    const n2Collected = resolveStationDocumentContext(
      2,
      ACT1_ITEMS,
      ACT1_HOTSPOTS,
      ['badge-clara', 'note-vannes']
    );
    assert.equal(n2Collected.collectedLinkedItems.length, 1);
    assert.equal(n2Collected.collectedLinkedItems[0].id, 'note-vannes');
    assert.equal(n2Collected.missingLinkedItems.length, 0);

    // Level 8: schema-chaleur (relatedLevel: 8)
    const n8Ctx = resolveStationDocumentContext(
      8,
      SALLE2_ITEMS,
      SALLE2_HOTSPOTS,
      ['schema-chaleur']
    );
    assert.equal(n8Ctx.collectedLinkedItems.length, 1);
    assert.equal(n8Ctx.collectedLinkedItems[0].id, 'schema-chaleur');

    // Level 9: two linked documents (audit-stockage + rapport-quartier-nord)
    const n9Partial = resolveStationDocumentContext(
      9,
      SALLE3_ITEMS,
      SALLE3_HOTSPOTS,
      ['audit-stockage']
    );
    assert.equal(n9Partial.linkedItems.length, 2);
    assert.equal(n9Partial.collectedLinkedItems.length, 1);
    assert.equal(n9Partial.missingLinkedItems.length, 1);
    assert.equal(n9Partial.missingLinkedItems[0].id, 'rapport-quartier-nord');

    // Level 13: guide-prompt-sobre
    const n13Ctx = resolveStationDocumentContext(
      13,
      SALLE4_ITEMS,
      SALLE4_HOTSPOTS,
      []
    );
    assert.equal(n13Ctx.missingLinkedItems.length, 1);
    assert.equal(n13Ctx.missingLinkedItems[0].id, 'guide-prompt-sobre');
  });

  it('resolves inventory item lifecycle statuses (uncollected, key-ready, key-used, clue-active, clue-resolved, lore)', () => {
    const badge = ACT1_ITEMS.find((i) => i.id === 'badge-clara')!;
    const noteVannes = ACT1_ITEMS.find((i) => i.id === 'note-vannes')!;
    const plansBassin = ACT1_ITEMS.find((i) => i.id === 'rapport-bassin')!;

    assert.equal(
      resolveInventoryItemStatus({
        item: badge,
        isCollected: false,
        usedItemIds: [],
        currentLevel: 1,
        roomCompleted: false,
      }),
      'uncollected'
    );

    assert.equal(
      resolveInventoryItemStatus({
        item: badge,
        isCollected: true,
        usedItemIds: [],
        currentLevel: 1,
        roomCompleted: false,
      }),
      'key-ready'
    );

    assert.equal(
      resolveInventoryItemStatus({
        item: badge,
        isCollected: true,
        usedItemIds: ['badge-clara'],
        currentLevel: 1,
        roomCompleted: false,
      }),
      'key-used'
    );

    // Clue collected before its level -> lore/collected archive until active
    assert.equal(
      resolveInventoryItemStatus({
        item: noteVannes,
        isCollected: true,
        usedItemIds: [],
        currentLevel: 1,
        roomCompleted: false,
      }),
      'lore'
    );

    // Clue on its exact active level -> clue-active
    assert.equal(
      resolveInventoryItemStatus({
        item: noteVannes,
        isCollected: true,
        usedItemIds: [],
        currentLevel: 2,
        roomCompleted: false,
      }),
      'clue-active'
    );

    // Clue after its level is completed -> clue-resolved
    assert.equal(
      resolveInventoryItemStatus({
        item: noteVannes,
        isCollected: true,
        usedItemIds: [],
        currentLevel: 3,
        roomCompleted: false,
      }),
      'clue-resolved'
    );

    // General lore item without relatedLevel stays lore
    assert.equal(
      resolveInventoryItemStatus({
        item: plansBassin,
        isCollected: true,
        usedItemIds: [],
        currentLevel: 3,
        roomCompleted: true,
      }),
      'lore'
    );
  });

  it('charges 25 pts from the first scan while hidden items remain (including teacher mode), and stays free once clear or in visit mode', () => {
    assert.equal(resolveRoomScannerCost({ scanCountInRoom: 0, remainingCluesCount: 2 }), 25);
    assert.equal(resolveRoomScannerCost({ scanCountInRoom: 1, remainingCluesCount: 2 }), 25);
    assert.equal(resolveRoomScannerCost({ scanCountInRoom: 4, remainingCluesCount: 1 }), 25);
    assert.equal(
      resolveRoomScannerCost({ scanCountInRoom: 0, remainingCluesCount: 0 }),
      0
    );
    assert.equal(
      resolveRoomScannerCost({ scanCountInRoom: 2, roomCompleted: true, remainingCluesCount: 2 }),
      0
    );
    assert.equal(
      resolveRoomScannerCost({ scanCountInRoom: 3, visitMode: true, remainingCluesCount: 2 }),
      0
    );
    assert.equal(
      resolveRoomScannerCost({ scanCountInRoom: 3, isDevMode: true, remainingCluesCount: 2 }),
      25
    );
  });

  it('targets a single priority uncollected item per scan (key -> active level clue -> upcoming clue -> remaining)', () => {
    // At level 1 with nothing collected -> prioritizes key item badge-clara
    assert.equal(
      selectNextScannerTargetItem({
        roomItems: ACT1_ITEMS,
        roomHotspots: ACT1_HOTSPOTS,
        collectedItems: [],
        currentLevel: 1,
      })?.id,
      'badge-clara'
    );

    // At level 2 after badge-clara is collected -> prioritizes level-2 clue note-vannes
    assert.equal(
      selectNextScannerTargetItem({
        roomItems: ACT1_ITEMS,
        roomHotspots: ACT1_HOTSPOTS,
        collectedItems: ['badge-clara'],
        currentLevel: 2,
      })?.id,
      'note-vannes'
    );

    // At level 2 after badge-clara + note-vannes collected -> prioritizes upcoming level-3 clue journal-03h
    assert.equal(
      selectNextScannerTargetItem({
        roomItems: ACT1_ITEMS,
        roomHotspots: ACT1_HOTSPOTS,
        collectedItems: ['badge-clara', 'note-vannes'],
        currentLevel: 2,
      })?.id,
      'journal-03h'
    );

    // Skips already-scanned items so the player never pays twice for the same clue
    assert.equal(
      selectNextScannerTargetItem({
        roomItems: ACT1_ITEMS,
        roomHotspots: ACT1_HOTSPOTS,
        collectedItems: ['badge-clara'],
        scannedItemIds: ['note-vannes'],
        currentLevel: 2,
      })?.id,
      'journal-03h'
    );

    // Once all remaining uncollected items have been scanned -> returns null
    assert.equal(
      selectNextScannerTargetItem({
        roomItems: ACT1_ITEMS,
        roomHotspots: ACT1_HOTSPOTS,
        collectedItems: ['badge-clara'],
        scannedItemIds: ['note-vannes', 'journal-03h', 'rapport-bassin'],
        currentLevel: 2,
      }),
      null
    );

    // Once all items are collected -> returns null
    assert.equal(
      selectNextScannerTargetItem({
        roomItems: ACT1_ITEMS,
        roomHotspots: ACT1_HOTSPOTS,
        collectedItems: ACT1_ITEMS.map((i) => i.id),
        currentLevel: 3,
      }),
      null
    );
  });

  it('keeps persistent locator targets active until pickup and redirects closed containers cleanly', () => {
    // Scanned badge-clara inside closed desk drawer -> redirects persistent glow to drawer-desk
    const closedDrawer = resolvePersistentScannedTargets({
      roomItems: ACT1_ITEMS,
      roomHotspots: ACT1_HOTSPOTS,
      collectedItems: [],
      scannedItemIds: ['badge-clara', 'note-vannes'],
      openContainerIds: [],
    });
    assert.deepEqual(closedDrawer.containerIds, ['drawer-desk']);
    assert.deepEqual(closedDrawer.itemIds, ['note-vannes']);
    assert.deepEqual(closedDrawer.hotspotIds, ['note-vannes']);

    // Once drawer-desk opens -> transfers persistent glow from drawer to badge-clara itself
    const openDrawer = resolvePersistentScannedTargets({
      roomItems: ACT1_ITEMS,
      roomHotspots: ACT1_HOTSPOTS,
      collectedItems: [],
      scannedItemIds: ['badge-clara', 'note-vannes'],
      openContainerIds: ['drawer-desk'],
    });
    assert.deepEqual(openDrawer.containerIds, []);
    assert.deepEqual(openDrawer.itemIds, ['badge-clara', 'note-vannes']);
    assert.deepEqual(openDrawer.hotspotIds, ['badge-clara', 'note-vannes']);

    // Once items are picked up -> persistent cues clear automatically
    const afterPickup = resolvePersistentScannedTargets({
      roomItems: ACT1_ITEMS,
      roomHotspots: ACT1_HOTSPOTS,
      collectedItems: ['badge-clara', 'note-vannes'],
      scannedItemIds: ['badge-clara', 'note-vannes'],
      openContainerIds: ['drawer-desk'],
    });
    assert.deepEqual(afterPickup.containerIds, []);
    assert.deepEqual(afterPickup.itemIds, []);
    assert.deepEqual(afterPickup.hotspotIds, []);
  });

  it('keeps puzzle-linked field notes free of duplicate hintTip strings and keeps NAÏA hints prefix-free', async () => {
    const { HINTS } = await import('../../constants.ts');
    const allItems = [
      ...ACT1_ITEMS,
      ...SALLE2_ITEMS,
      ...SALLE3_ITEMS,
      ...SALLE4_ITEMS,
    ];

    for (const item of allItems) {
      assert.ok(item.detail.trim().length > 20, `Expected meaningful detail on ${item.id}`);
      if (item.relatedLevel !== undefined && item.kind !== 'key') {
        assert.equal(
          item.hintTip,
          undefined,
          `Puzzle-linked field note ${item.id} should not duplicate NAÏA hints via hintTip`
        );
      }
    }

    for (const [lvl, entry] of Object.entries(HINTS)) {
      const hintTexts = typeof entry === 'string' ? [entry] : Object.values(entry);
      for (const text of hintTexts) {
        assert.equal(
          /^\s*(astuce|indice)\s*:/i.test(text),
          false,
          `HINTS[${lvl}] should not start with a redundant "Astuce :" or "Indice :" prefix`
        );
      }
    }
  });

  it('resolves NAÏA lock-gate prompts for locked and scanning states with badge-specific copy and fallbacks', () => {
    const badge = ACT1_ITEMS.find((i) => i.id === 'badge-clara')!;

    const locked = getKeyGateNaiaPrompt(badge, 'locked');
    assert.equal(locked.emotion, 'neutral');
    assert.equal(locked.speakerLabel, 'NAÏA');
    assert.match(locked.message, /badge de Clara/i);
    assert.match(locked.message, /capteur/i);

    const scanning = getKeyGateNaiaPrompt(badge, 'scanning');
    assert.equal(scanning.emotion, 'happy');
    assert.equal(scanning.speakerLabel, 'NAÏA · Validé');
    assert.match(scanning.message, /Accès autorisé/i);

    const genericWithHolder = getKeyGateNaiaPrompt(
      {
        ...badge,
        holderName: 'Marc',
        gateLockedMessage: undefined,
        gateScanningMessage: undefined,
      },
      'locked'
    );
    assert.equal(genericWithHolder.emotion, 'neutral');
    assert.equal(genericWithHolder.speakerLabel, 'NAÏA');
    assert.match(genericWithHolder.message, /badge de Marc/i);

    const genericWithoutHolder = getKeyGateNaiaPrompt(
      {
        ...badge,
        shortLabel: 'Clé magnétique',
        holderName: undefined,
        gateLockedMessage: undefined,
        gateScanningMessage: undefined,
      },
      'locked'
    );
    assert.match(genericWithoutHolder.message, /Clé magnétique/);

    const genericScanning = getKeyGateNaiaPrompt(
      {
        ...badge,
        gateScanningMessage: undefined,
      },
      'scanning'
    );
    assert.equal(genericScanning.emotion, 'happy');
    assert.equal(genericScanning.speakerLabel, 'NAÏA · Validé');
    assert.match(genericScanning.message, /Ouverture du terminal/i);
  });
});



