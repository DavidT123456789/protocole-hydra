import type { HotspotKind, HotspotStatus, InventoryItemKind } from '../types';

export type ItemSemanticTone = 'gold' | 'neutral' | 'emerald';

export type PropGlowTone = 'gold' | 'neutral';

export type RoomZoneToneKey = 'gold' | 'neutral' | 'cyan' | 'emerald' | 'locked';

/**
 * Single source of truth for item highlight semantics across:
 * - Room scene props & hover outlines (`SceneStageHotspots`)
 * - Room hover tooltips (`SceneStageTooltips`)
 * - Inventory Dock slots & tooltips (`InventoryDock`)
 * - Frameless item inspection showcase (`ItemInspectionShowcase`)
 *
 * Rules:
 * - Essential key items (`kind === 'key'`) -> `gold` (until used/resolved -> `emerald`)
 * - Standard clues & archives (`clue` / `lore`) -> `neutral` (ivory/slate, zero rainbow clutter)
 * - Resolved / used / completed items -> `emerald`
 */
export function resolvePropGlowTone(itemKind: InventoryItemKind): PropGlowTone {
  return itemKind === 'key' ? 'gold' : 'neutral';
}

export function resolveItemSemanticTone(
  itemKind: InventoryItemKind,
  resolved = false
): ItemSemanticTone {
  if (resolved) return 'emerald';
  return itemKind === 'key' ? 'gold' : 'neutral';
}

export function resolveRoomZoneToneKey(
  status: HotspotStatus,
  hotspotKind?: HotspotKind,
  itemKind?: InventoryItemKind
): RoomZoneToneKey {
  if (status === 'completed' || status === 'collected') return 'emerald';
  if (status === 'locked') return 'locked';
  if (hotspotKind === 'exit' && status === 'active-objective') return 'emerald';
  if (hotspotKind === 'item') {
    return itemKind === 'key' ? 'gold' : 'neutral';
  }
  if (status === 'active-objective') return 'cyan';
  return 'neutral';
}
