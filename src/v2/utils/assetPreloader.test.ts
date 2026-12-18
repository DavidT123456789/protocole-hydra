import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOM_CONFIGS } from '../data/roomRegistry';
import { ACT1_TO_ACT2_CINEMATIC, PROLOGUE_CINEMATIC } from '../data/act1Data';
import { ACT2A_TO_2B_CINEMATIC } from '../data/act2CoreData';
import { ACT2_TO_3_CINEMATIC } from '../data/act2GovData';
import {
  computePoolEvictions,
  getCinematicAssetUrls,
  getRoomAssetUrls,
  getRoomPreloadPlan,
  getStagedRoomPreloadPlan,
  resolvePreloadBudget,
} from './assetPreloader';

const CINEMATICS = {
  'act1-to-2': ACT1_TO_ACT2_CINEMATIC,
  'act2a-to-2b': ACT2A_TO_2B_CINEMATIC,
  'act2-to-3': ACT2_TO_3_CINEMATIC,
};

test('getRoomAssetUrls includes all far/mid/near planes and item sprites without duplicates', () => {
  const salle2Urls = getRoomAssetUrls(ROOM_CONFIGS.salle2);
  assert.equal(new Set(salle2Urls).size, salle2Urls.length);

  assert.ok(salle2Urls.includes('/v2/rooms/salle2/far-alert.webp'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/far-stabilized.webp'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/mid-alert.webp'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/mid-stabilized.webp'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/near-alert.webp'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/near-stabilized.webp'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/fore-alert.svg'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/fore-stabilized.svg'));
  assert.ok(salle2Urls.includes('/v2/rooms/salle2/prop-dossier-climat.webp'));
  assert.ok(salle2Urls.includes('/v2/items/dossier-climat.webp?v=2'));
});

test('getRoomAssetUrls phase filtering isolates alert vs stabilized planes cleanly', () => {
  const alertOnly = getRoomAssetUrls(ROOM_CONFIGS.salle1, 'alert');
  assert.ok(alertOnly.includes('/v2/rooms/salle1/far-alert.webp?v=6'));
  assert.ok(!alertOnly.includes('/v2/rooms/salle1/far-alert.webp'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/mid-alert.webp?v=2'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/near-alert.webp?v=7'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/drawer-desk-open.webp?v=6'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/tablet-off.webp?v=23'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/tablet-alert.webp?v=23'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/tablet-cyan.webp?v=23'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/tablet-tactical.webp?v=23'));
  assert.ok(alertOnly.includes('/v2/rooms/salle1/prop-badge-clara.webp?v=2'));
  assert.ok(alertOnly.includes('/v2/items/badge-clara.webp?v=2'));
  assert.ok(!alertOnly.includes('/v2/rooms/salle1/far-stabilized.webp?v=6'));
  assert.ok(!alertOnly.includes('/v2/rooms/salle1/near-stabilized.webp?v=7'));

  const stabOnly = getRoomAssetUrls(ROOM_CONFIGS.salle2, 'stabilized');
  assert.ok(stabOnly.includes('/v2/rooms/salle2/far-stabilized.webp'));
  assert.ok(stabOnly.includes('/v2/rooms/salle2/fore-stabilized.svg'));
  assert.ok(stabOnly.includes('/v2/rooms/salle2/prop-dossier-climat-stabilized.webp'));
  assert.ok(!stabOnly.includes('/v2/rooms/salle2/far-alert.webp'));
  assert.ok(!stabOnly.includes('/v2/rooms/salle2/fore-alert.svg'));

  const salle2AlertOnly = getRoomAssetUrls(ROOM_CONFIGS.salle2, 'alert');
  assert.ok(salle2AlertOnly.includes('/v2/rooms/salle2/fore-alert.svg'));
  assert.ok(!salle2AlertOnly.includes('/v2/rooms/salle2/fore-stabilized.svg'));
});

test('getStagedRoomPreloadPlan prioritizes visible phase and bounds speculative next-room load to alert phase only', () => {
  const plan = getStagedRoomPreloadPlan('salle1', ROOM_CONFIGS, CINEMATICS);

  // Critical: current room alert planes + props + sprites
  assert.ok(plan.critical.includes('/v2/rooms/salle1/far-alert.webp?v=6'));
  assert.ok(plan.critical.includes('/v2/rooms/salle1/near-alert.webp?v=7'));
  assert.ok(!plan.critical.includes('/v2/rooms/salle1/far-stabilized.webp?v=6'));

  // Deferred: current room stabilized planes
  assert.ok(plan.deferred.includes('/v2/rooms/salle1/far-stabilized.webp?v=6'));
  assert.ok(plan.deferred.includes('/v2/rooms/salle1/near-stabilized.webp?v=7'));

  // Next: next cinematic + HYDRA portrait + next room alert planes ONLY (never next room stabilized!)
  assert.ok(plan.next.includes('/v2/cinematics/act1-to-2-1.webp'));
  assert.ok(plan.next.includes('/v2/characters/hydra-hostile.webp'));
  assert.ok(plan.next.includes('/v2/rooms/salle2/far-alert.webp'));
  assert.ok(plan.next.includes('/v2/rooms/salle2/prop-journal-baie.webp'));
  assert.ok(!plan.next.includes('/v2/rooms/salle2/far-stabilized.webp'));
  assert.ok(!plan.next.includes('/v2/rooms/salle2/mid-stabilized.webp'));

  // Visiting a completed room prefers stabilized planes in critical
  const visitPlan = getStagedRoomPreloadPlan('salle2', ROOM_CONFIGS, CINEMATICS, {
    preferStabilized: true,
  });
  assert.ok(visitPlan.critical.includes('/v2/rooms/salle2/far-stabilized.webp'));
  assert.ok(!visitPlan.critical.includes('/v2/rooms/salle2/far-alert.webp'));
});

test('getCinematicAssetUrls includes speaker portraits automatically', () => {
  const prologueAssets = getCinematicAssetUrls(PROLOGUE_CINEMATIC);
  assert.ok(prologueAssets.includes('/v2/cinematics/prologue-1.webp'));
  assert.ok(prologueAssets.includes('/v2/characters/hydra-hostile.webp'));

  const act2To3Assets = getCinematicAssetUrls(ACT2_TO_3_CINEMATIC);
  assert.ok(act2To3Assets.includes('/v2/characters/hydra-synced.webp'));
});

test('getRoomPreloadPlan remains backward compatible and salle4 has no next preload', () => {
  const plan1 = getRoomPreloadPlan('salle1', ROOM_CONFIGS, CINEMATICS);
  assert.ok(plan1.eager.includes('/v2/rooms/salle1/near-stabilized.webp?v=7'));
  assert.ok(plan1.background.includes('/v2/cinematics/act1-to-2-1.webp'));
  assert.ok(plan1.background.includes('/v2/rooms/salle2/far-alert.webp'));

  const plan4 = getRoomPreloadPlan('salle4', ROOM_CONFIGS, CINEMATICS);
  assert.equal(plan4.background.length, 0);

  assert.equal(ACT1_TO_ACT2_CINEMATIC.length, 3);
  assert.equal(ACT2A_TO_2B_CINEMATIC.length, 3);
  assert.equal(ACT2_TO_3_CINEMATIC.length, 3);

  const plan2 = getStagedRoomPreloadPlan('salle2', ROOM_CONFIGS, CINEMATICS);
  assert.ok(plan2.next.includes('/v2/cinematics/act2a-to-2b-2.webp'));
  assert.ok(plan2.next.includes('/v2/cinematics/act2a-to-2b-3.webp'));

  const allCinematicUrls = [
    ...PROLOGUE_CINEMATIC,
    ...ACT1_TO_ACT2_CINEMATIC,
    ...ACT2A_TO_2B_CINEMATIC,
    ...ACT2_TO_3_CINEMATIC,
  ].map((s) => s.imageUrl);

  assert.equal(
    new Set(allCinematicUrls).size,
    allCinematicUrls.length,
    'Every cinematic slide should use a distinct illustration'
  );

  for (const url of allCinematicUrls) {
    assert.ok(url.endsWith('.webp'), `Expected WebP cinematic URL, got ${url}`);
    assert.ok(!url.includes('salle3-alert.jpg'), 'Legacy flat salle3-alert.jpg must not be referenced');
    assert.ok(!url.includes('/v2/rooms/'), `Cinematic slide must not reuse a room backdrop: ${url}`);
    const diskPath = join(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(existsSync(diskPath), `Missing cinematic WebP asset on disk: ${url}`);
  }

  for (const actNum of [1, 2, 3, 4]) {
    const chapterPath = join(process.cwd(), 'public', 'chapters', `acte-${actNum}.webp`);
    assert.ok(existsSync(chapterPath), `Missing chapter backdrop on disk: /chapters/acte-${actNum}.webp`);
  }
});

test('computePoolEvictions strictly caps decoded cache and protects pinned active URLs', () => {
  const pinned = new Set(['a', 'b']);
  const { nextOrder, evicted } = computePoolEvictions(['a', 'c', 'b', 'd'], 'e', 3, pinned);

  // 'c' and 'd' are evicted (oldest non-pinned) to fit maxEntries=3 while keeping pinned 'a','b' and new 'e'
  assert.deepEqual(evicted, ['c', 'd']);
  assert.deepEqual(nextOrder, ['a', 'b', 'e']);

  // Touching an existing entry moves it to most recent without evicting
  const touched = computePoolEvictions(['x', 'y', 'z'], 'x', 3);
  assert.deepEqual(touched.evicted, []);
  assert.deepEqual(touched.nextOrder, ['y', 'z', 'x']);
});

test('resolvePreloadBudget reduces pool and disables idle prefetch on Save-Data or slow networks', () => {
  const normal = resolvePreloadBudget({ saveData: false, effectiveType: '4g', deviceMemory: 8 });
  assert.equal(normal.allowIdlePrefetch, true);
  assert.equal(normal.maxDecodedImages, 32);

  const saveData = resolvePreloadBudget({ saveData: true, effectiveType: '4g', deviceMemory: 8 });
  assert.equal(saveData.allowIdlePrefetch, false);
  assert.ok(saveData.maxDecodedImages < normal.maxDecodedImages);

  const lowMem = resolvePreloadBudget({ deviceMemory: 2 });
  assert.ok(lowMem.maxDecodedImages < normal.maxDecodedImages);
});

test('getRoomAssetUrls preloads all physical instrument WebPs in salle1 and salle3 and assets exist on disk', () => {
  const salle1Urls = getRoomAssetUrls(ROOM_CONFIGS.salle1, 'alert');
  const salle3Urls = getRoomAssetUrls(ROOM_CONFIGS.salle3, 'alert');

  const expectedSalle1Instruments = [
    '/v2/instruments/console-tablet-frame.webp?v=5',
    '/v2/instruments/console-valves-frame.webp',
    '/v2/instruments/console-holotable-slate-4x3.webp',
    '/v2/instruments/holo-city-map.webp',
    '/v2/instruments/flowmeter-inline.webp',
    '/v2/instruments/pipe-elbow.webp',
    '/v2/instruments/pipe-endcap.webp',
    '/v2/instruments/pipe-glass-h.webp',
    '/v2/instruments/pipe-glass-v.webp',
    '/v2/instruments/pipe-tee.webp',
    '/v2/instruments/valve-wheel.webp',
    '/v2/instruments/water-column.webp',
  ];

  for (const url of expectedSalle1Instruments) {
    assert.ok(salle1Urls.includes(url), `Missing salle1 preloaded instrument: ${url}`);
    const diskPath = join(process.cwd(), 'public', url.split('?')[0].replace(/^\//, ''));
    assert.ok(existsSync(diskPath), `Missing instrument file on disk: ${url}`);
  }

  assert.ok(
    salle3Urls.includes('/v2/instruments/water-column.webp'),
    'Salle 3 should preload water-column.webp for Dossier #3 (rebound)'
  );
});

function readWebpDimensions(diskPath: string): { width: number; height: number } {
  const buf = readFileSync(diskPath);
  const chunk = buf.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8X') {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8 ') {
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  throw new Error(`Unsupported WebP chunk header "${chunk}" in ${diskPath}`);
}

test('4K backdrop guardrail: Salle 1 far planes stay native 4K and Title HD layers keep full resolution', () => {
  const expectedMinDimensions: Array<{ relPath: string; minWidth: number; minHeight: number }> = [
    { relPath: 'v2/rooms/salle1/far-alert.webp', minWidth: 3774, minHeight: 2160 },
    { relPath: 'v2/rooms/salle1/far-stabilized.webp', minWidth: 3774, minHeight: 2160 },
    { relPath: 'v2/title/hd-layer-3-hydra.webp', minWidth: 3840, minHeight: 2160 },
    { relPath: 'v2/title/hd-layer-5-window.webp', minWidth: 3840, minHeight: 2160 },
  ];

  for (const spec of expectedMinDimensions) {
    const diskPath = join(process.cwd(), 'public', spec.relPath);
    assert.ok(existsSync(diskPath), `Missing high-res backdrop: ${spec.relPath}`);
    const { width, height } = readWebpDimensions(diskPath);
    assert.ok(
      width >= spec.minWidth && height >= spec.minHeight,
      `Resolution regression on ${spec.relPath}: expected >= ${spec.minWidth}x${spec.minHeight}, got ${width}x${height}`
    );
  }
});
