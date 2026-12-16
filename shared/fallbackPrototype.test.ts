import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSoberBlueprintDataUri,
  FALLBACK_PROTOTYPE_DATA_URI,
} from './fallbackPrototype';

function decodeSvgDataUri(uri: string): string {
  const prefix = 'data:image/svg+xml;charset=utf-8,';
  assert.ok(uri.startsWith(prefix), 'Expected SVG UTF-8 data URI');
  return decodeURIComponent(uri.slice(prefix.length));
}

test('FALLBACK_PROTOTYPE_DATA_URI uses Protocole Hydra branding', () => {
  const svg = decodeSvgDataUri(FALLBACK_PROTOTYPE_DATA_URI);
  assert.match(svg, /BREVET PROTOCOLE HYDRA/);
  assert.doesNotMatch(svg, /DERNIÈRE SOURCE/i);
});

test('buildSoberBlueprintDataUri includes proper French accents, branding, and % spacing', () => {
  const svgSober = decodeSvgDataUri(
    buildSoberBlueprintDataUri({
      title: '',
      description: 'Circuit fermé thermique avec irrigation solaire et vannes connectées',
      waterSaved: '42 000',
      score: 85,
      patentNumber: 'FR-2026-01',
      inventor: 'Binôme Alpha',
      isSoberChoice: true,
    })
  );

  assert.match(svgSober, /Brevet Protocole Hydra/);
  assert.doesNotMatch(svgSober, /Dernière Source/i);
  assert.match(svgSober, /SCHÉMA SOBRE · 0 mL IA/);
  assert.match(svgSober, /ÉCONOMIE PROJETÉE/);
  assert.match(svgSober, /ARCHITECTURE VÉRIFIÉE/);
  assert.match(svgSober, />85 %</);

  const svgLocal = decodeSvgDataUri(
    buildSoberBlueprintDataUri({
      title: 'Système complet eau',
      description: 'recyclage circuit fermé chaleur thermique irrigation arrosage solaire',
      waterSaved: '15 000',
      score: 70,
      isSoberChoice: false,
    })
  );
  assert.match(svgLocal, /SCHÉMA TECHNIQUE LOCAL/);
  assert.match(svgLocal, /CIRCUIT FERMÉ/);
  assert.match(svgLocal, /Chaleur valorisée/);
  assert.match(svgLocal, /Arrosage de précision/);
  assert.match(svgLocal, /ÉNERGIE VERTE/);

  const svgNetwork = decodeSvgDataUri(
    buildSoberBlueprintDataUri({
      title: 'Réseau intelligent',
      description: 'vanne canalisation fuite reseau',
      waterSaved: '9 000',
      score: 60,
    })
  );
  assert.match(svgNetwork, /RÉSEAU &amp; VANNES/);
  assert.match(svgNetwork, /Régulation anti-fuites/);
});

test('buildSoberBlueprintDataUri never throws URIError when truncating emojis on UTF-16 boundaries', () => {
  // Emojis (surrogate pairs) positioned right across 18, 22, and 28 code-unit/code-point limits
  const emojiTitle = '💧'.repeat(35);
  const emojiInventor = 'A'.repeat(21) + '🌊🌊🌊';
  const emojiWater = '1'.repeat(17) + '💧💧💧';
  const emojiPatent = 'FR-' + '🚀'.repeat(25);

  const uri = buildSoberBlueprintDataUri({
    title: emojiTitle,
    description: 'capteur boucle fermée ' + '🌱'.repeat(40),
    waterSaved: emojiWater,
    score: 92,
    patentNumber: emojiPatent,
    inventor: emojiInventor,
    isSoberChoice: true,
  });

  const svg = decodeSvgDataUri(uri);
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes('</svg>'));
  assert.ok(svg.includes('💧'));
  assert.ok(svg.includes('🌊'));
});

test('buildSoberBlueprintDataUri strips lone UTF-16 surrogates and illegal XML 1.0 control characters', () => {
  const dirtyTitle = `Capteur\uD83D Eau\u0000\u0007\u000B\u001F\uDE00 Propre`;
  const dirtyInventor = `Agent\uD800\u0001Test\uDFFF`;
  const dirtyWater = `25\u0000 000\uD83D`;

  const uri = buildSoberBlueprintDataUri({
    title: dirtyTitle,
    description: 'filtration\u0000\uD83D boucle',
    waterSaved: dirtyWater,
    score: 77,
    patentNumber: 'FR-\u0008\uD83D-01',
    inventor: dirtyInventor,
  });

  const svg = decodeSvgDataUri(uri);
  assert.doesNotMatch(svg, /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/);
  assert.match(svg, /Capteur Eau Propre/);
  assert.match(svg, /AgentTest/);
});
