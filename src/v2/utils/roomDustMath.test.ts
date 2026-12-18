import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoomDustMotes, type RoomDustZoneConfig } from './roomDustMath';
import { ACT1_STAGE_VISUALS } from '../data/act1Data';

const SAMPLE_ZONE: RoomDustZoneConfig = {
  id: 'sample-zone',
  layer: 'far',
  xMin: 20,
  xMax: 60,
  yMin: 15,
  yMax: 55,
  count: 24,
  minSizeCqw: 0.1,
  maxSizeCqw: 0.25,
  minPx: 1.2,
  maxPx: 3.8,
  minOpacity: 0.2,
  maxOpacity: 0.65,
  minPeriodSec: 16,
  maxPeriodSec: 30,
  driftXMinCqw: -1.5,
  driftXMaxCqw: 1.5,
  driftYMinCqh: -2.0,
  driftYMaxCqh: 1.0,
  swayCqw: 0.8,
  swayCqh: 0.6,
  crispRatio: 0.6,
  alertColors: ['#f1f5f9', '#fde2e2'],
  stabilizedColors: ['#fef3c7', '#fffbeb'],
  stabilizedOpacityScale: 1.1,
  seed: 42,
};

test('buildRoomDustMotes is deterministic and keeps every mote strictly within zone bounds', () => {
  const first = buildRoomDustMotes([SAMPLE_ZONE]);
  const second = buildRoomDustMotes([SAMPLE_ZONE]);

  assert.deepEqual(first, second);
  assert.equal(first.length, 24);

  const keys = new Set(first.map((m) => m.key));
  assert.equal(keys.size, 24);

  let crispCount = 0;
  let softCount = 0;

  for (const m of first) {
    assert.ok(m.xPct >= SAMPLE_ZONE.xMin && m.xPct <= SAMPLE_ZONE.xMax);
    assert.ok(m.yPct >= SAMPLE_ZONE.yMin && m.yPct <= SAMPLE_ZONE.yMax);
    assert.ok(m.sizeCqw >= SAMPLE_ZONE.minSizeCqw && m.sizeCqw <= SAMPLE_ZONE.maxSizeCqw);
    assert.ok(m.heightCqw > 0);
    assert.ok(m.opacity >= SAMPLE_ZONE.minOpacity && m.opacity <= SAMPLE_ZONE.maxOpacity);
    assert.ok(m.stabilizedOpacity >= 0 && m.stabilizedOpacity <= 1);
    assert.ok(
      m.durationSec >= SAMPLE_ZONE.minPeriodSec && m.durationSec <= SAMPLE_ZONE.maxPeriodSec
    );
    assert.ok(m.delaySec <= 0 && m.delaySec > -m.durationSec);
    assert.ok(SAMPLE_ZONE.alertColors.includes(m.alertColor));
    assert.ok(SAMPLE_ZONE.stabilizedColors.includes(m.stabilizedColor));
    assert.ok(m.twinkle1 >= 0.56 && m.twinkle1 <= 0.94);
    assert.ok(m.twinkle2 >= 0.48 && m.twinkle2 <= 0.88);
    assert.ok(m.startScale >= 0.78 && m.startScale <= 0.92);
    assert.ok(m.midScale >= 0.96 && m.midScale <= 1.04);
    assert.ok(m.peakScale >= 1.04 && m.peakScale <= 1.16);
    assert.ok(Number.isFinite(m.dx1Cqw) && Number.isFinite(m.dy1Cqh));
    assert.ok(Number.isFinite(m.dx2Cqw) && Number.isFinite(m.dy2Cqh));
    assert.ok(Number.isFinite(m.dx3Cqw) && Number.isFinite(m.dy3Cqh));
    assert.ok(m.dx4Cqw >= SAMPLE_ZONE.driftXMinCqw && m.dx4Cqw <= SAMPLE_ZONE.driftXMaxCqw);
    assert.ok(m.dy4Cqh >= SAMPLE_ZONE.driftYMinCqh && m.dy4Cqh <= SAMPLE_ZONE.driftYMaxCqh);
    if (m.style === 'crisp') crispCount++;
    else softCount++;
  }

  assert.ok(crispCount > 0 && softCount > 0);
});

test('buildRoomDustMotes handles empty lists, zero counts, and empty palettes safely', () => {
  assert.deepEqual(buildRoomDustMotes([]), []);
  assert.deepEqual(
    buildRoomDustMotes([{ ...SAMPLE_ZONE, count: 0 }]),
    []
  );
  assert.deepEqual(
    buildRoomDustMotes([{ ...SAMPLE_ZONE, count: -5 }]),
    []
  );

  const fallbackMotes = buildRoomDustMotes([
    { ...SAMPLE_ZONE, count: 2, alertColors: [], stabilizedColors: [] },
  ]);
  assert.equal(fallbackMotes.length, 2);
  for (const m of fallbackMotes) {
    assert.equal(m.alertColor, '#e2e8f0');
    assert.equal(m.stabilizedColor, '#e2e8f0');
  }
});

test('buildRoomDustMotes respects trapezoidal diagonal beam bounds when xMinBottom/xMaxBottom are set', () => {
  const beamZone: RoomDustZoneConfig = {
    ...SAMPLE_ZONE,
    id: 'diag-beam',
    xMin: 35,
    xMax: 55,
    xMinBottom: 45,
    xMaxBottom: 70,
    yMin: 10,
    yMax: 60,
    count: 30,
  };
  const motes = buildRoomDustMotes([beamZone]);
  assert.equal(motes.length, 30);

  for (const m of motes) {
    const v = (m.yPct - beamZone.yMin) / (beamZone.yMax - beamZone.yMin);
    const minX = beamZone.xMin + (beamZone.xMinBottom! - beamZone.xMin) * v;
    const maxX = beamZone.xMax + (beamZone.xMaxBottom! - beamZone.xMax) * v;
    assert.ok(m.xPct >= minX - 0.02 && m.xPct <= maxX + 0.02);
  }
});

test('ACT1_STAGE_VISUALS dustZones focus on exterior skylight shafts across far, mid, and close fore planes with 52 valid motes', () => {
  const zones = ACT1_STAGE_VISUALS.dustZones ?? [];
  assert.equal(zones.length, 5);

  const byLayer = {
    far: zones.filter((z) => z.layer === 'far'),
    mid: zones.filter((z) => z.layer === 'mid'),
    fore: zones.filter((z) => z.layer === 'fore'),
  };

  assert.ok(byLayer.far.length > 0);
  assert.ok(byLayer.mid.length > 0);
  assert.ok(byLayer.fore.length > 0);
  assert.ok(byLayer.fore.every((z) => (z.parallaxDepth ?? 0) > 1));

  assert.equal(buildRoomDustMotes(byLayer.far).length, 33);
  assert.equal(buildRoomDustMotes(byLayer.mid).length, 13);
  assert.equal(buildRoomDustMotes(byLayer.fore).length, 6);

  const all = buildRoomDustMotes(zones);
  assert.equal(all.length, 52);
  for (const m of all) {
    assert.ok(m.xPct >= 35 && m.xPct <= 100);
    assert.ok(m.yPct >= 0 && m.yPct <= 100);
    assert.ok(m.stabilizedOpacity >= m.opacity && m.stabilizedOpacity <= 1);
    assert.ok(m.delaySec <= 0 && m.delaySec > -m.durationSec);
  }
});
