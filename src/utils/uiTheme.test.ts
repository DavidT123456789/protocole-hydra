import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ACT_MATERIAL_THEMES,
  getActMaterialTheme,
  getStationChassisTheme,
  getStationNaiaDockPlacement,
  getStationNaiaLeftOffsetClass,
  UI_BUTTONS,
  UI_SURFACES,
} from './uiTheme';
import type { StationThemeVariant } from '../v2/types';

test('getActMaterialTheme returns dedicated BD 2.5D material palette for each Act 1..4', () => {
  const actIds = [1, 2, 3, 4] as const;
  const materialNames = new Set<string>();
  for (const actId of actIds) {
    const theme = getActMaterialTheme(actId);
    assert.equal(theme.actId, actId);
    assert.ok(theme.hudBorderClass.length > 0);
    assert.ok(theme.dockBorderClass.length > 0);
    assert.ok(theme.accentLineHex.startsWith('#'));
    materialNames.add(theme.materialName);
  }
  assert.equal(materialNames.size, 4);
  assert.equal(getActMaterialTheme(null), ACT_MATERIAL_THEMES[1]);
});

test('getStationChassisTheme resolves all station variants and shifts to emerald when solved', () => {
  const variants: StationThemeVariant[] = [
    'tablet',
    'valves',
    'holotable',
    'datacenter',
    'workbench',
    'thermal',
    'governance',
    'charter',
    'agritech',
    'symbiose',
    'lab',
  ];

  for (const variant of variants) {
    const active = getStationChassisTheme(variant, false);
    assert.ok(active.frameBg.includes('bg-'));
    assert.ok(active.border.includes('border-'));
    assert.ok(active.rivetColor.startsWith('#'));

    const solved = getStationChassisTheme(variant, true);
    assert.equal(solved.actId, active.actId);
    assert.equal(solved.maxWidth, active.maxWidth);
    assert.ok(solved.border.includes('emerald'));
    assert.equal(solved.rivetColor, '#34d399');
  }
});

test('UI_SURFACES and UI_BUTTONS keep non-empty matte inked styling without glass blur', () => {
  assert.ok(UI_SURFACES.hudCluster.includes('bd-hud-plate'));
  assert.ok(!UI_SURFACES.hudCluster.includes('backdrop-blur'));
  assert.ok(UI_SURFACES.modal.includes('bd-chassis'));
  assert.ok(UI_BUTTONS.base.includes('rounded-lg'));
  assert.ok(UI_BUTTONS.amber.includes('border-'));
});

test('src/index.css places -webkit-backdrop-filter before backdrop-filter so production CSS retains standard blur', () => {
  const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  for (const className of ['.bd-chassis', '.bd-hud-plate']) {
    const match = css.match(new RegExp(`\\${className}\\s*\\{([^}]*)\\}`));
    assert.ok(match, `Expected ${className} rule in src/index.css`);
    const body = match[1];
    const webkitIdx = body.indexOf('-webkit-backdrop-filter:');
    const stdIdx = body.search(/(?:^|[;\s])backdrop-filter:/);
    assert.ok(webkitIdx !== -1 && stdIdx !== -1, `Expected both prefixed and standard backdrop-filter in ${className}`);
    assert.ok(
      webkitIdx < stdIdx,
      `${className} must declare -webkit-backdrop-filter before backdrop-filter for LightningCSS production builds`
    );
  }
});

test('Salle 1 (tablet, valves, holotable) and Salle 2–4 stations resolve HD illustrated console bezels', () => {
  assert.equal(
    getStationChassisTheme('tablet').illustratedBezel?.src,
    '/v2/instruments/console-tablet-frame.webp?v=5'
  );
  assert.equal(
    getStationChassisTheme('tablet', true).illustratedBezel?.src,
    '/v2/instruments/console-tablet-frame.webp?v=5'
  );
  assert.equal(
    getStationChassisTheme('holotable').illustratedBezel?.src,
    '/v2/instruments/console-holotable-slate-4x3.webp'
  );
  assert.equal(
    getStationChassisTheme('holotable').illustratedBezel?.naiaDockPlacement,
    'left'
  );
  assert.equal(
    getStationChassisTheme('valves').illustratedBezel?.src,
    '/v2/instruments/console-valves-frame.webp'
  );
  assert.equal(
    getStationChassisTheme('valves', true).illustratedBezel?.src,
    '/v2/instruments/console-valves-frame.webp'
  );
  assert.equal(
    getStationChassisTheme('datacenter').illustratedBezel?.src,
    '/v2/instruments/console-telemetry-frame.webp'
  );
  assert.equal(
    getStationChassisTheme('workbench').illustratedBezel?.src,
    '/v2/instruments/console-telemetry-frame.webp'
  );
  assert.equal(
    getStationChassisTheme('thermal', true).illustratedBezel?.src,
    '/v2/instruments/console-telemetry-frame.webp'
  );
  assert.equal(
    getStationChassisTheme('governance').illustratedBezel?.src,
    '/v2/instruments/console-audit-desk.webp'
  );
  assert.equal(
    getStationChassisTheme('charter', true).illustratedBezel?.src,
    '/v2/instruments/console-audit-desk.webp'
  );
  assert.equal(
    getStationChassisTheme('symbiose').illustratedBezel?.src,
    '/v2/instruments/console-symbiose-bench.webp'
  );
  assert.equal(
    getStationChassisTheme('lab').illustratedBezel?.src,
    '/v2/instruments/console-symbiose-bench.webp'
  );
  assert.equal(
    getStationChassisTheme('agritech').illustratedBezel?.src,
    '/v2/instruments/console-symbiose-bench.webp'
  );
});

test('getStationNaiaDockPlacement assigns upper-left dock across all 11 station variants', () => {
  const allVariants: StationThemeVariant[] = [
    'tablet',
    'valves',
    'holotable',
    'datacenter',
    'workbench',
    'thermal',
    'governance',
    'charter',
    'agritech',
    'symbiose',
    'lab',
  ];

  for (const variant of allVariants) {
    const active = getStationChassisTheme(variant);
    const solved = getStationChassisTheme(variant, true);
    assert.equal(
      getStationNaiaDockPlacement(active),
      'left',
      `expected ${variant} to dock NAÏA on the left`
    );
    assert.equal(
      getStationNaiaDockPlacement(solved),
      'left',
      `expected solved ${variant} to preserve left NAÏA dock`
    );

    if (active.illustratedBezel) {
      assert.ok(
        getStationNaiaLeftOffsetClass(active).includes('clamp('),
        `expected ${variant} illustrated bezel to define optical upper-third offset`
      );
    } else {
      assert.equal(getStationNaiaLeftOffsetClass(active), 'lg:mt-0');
    }
  }
});
