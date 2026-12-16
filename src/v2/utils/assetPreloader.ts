import type { RoomConfig } from '../data/roomRegistry';
import type { CinematicSlide, RoomId } from '../types';
import { getSecretVaultsForRoom } from './secretVaultRules';

export type RoomAssetPhase = 'alert' | 'stabilized' | 'all';
export type PreloadPriority = 'high' | 'normal' | 'idle';

export interface StagedRoomPreloadPlan {
  /** Assets needed immediately to paint the current room's visible state */
  critical: string[];
  /** Assets for the alternate state of the current room (e.g. stabilized planes warmed after initial paint) */
  deferred: string[];
  /** Next cinematic slides + destination room's alert planes/props only (bounded speculative window) */
  next: string[];
}

export interface PreloadBudget {
  maxDecodedImages: number;
  highConcurrency: number;
  normalConcurrency: number;
  idleConcurrency: number;
  allowIdlePrefetch: boolean;
}

const NEXT_ROOM_ID: Partial<Record<RoomId, RoomId>> = {
  salle1: 'salle2',
  salle2: 'salle3',
  salle3: 'salle4',
};

const NEXT_CINEMATIC_KEY: Partial<Record<RoomId, 'act1-to-2' | 'act2a-to-2b' | 'act2-to-3'>> = {
  salle1: 'act1-to-2',
  salle2: 'act2a-to-2b',
  salle3: 'act2-to-3',
};

const HYDRA_HOSTILE_PORTRAIT = '/v2/characters/hydra-hostile.webp';
const HYDRA_SYNCED_PORTRAIT = '/v2/characters/hydra-synced.webp';

const ACT1_BEZEL_AND_MAP_ASSETS: readonly string[] = [
  '/v2/instruments/console-tablet-frame.webp?v=5',
  '/v2/instruments/console-holotable-slate-4x3.webp',
  '/v2/instruments/holo-city-map.webp',
  '/v2/instruments/level1-batch-grid.webp',
  '/v2/instruments/level1-single-image.webp',
  '/v2/instruments/level1-water-jug-18l.webp',
  '/v2/instruments/level1-vial-ml.webp',
];

const LEVEL2_INSTRUMENT_ASSETS: readonly string[] = [
  '/v2/instruments/flowmeter-inline.webp',
  '/v2/instruments/pipe-elbow.webp',
  '/v2/instruments/pipe-endcap.webp',
  '/v2/instruments/pipe-flange.webp',
  '/v2/instruments/pipe-glass-h.webp',
  '/v2/instruments/pipe-glass-v.webp',
  '/v2/instruments/valve-wheel.webp',
];

const WATER_COLUMN_ASSET = '/v2/instruments/water-column.webp';

export const DEFAULT_MAX_DECODED_IMAGES = 32;

/**
 * Pure helper computing memory & concurrency budgets based on network/device constraints.
 */
export function resolvePreloadBudget(hints?: {
  saveData?: boolean;
  effectiveType?: string;
  deviceMemory?: number;
}): PreloadBudget {
  const saveData = Boolean(hints?.saveData);
  const slowNet = hints?.effectiveType === '2g' || hints?.effectiveType === 'slow-2g';
  const lowMem = typeof hints?.deviceMemory === 'number' && hints.deviceMemory <= 2;

  if (saveData || slowNet) {
    return {
      maxDecodedImages: 12,
      highConcurrency: 2,
      normalConcurrency: 1,
      idleConcurrency: 1,
      allowIdlePrefetch: false,
    };
  }

  if (lowMem) {
    return {
      maxDecodedImages: 14,
      highConcurrency: 3,
      normalConcurrency: 2,
      idleConcurrency: 1,
      allowIdlePrefetch: true,
    };
  }

  return {
    maxDecodedImages: DEFAULT_MAX_DECODED_IMAGES,
    highConcurrency: 6,
    normalConcurrency: 3,
    idleConcurrency: 2,
    allowIdlePrefetch: true,
  };
}

/**
 * Pure LRU pool eviction helper: moves `url` to most-recent and returns URLs to evict
 * when size exceeds `maxEntries`, never evicting URLs in `pinned`.
 */
export function computePoolEvictions(
  lruOrder: string[],
  url: string,
  maxEntries: number,
  pinned: ReadonlySet<string> = new Set()
): { nextOrder: string[]; evicted: string[] } {
  const nextOrder = lruOrder.filter((u) => u !== url);
  nextOrder.push(url);

  const evicted: string[] = [];
  if (nextOrder.length <= maxEntries) {
    return { nextOrder, evicted };
  }

  const kept: string[] = [];
  let excess = nextOrder.length - maxEntries;

  for (const candidate of nextOrder) {
    if (excess > 0 && candidate !== url && !pinned.has(candidate)) {
      evicted.push(candidate);
      excess -= 1;
    } else {
      kept.push(candidate);
    }
  }

  return { nextOrder: kept, evicted };
}

/**
 * Collects visual asset URLs needed to render a 2.5D room without flash.
 * - 'alert': far/mid/near alert planes + alert scene props + HUD item sprites
 * - 'stabilized': far/mid/near stabilized planes + stabilized scene props + HUD item sprites
 * - 'all': alert assets first, then stabilized assets (deduplicated)
 */
export function getRoomAssetUrls(room: RoomConfig, phase: RoomAssetPhase = 'all'): string[] {
  const urls = new Set<string>();

  const addAlert = () => {
    if (room.parallaxPlanes && room.parallaxPlanes.length > 0) {
      for (const plane of room.parallaxPlanes) {
        if (plane.alertSrc) urls.add(plane.alertSrc);
      }
    } else if (room.alertImageUrl) {
      urls.add(room.alertImageUrl);
    }
    if (room.alertImageUrl) urls.add(room.alertImageUrl);
    for (const item of room.items) {
      if (item.sceneProp?.src) urls.add(item.sceneProp.src);
    }
  };

  const addStabilized = () => {
    if (room.parallaxPlanes && room.parallaxPlanes.length > 0) {
      for (const plane of room.parallaxPlanes) {
        if (plane.stabilizedSrc) urls.add(plane.stabilizedSrc);
      }
    } else if (room.stabilizedImageUrl) {
      urls.add(room.stabilizedImageUrl);
    }
    if (room.stabilizedImageUrl) urls.add(room.stabilizedImageUrl);
    for (const item of room.items) {
      if (item.sceneProp?.stabilizedSrc) urls.add(item.sceneProp.stabilizedSrc);
    }
  };

  const addSprites = () => {
    urls.add('/v2/items/sonde-scanner.webp');
    for (const item of room.items) {
      if (item.spriteUrl) urls.add(item.spriteUrl);
      if (item.holderPortraitUrl) urls.add(item.holderPortraitUrl);
    }
    if (room.interactiveContainers) {
      for (const container of room.interactiveContainers) {
        if (container.closedFrontSrc) urls.add(container.closedFrontSrc);
        if (container.openPlaneSrc) urls.add(container.openPlaneSrc);
      }
    }
    for (const hotspot of room.hotspots) {
      if (hotspot.screenStates) {
        urls.add(hotspot.screenStates.offSrc);
        urls.add(hotspot.screenStates.lockedHoverSrc);
        urls.add(hotspot.screenStates.activeSrc);
        urls.add(hotspot.screenStates.completedSrc);
      }
    }
    if (room.id === 'salle1') {
      for (const instrumentUrl of ACT1_BEZEL_AND_MAP_ASSETS) {
        urls.add(instrumentUrl);
      }
      for (const instrumentUrl of LEVEL2_INSTRUMENT_ASSETS) {
        urls.add(instrumentUrl);
      }
    }
    for (const vault of getSecretVaultsForRoom(room.id)) {
      urls.add(vault.closedSrc);
      urls.add(vault.openSrc);
      if (vault.id === 'gpu_cost') {
        urls.add('/v2/gpu-challenge/hw-gpu-miniserver.webp');
        urls.add('/v2/gpu-challenge/hw-llm-cloud.webp');
        urls.add('/v2/gpu-challenge/hw-cpu-municipal.webp');
        urls.add(WATER_COLUMN_ASSET);
        urls.add('/v2/instruments/flowmeter-inline.webp');
        urls.add('/v2/instruments/pipe-glass-h.webp');
      } else if (vault.id === 'mutualization') {
        urls.add('/v2/gpu-challenge/hw-gpu-miniserver.webp');
        urls.add('/v2/gpu-challenge/hw-cpu-municipal.webp');
        urls.add('/v2/gpu-challenge/bldg-piscine.webp');
        urls.add('/v2/gpu-challenge/bldg-lycee.webp');
        urls.add('/v2/gpu-challenge/bldg-mairie.webp');
      } else if (vault.id === 'rebound') {
        urls.add(WATER_COLUMN_ASSET);
      }
    }
  };

  if (phase === 'alert') {
    addAlert();
    addSprites();
  } else if (phase === 'stabilized') {
    addStabilized();
    addSprites();
  } else {
    addAlert();
    addSprites();
    addStabilized();
  }

  return Array.from(urls);
}

/**
 * Collects slide images, optional parallax layers, and speaker portraits for a cinematic.
 */
export function getCinematicAssetUrls(slides: CinematicSlide[]): string[] {
  const urls = new Set<string>();
  for (const slide of slides) {
    if (slide.imageUrl) urls.add(slide.imageUrl);
    if (slide.layers) {
      for (const layer of slide.layers) {
        if (layer.src) urls.add(layer.src);
      }
    }
    if (slide.speaker === 'hydra') {
      urls.add(slide.hydraTone === 'synced' ? HYDRA_SYNCED_PORTRAIT : HYDRA_HOSTILE_PORTRAIT);
    }
  }
  return Array.from(urls);
}

/**
 * Splits preload URLs into 3 memory-conscious priority stages:
 * - critical: assets needed right now to render the room's visible phase
 * - deferred: alternate phase of the current room (warmed right after critical paints)
 * - next: upcoming cinematic + next room's alert planes/props ONLY (keeps VRAM/RAM bounded)
 */
export function getStagedRoomPreloadPlan(
  currentRoomId: RoomId,
  roomConfigs: Record<RoomId, RoomConfig>,
  cinematics: Partial<Record<'act1-to-2' | 'act2a-to-2b' | 'act2-to-3', CinematicSlide[]>>,
  options?: { preferStabilized?: boolean }
): StagedRoomPreloadPlan {
  const currentRoom = roomConfigs[currentRoomId];
  const preferStabilized = Boolean(options?.preferStabilized);

  const primaryPhase: RoomAssetPhase = preferStabilized ? 'stabilized' : 'alert';
  const secondaryPhase: RoomAssetPhase = preferStabilized ? 'alert' : 'stabilized';

  const criticalSet = new Set<string>(
    currentRoom ? getRoomAssetUrls(currentRoom, primaryPhase) : []
  );

  const deferredSet = new Set<string>();
  if (currentRoom) {
    for (const url of getRoomAssetUrls(currentRoom, secondaryPhase)) {
      if (!criticalSet.has(url)) {
        deferredSet.add(url);
      }
    }
  }

  const nextSet = new Set<string>();
  const nextCinematicKey = NEXT_CINEMATIC_KEY[currentRoomId];
  if (nextCinematicKey) {
    const slides = cinematics[nextCinematicKey] ?? [];
    for (const url of getCinematicAssetUrls(slides)) {
      if (!criticalSet.has(url) && !deferredSet.has(url)) {
        nextSet.add(url);
      }
    }
  }

  const nextRoomId = NEXT_ROOM_ID[currentRoomId];
  if (nextRoomId && roomConfigs[nextRoomId]) {
    // Warm ONLY the entry (alert) phase + sprites of the next room to cut speculative memory in half
    for (const url of getRoomAssetUrls(roomConfigs[nextRoomId], 'alert')) {
      if (!criticalSet.has(url) && !deferredSet.has(url)) {
        nextSet.add(url);
      }
    }
  }

  return {
    critical: Array.from(criticalSet),
    deferred: Array.from(deferredSet),
    next: Array.from(nextSet),
  };
}

/**
 * Legacy-compatible 2-bucket wrapper over `getStagedRoomPreloadPlan`.
 */
export function getRoomPreloadPlan(
  currentRoomId: RoomId,
  roomConfigs: Record<RoomId, RoomConfig>,
  cinematics: Partial<Record<'act1-to-2' | 'act2a-to-2b' | 'act2-to-3', CinematicSlide[]>>
): { eager: string[]; background: string[] } {
  const staged = getStagedRoomPreloadPlan(currentRoomId, roomConfigs, cinematics);
  return {
    eager: [...staged.critical, ...staged.deferred],
    background: staged.next,
  };
}

// ---------------------------------------------------------------------------
// Runtime Bounded Decoded Image Pool & Priority-Ordered Scheduler
// ---------------------------------------------------------------------------

interface QueueEntry {
  url: string;
  priority: PreloadPriority;
}

const PRIORITY_RANK: Record<PreloadPriority, number> = {
  high: 0,
  normal: 1,
  idle: 2,
};

const decodedPool = new Map<string, HTMLImageElement>();
let decodedLruOrder: string[] = [];
const inFlightUrls = new Set<string>();
const pinnedUrls = new Set<string>();
const pendingQueue: QueueEntry[] = [];
let activeRequests = 0;

function readRuntimeBudget(): PreloadBudget {
  if (typeof navigator === 'undefined') return resolvePreloadBudget();
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return resolvePreloadBudget({
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    deviceMemory: nav.deviceMemory,
  });
}

function retainDecodedImage(url: string, img: HTMLImageElement) {
  const { maxDecodedImages } = readRuntimeBudget();
  decodedPool.set(url, img);
  const { nextOrder, evicted } = computePoolEvictions(
    decodedLruOrder,
    url,
    maxDecodedImages,
    pinnedUrls
  );
  decodedLruOrder = nextOrder;

  for (const oldUrl of evicted) {
    const oldImg = decodedPool.get(oldUrl);
    if (oldImg) {
      // Release decoded bitmap handle for GC while HTTP disk cache keeps compressed WebP
      oldImg.onload = null;
      oldImg.onerror = null;
      decodedPool.delete(oldUrl);
    }
  }
}

function getConcurrencyLimitFor(priority: PreloadPriority, budget: PreloadBudget): number {
  if (priority === 'high') return budget.highConcurrency;
  if (priority === 'normal') return budget.normalConcurrency;
  return budget.idleConcurrency;
}

function pumpQueue() {
  if (typeof Image === 'undefined' || pendingQueue.length === 0) return;
  const budget = readRuntimeBudget();

  // Sort by priority (high -> normal -> idle) while preserving insertion order within same tier
  pendingQueue.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

  while (pendingQueue.length > 0) {
    const next = pendingQueue[0];
    const limit = getConcurrencyLimitFor(next.priority, budget);
    if (activeRequests >= limit) break;

    pendingQueue.shift();

    if (decodedPool.has(next.url) || inFlightUrls.has(next.url)) {
      continue;
    }

    inFlightUrls.add(next.url);
    activeRequests += 1;

    const img = new Image();
    img.decoding = 'async';
    try {
      (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority =
        next.priority === 'high' ? 'high' : next.priority === 'idle' ? 'low' : 'auto';
    } catch {
      // Ignore browsers without fetchPriority property
    }

    const finalize = (keepDecoded: boolean) => {
      inFlightUrls.delete(next.url);
      activeRequests = Math.max(0, activeRequests - 1);
      if (keepDecoded) {
        retainDecodedImage(next.url, img);
      }
      pumpQueue();
    };

    const handleLoaded = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finalize(true))
          .catch(() => finalize(true));
      } else {
        finalize(true);
      }
    };

    img.onload = handleLoaded;
    img.onerror = () => finalize(false);
    img.src = next.url;

    // Handle synchronous cache hits cleanly
    if (img.complete && img.naturalWidth > 0) {
      img.onload = null;
      img.onerror = null;
      handleLoaded();
    }
  }
}

function enqueueUrls(urls: string[], priority: PreloadPriority) {
  if (typeof Image === 'undefined' || urls.length === 0) return;

  for (const url of urls) {
    if (!url) continue;

    if (decodedPool.has(url)) {
      // Touch LRU order so active URLs stay hot
      const existing = decodedPool.get(url);
      if (existing) retainDecodedImage(url, existing);
      continue;
    }

    if (inFlightUrls.has(url)) continue;

    const existingIdx = pendingQueue.findIndex((item) => item.url === url);
    if (existingIdx !== -1) {
      // Promote priority if a higher-priority caller requests the same URL
      if (PRIORITY_RANK[priority] < PRIORITY_RANK[pendingQueue[existingIdx].priority]) {
        pendingQueue[existingIdx].priority = priority;
      }
      continue;
    }

    pendingQueue.push({ url, priority });
  }

  pumpQueue();
}

/**
 * Pins the current screen's active image URLs so background preloads never evict them
 * from the bounded decoded pool, and immediately trims stale entries above budget.
 */
export function pinActiveImageUrls(urls: string[]) {
  pinnedUrls.clear();
  for (const url of urls) {
    if (url) pinnedUrls.add(url);
  }

  const { maxDecodedImages } = readRuntimeBudget();
  if (decodedLruOrder.length > maxDecodedImages) {
    const kept: string[] = [];
    let excess = decodedLruOrder.length - maxDecodedImages;
    for (const candidate of decodedLruOrder) {
      if (excess > 0 && !pinnedUrls.has(candidate)) {
        const oldImg = decodedPool.get(candidate);
        if (oldImg) {
          oldImg.onload = null;
          oldImg.onerror = null;
          decodedPool.delete(candidate);
        }
        excess -= 1;
      } else {
        kept.push(candidate);
      }
    }
    decodedLruOrder = kept;
  }
}

/**
 * Returns true if `url` is already decoded and warm in the bounded pool.
 */
export function isImageDecoded(url: string): boolean {
  return decodedPool.has(url);
}

/**
 * Returns current decoded pool size (useful for diagnostics/testing).
 */
export function getDecodedPoolSize(): number {
  return decodedPool.size;
}

/**
 * Silently warms & pre-decodes images in a concurrency-limited, memory-bounded pool.
 * - 'eager' / 'high': immediate high-priority fetch + decode
 * - 'normal': secondary priority after high-priority queue drains
 * - 'idle': deferred via requestIdleCallback (skipped automatically on Save-Data / 2G)
 */
export function preloadImageUrls(
  urls: string[],
  mode: 'eager' | 'high' | 'normal' | 'idle' = 'eager'
): () => void {
  if (typeof window === 'undefined' || urls.length === 0) return () => {};

  if (mode === 'eager' || mode === 'high') {
    enqueueUrls(urls, 'high');
    return () => {};
  }

  if (mode === 'normal') {
    enqueueUrls(urls, 'normal');
    return () => {};
  }

  const budget = readRuntimeBudget();
  if (!budget.allowIdlePrefetch) {
    return () => {};
  }

  let cancelled = false;
  const runIdle = () => {
    if (cancelled) return;
    enqueueUrls(urls, 'idle');
  };

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof win.requestIdleCallback === 'function') {
    const handle = win.requestIdleCallback(runIdle, { timeout: 1400 });
    return () => {
      cancelled = true;
      win.cancelIdleCallback?.(handle);
      // Drop any still-queued idle entries for these URLs on room/view switch
      const urlSet = new Set(urls);
      for (let i = pendingQueue.length - 1; i >= 0; i--) {
        if (pendingQueue[i].priority === 'idle' && urlSet.has(pendingQueue[i].url)) {
          pendingQueue.splice(i, 1);
        }
      }
    };
  }

  const timer = window.setTimeout(runIdle, 350);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    const urlSet = new Set(urls);
    for (let i = pendingQueue.length - 1; i >= 0; i--) {
      if (pendingQueue[i].priority === 'idle' && urlSet.has(pendingQueue[i].url)) {
        pendingQueue.splice(i, 1);
      }
    }
  };
}
