import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  computeShortContentHash,
  createPublicAssetHasher,
  rewritePublicAssetUrls,
} from './publicAssetVersioning';

test('createPublicAssetHasher computes deterministic hashes and refreshes when file content changes', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hydra-assets-'));
  try {
    const glossaryDir = path.join(tmpDir, 'v2', 'glossary');
    fs.mkdirSync(glossaryDir, { recursive: true });
    const imgPath = path.join(glossaryDir, 'eau-indirecte.webp');

    const v1Bytes = Buffer.from('fake-webp-v1');
    fs.writeFileSync(imgPath, v1Bytes);

    const hasher = createPublicAssetHasher(tmpDir);
    const h1 = hasher.getHash('/v2/glossary/eau-indirecte.webp');
    assert.equal(h1, computeShortContentHash(v1Bytes));
    assert.match(h1!, /^[0-9a-f]{8}$/);

    // Rejects unknown files, traversal attempts, and non-versioned prefixes
    assert.equal(hasher.getHash('/v2/glossary/missing.webp'), undefined);
    assert.equal(hasher.getHash('/v2/../package.json'), undefined);
    assert.equal(hasher.getHash('/other/image.webp'), undefined);

    // Updating bytes changes the hash once invalidated or stat changes
    const v2Bytes = Buffer.from('fake-webp-v2-updated');
    fs.writeFileSync(imgPath, v2Bytes);
    hasher.invalidate(imgPath);
    const h2 = hasher.getHash('/v2/glossary/eau-indirecte.webp');
    assert.equal(h2, computeShortContentHash(v2Bytes));
    assert.notEqual(h2, h1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('rewritePublicAssetUrls appends content hashes in JS, HTML, CSS and replaces legacy ?v= tokens', () => {
  const hashes: Record<string, string> = {
    '/v2/glossary/eau-indirecte.webp': '11223344',
    '/v2/rooms/salle1/tablet-alert.webp': 'aabbccdd',
    '/v2/title/hd-composite.webp': '99887766',
    '/chapters/acte-1.webp': 'deadbeef',
  };
  const getHash = (p: string) => hashes[p];

  const input = [
    `const a = '/v2/glossary/eau-indirecte.webp';`,
    `const b = "/v2/rooms/salle1/tablet-alert.webp?v=12";`,
    `const c = \`/chapters/acte-1.webp\`;`,
    `<link rel="preload" as="image" href="/v2/title/hd-composite.webp" />`,
    `.bg { background-image: url(/chapters/acte-1.webp); }`,
    `const untouchedMissing = '/v2/unknown.webp';`,
    `const untouchedOtherQuery = '/v2/glossary/eau-indirecte.webp?foo=bar';`,
  ].join('\n');

  const output = rewritePublicAssetUrls(input, getHash);

  assert.ok(output.includes(`const a = '/v2/glossary/eau-indirecte.webp?v=11223344';`));
  assert.ok(output.includes(`const b = "/v2/rooms/salle1/tablet-alert.webp?v=aabbccdd";`));
  assert.ok(!output.includes('?v=12'));
  assert.ok(output.includes(`const c = \`/chapters/acte-1.webp?v=deadbeef\`;`));
  assert.ok(output.includes(`href="/v2/title/hd-composite.webp?v=99887766"`));
  assert.ok(output.includes(`url(/chapters/acte-1.webp?v=deadbeef)`));
  assert.ok(output.includes(`const untouchedMissing = '/v2/unknown.webp';`));
  assert.ok(output.includes(`const untouchedOtherQuery = '/v2/glossary/eau-indirecte.webp?foo=bar';`));
});

test('createPublicAssetHasher resolves real glossary and title assets in public/', () => {
  const hasher = createPublicAssetHasher(path.resolve('public'));
  for (const asset of [
    '/v2/glossary/eau-indirecte.webp',
    '/v2/glossary/telemetrie.webp',
    '/v2/glossary/requete.webp',
    '/v2/title/hd-composite.webp',
    '/chapters/acte-1.webp',
  ]) {
    const hash = hasher.getHash(asset);
    assert.match(hash ?? '', /^[0-9a-f]{8}$/, `Expected 8-char hex hash for ${asset}`);
  }
});
