import type { InventoryItem, PlayableLevel, RoomHotspot } from '../types';

export interface StationDocumentContext {
  /** All items in the room linked to this puzzle level (excluding key items that unlock access) */
  linkedItems: InventoryItem[];
  /** Items linked to this puzzle level that the player has already collected */
  collectedLinkedItems: InventoryItem[];
  /** Items linked to this puzzle level that are still uncollected in the room */
  missingLinkedItems: InventoryItem[];
  /** Key item required to unlock this station, if any */
  requiredKeyItem: InventoryItem | null;
}

/**
 * Resolves the documents/clues and key items associated with a puzzle station.
 */
export function resolveStationDocumentContext(
  puzzleLevel: PlayableLevel,
  roomItems: InventoryItem[],
  roomHotspots: RoomHotspot[],
  collectedItems: string[]
): StationDocumentContext {
  const collectedSet = new Set(collectedItems);
  const hotspot = roomHotspots.find((h) => h.puzzleLevel === puzzleLevel) ?? null;

  const requiredKeyItem =
    hotspot?.requiresItemId
      ? roomItems.find((item) => item.id === hotspot.requiresItemId) ?? null
      : null;

  const linkedItems = roomItems.filter(
    (item) => item.relatedLevel === puzzleLevel && item.kind !== 'key'
  );

  const collectedLinkedItems = linkedItems.filter((item) =>
    collectedSet.has(item.id)
  );
  const missingLinkedItems = linkedItems.filter(
    (item) => !collectedSet.has(item.id)
  );

  return {
    linkedItems,
    collectedLinkedItems,
    missingLinkedItems,
    requiredKeyItem,
  };
}

export interface KeyScanRitualDecision {
  /** Whether clicking this puzzle station should trigger the first-time key scan ritual */
  shouldPlayRitual: boolean;
  /** The key item being scanned, if any */
  keyItem: InventoryItem | null;
}

/**
 * Determines whether opening a puzzle station should play the contextual key-card scan ritual.
 * Triggers once when:
 * - The station requires a key item (`requiresItemId`),
 * - The player has collected that key item (or is in teacher mode with the item collected),
 * - The key item hasn't been marked as used yet,
 * - The station is not already completed.
 */
export function resolveKeyScanRitual(args: {
  hotspot: RoomHotspot;
  roomItems: InventoryItem[];
  collectedItems: string[];
  usedItemIds: string[];
  currentLevel: PlayableLevel;
  roomCompleted: boolean;
}): KeyScanRitualDecision {
  const {
    hotspot,
    roomItems,
    collectedItems,
    usedItemIds,
    currentLevel,
    roomCompleted,
  } = args;

  if (
    hotspot.kind !== 'puzzle' ||
    !hotspot.puzzleLevel ||
    !hotspot.requiresItemId
  ) {
    return { shouldPlayRitual: false, keyItem: null };
  }

  const isAlreadySolved =
    roomCompleted || hotspot.puzzleLevel < currentLevel;
  if (isAlreadySolved) {
    return { shouldPlayRitual: false, keyItem: null };
  }

  const keyItemId = hotspot.requiresItemId;
  if (!collectedItems.includes(keyItemId) || usedItemIds.includes(keyItemId)) {
    return { shouldPlayRitual: false, keyItem: null };
  }

  const keyItem = roomItems.find((i) => i.id === keyItemId) ?? null;
  if (!keyItem) {
    return { shouldPlayRitual: false, keyItem: null };
  }

  return {
    shouldPlayRitual: true,
    keyItem,
  };
}

/**
 * Computes the complete set of "used" key item IDs based on explicit usage history
 * and current level progression (e.g., if level > 1 or roomCompleted, badge-clara was already used).
 */
export function getEffectiveUsedItemIds(args: {
  roomItems: InventoryItem[];
  roomHotspots: RoomHotspot[];
  collectedItems: string[];
  explicitUsedIds: string[];
  currentLevel: PlayableLevel;
  roomCompleted: boolean;
}): string[] {
  const {
    roomHotspots,
    collectedItems,
    explicitUsedIds,
    currentLevel,
    roomCompleted,
  } = args;
  const used = new Set<string>(explicitUsedIds);

  for (const h of roomHotspots) {
    if (h.kind === 'puzzle' && h.requiresItemId && h.puzzleLevel) {
      const levelPassed = roomCompleted || currentLevel > h.puzzleLevel;
      if (levelPassed && collectedItems.includes(h.requiresItemId)) {
        used.add(h.requiresItemId);
      }
    }
  }

  return Array.from(used);
}

export type InventoryItemLifecycleStatus =
  | 'uncollected'
  | 'key-ready'
  | 'key-used'
  | 'clue-active'
  | 'clue-resolved'
  | 'lore';

/**
 * Resolves the pedagogical & visual lifecycle status of an inventory item in the room dock:
 * - uncollected: not yet picked up (or still flying to the dock)
 * - key-ready: physical access key collected and waiting to unlock its station
 * - key-used: physical access key already used to unlock its station
 * - clue-active: collected clue/lore directly linked to the current or upcoming puzzle level
 * - clue-resolved: collected clue/lore whose linked puzzle level has already been completed
 * - lore: collected general context archive without a specific level binding
 */
export function resolveInventoryItemStatus(args: {
  item: InventoryItem;
  isCollected: boolean;
  usedItemIds: string[];
  currentLevel: PlayableLevel;
  roomCompleted: boolean;
}): InventoryItemLifecycleStatus {
  const { item, isCollected, usedItemIds, currentLevel, roomCompleted } = args;

  if (!isCollected) {
    return 'uncollected';
  }

  if (item.kind === 'key') {
    const levelPassed =
      roomCompleted ||
      (item.relatedLevel !== undefined && currentLevel > item.relatedLevel);
    if (usedItemIds.includes(item.id) || levelPassed) {
      return 'key-used';
    }
    return 'key-ready';
  }

  if (item.relatedLevel !== undefined) {
    const levelPassed = roomCompleted || currentLevel > item.relatedLevel;
    if (levelPassed) {
      return 'clue-resolved';
    }
    if (currentLevel === item.relatedLevel) {
      return 'clue-active';
    }
    return 'lore';
  }

  return 'lore';
}

/**
 * Resolves the point cost of the next room scanner pulse:
 * - Visit mode, stabilized rooms, and rooms with no hidden items left are free (0 pts)
 *   so the scanner remains an accessible navigation aid for interactive stations and exits.
 * - While an active room still has hidden items to find, every targeted scan costs `costPoints`
 *   (default 25 pts, requiring at least `costPoints` in score to activate), including in teacher mode.
 */
export function resolveRoomScannerCost(args: {
  scanCountInRoom?: number;
  roomCompleted?: boolean;
  remainingCluesCount?: number;
  visitMode?: boolean;
  isDevMode?: boolean;
  costPoints?: number;
}): number {
  const {
    roomCompleted = false,
    remainingCluesCount = 1,
    visitMode = false,
    costPoints = 25,
  } = args;

  if (visitMode || roomCompleted || remainingCluesCount <= 0) {
    return 0;
  }

  return Math.max(0, costPoints);
}

/**
 * Selects the single highest-priority uncollected item to pinpoint during a paid targeted scan:
 * 1. An uncollected key item required by an active/locked station in the room.
 * 2. An uncollected clue item directly tied to the current active puzzle level.
 * 3. The earliest upcoming clue item tied to a later level in the room.
 * 4. Any remaining uncollected item in room order.
 */
export function selectNextScannerTargetItem(args: {
  roomItems: InventoryItem[];
  roomHotspots: RoomHotspot[];
  collectedItems: string[];
  scannedItemIds?: string[];
  currentLevel: PlayableLevel;
}): InventoryItem | null {
  const {
    roomItems,
    roomHotspots,
    collectedItems,
    scannedItemIds = [],
    currentLevel,
  } = args;
  const uncollected = roomItems.filter(
    (item) =>
      !collectedItems.includes(item.id) && !scannedItemIds.includes(item.id)
  );
  if (uncollected.length === 0) return null;

  const requiredKeyIds = new Set(
    roomHotspots
      .filter((h) => h.kind === 'puzzle' && h.requiresItemId)
      .map((h) => h.requiresItemId as string)
  );

  // 1. Key item required to unlock a station (prioritize current/earlier level first)
  const uncollectedKeys = uncollected.filter(
    (item) => item.kind === 'key' || requiredKeyIds.has(item.id)
  );
  if (uncollectedKeys.length > 0) {
    const activeKey = uncollectedKeys.find((item) =>
      roomHotspots.some(
        (h) =>
          h.kind === 'puzzle' &&
          h.requiresItemId === item.id &&
          h.puzzleLevel !== undefined &&
          h.puzzleLevel <= currentLevel
      )
    );
    return activeKey ?? uncollectedKeys[0];
  }

  // 2. Clue directly useful for the active puzzle level
  const activeClue = uncollected.find((item) => item.relatedLevel === currentLevel);
  if (activeClue) return activeClue;

  // 3. Earliest upcoming level clue
  const upcomingClues = uncollected
    .filter(
      (item) =>
        item.relatedLevel !== undefined && item.relatedLevel > currentLevel
    )
    .sort((a, b) => (a.relatedLevel ?? 99) - (b.relatedLevel ?? 99));
  if (upcomingClues.length > 0) return upcomingClues[0];

  // 4. Any remaining uncollected document / archive
  return uncollected[0];
}

export interface PersistentScannedTargets {
  /** Uncollected scanned item IDs currently exposed in the scene (for RGBA sceneProp glow) */
  itemIds: string[];
  /** Uncollected scanned hotspot IDs currently exposed in the scene (for hotspot ring glow) */
  hotspotIds: string[];
  /** Closed container IDs holding at least one uncollected scanned item */
  containerIds: string[];
}

/**
 * Resolves which scene targets should keep a persistent visual locator cue until pickup:
 * - If a scanned, uncollected item sits inside a closed container, redirect the persistent cue to that container.
 * - Once the container is opened (or if the item is directly in the room), glow the item/hotspot itself.
 * - Once collected (or hidden during pickup/flight), the persistent cue clears automatically.
 */
export function resolvePersistentScannedTargets(args: {
  roomItems: InventoryItem[];
  roomHotspots: RoomHotspot[];
  collectedItems: string[];
  scannedItemIds: string[];
  openContainerIds: string[];
}): PersistentScannedTargets {
  const {
    roomItems,
    roomHotspots,
    collectedItems,
    scannedItemIds,
    openContainerIds,
  } = args;

  const collectedSet = new Set(collectedItems);
  const scannedSet = new Set(scannedItemIds);
  const openSet = new Set(openContainerIds);

  const itemIds: string[] = [];
  const hotspotIds: string[] = [];
  const containerIds = new Set<string>();

  for (const item of roomItems) {
    if (!scannedSet.has(item.id) || collectedSet.has(item.id)) continue;
    const hotspot = roomHotspots.find(
      (h) => h.kind === 'item' && h.itemId === item.id
    );
    const containerId = hotspot?.containedIn ?? item.sceneProp?.containedIn;
    if (containerId && !openSet.has(containerId)) {
      containerIds.add(containerId);
      continue;
    }
    itemIds.push(item.id);
    if (hotspot) {
      hotspotIds.push(hotspot.id);
    }
  }

  return {
    itemIds,
    hotspotIds,
    containerIds: Array.from(containerIds),
  };
}

export interface KeyGateNaiaPrompt {
  emotion: 'neutral' | 'happy';
  speakerLabel: string;
  message: string;
}

/**
 * Resolves NAÏA's short contextual prompt shown beside a locked diegetic terminal
 * before and during the key-item scan ritual.
 */
export function getKeyGateNaiaPrompt(
  keyItem: InventoryItem,
  phase: 'locked' | 'scanning'
): KeyGateNaiaPrompt {
  if (phase === 'scanning') {
    return {
      emotion: 'happy',
      speakerLabel: 'NAÏA · Validé',
      message: keyItem.gateScanningMessage ?? 'Accès autorisé ! Ouverture du terminal…',
    };
  }

  return {
    emotion: 'neutral',
    speakerLabel: 'NAÏA',
    message:
      keyItem.gateLockedMessage ??
      (keyItem.holderName
        ? `Parfait, vous avez le badge de ${keyItem.holderName} ! Passez-le sur le capteur à droite pour ouvrir le terminal.`
        : `Parfait, vous avez ${keyItem.shortLabel} ! Passez-le sur le capteur pour ouvrir le terminal.`),
  };
}





