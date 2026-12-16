import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  GLOSSARY_TERM_IMAGES,
  getGlossaryTermImage,
  shouldShowGlossaryTermCode,
  getAdjacentGlossaryTerm,
} from './glossaryAssets';

function extractDictionaryKeysFromTechTerm(): string[] {
  const source = fs.readFileSync(
    path.resolve('src/components/TechTerm.tsx'),
    'utf8'
  );
  const dictStart = source.indexOf('export const TERMS_DICTIONARY');
  const dictEnd = source.indexOf('interface TechTermProps');
  assert.ok(dictStart !== -1 && dictEnd > dictStart, 'TERMS_DICTIONARY block must exist');
  const block = source.slice(dictStart, dictEnd);
  const matches = [...block.matchAll(/^\s*'([^']+)':\s*\{/gm)];
  return matches.map((m) => m[1]);
}

test('every TERMS_DICTIONARY entry has a mapped glossary illustration that exists on disk', () => {
  const dictKeys = extractDictionaryKeysFromTechTerm();
  assert.ok(dictKeys.length >= 25, `Expected at least 25 glossary terms, found ${dictKeys.length}`);
  assert.equal(getGlossaryTermImage('Eau indirecte'), '/v2/glossary/eau-indirecte.webp');
  assert.equal(getGlossaryTermImage('Télémétrie'), '/v2/glossary/telemetrie.webp');
  assert.equal(getGlossaryTermImage('Requête'), '/v2/glossary/requete.webp');

  for (const key of dictKeys) {
    const imgPath = getGlossaryTermImage(key);
    assert.ok(imgPath, `Missing glossary illustration mapping for "${key}"`);
    assert.match(imgPath, /^\/v2\/glossary\/[a-z0-9-]+\.webp$/);

    const diskPath = path.resolve('public', imgPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Glossary illustration file missing on disk: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 5000 && stat.size < 150_000, `Unexpected file size for ${diskPath}: ${stat.size}B`);
  }

  assert.equal(
    Object.keys(GLOSSARY_TERM_IMAGES).length,
    dictKeys.length,
    'GLOSSARY_TERM_IMAGES should not contain stale or unmapped terms'
  );
});

test('shouldShowGlossaryTermCode avoids duplicating identical or parenthesized labels', () => {
  assert.equal(shouldShowGlossaryTermCode('Algorithme', 'Algorithme'), false);
  assert.equal(shouldShowGlossaryTermCode('Prompt', 'prompt'), false);
  assert.equal(shouldShowGlossaryTermCode('PUE', 'Power Usage Effectiveness (PUE)'), false);
  assert.equal(shouldShowGlossaryTermCode('CPU', 'Processeur (CPU)'), false);
  assert.equal(shouldShowGlossaryTermCode('RAM', 'Mémoire Vive (RAM)'), false);
  assert.equal(shouldShowGlossaryTermCode('GPU', 'Processeur Graphique'), true);
  assert.equal(shouldShowGlossaryTermCode('LLM', 'Large Language Model'), true);
});

test('getAdjacentGlossaryTerm wraps cleanly across discovered terms', () => {
  const list = ['LLM', 'IA', 'Datacenter'];
  assert.equal(getAdjacentGlossaryTerm(list, 'LLM', 1), 'IA');
  assert.equal(getAdjacentGlossaryTerm(list, 'Datacenter', 1), 'LLM');
  assert.equal(getAdjacentGlossaryTerm(list, 'LLM', -1), 'Datacenter');
  assert.equal(getAdjacentGlossaryTerm(['LLM'], 'LLM', 1), null);
});

test('inlineGlossary registers aliases for Eau indirecte, Télémétrie, and Requête', () => {
  const source = fs.readFileSync(
    path.resolve('src/v2/utils/inlineGlossary.tsx'),
    'utf8'
  );
  assert.match(source, /'Eau indirecte':\s*\[[^\]]*'eau indirecte'/);
  assert.match(source, /Télémétrie:\s*\[[^\]]*'télémétrique'/);
  assert.match(source, /Requête:\s*\[[^\]]*'requêtes'/);
});
