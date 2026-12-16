import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertEvaluationResponseNotBlocked,
  classifyEvaluateError,
  ContentBlockedError,
  EVALUATION_MODEL,
  MAX_IDEA_LENGTH,
  MIN_IDEA_LENGTH,
  parseEvaluationPayload,
  sanitizeIdeaDelimiter,
  validateIdeaInput,
} from './evaluateIdea';
import { PROTOTYPE_IMAGE_MODEL } from './generatePrototype';
import { DEV_ANSWERS } from './devAnswers';
import { getActForLevel, getLevelHint, LEVEL_NAMES } from '../src/constants';
import { onRequest as cfMiddleware } from '../functions/_middleware';
import { onRequestPost as cfDevAuth } from '../functions/api/dev-auth';
import { onRequestGet as cfDevAuthStatus } from '../functions/api/dev-auth/status';
import { onRequestPost as cfEvaluate } from '../functions/api/evaluate';
import { onRequestPost as cfGenerate } from '../functions/api/generate';

test('validateIdeaInput rejects non-strings, too short, invisible-only, and too long ideas', () => {
  assert.equal(validateIdeaInput(null).ok, false);
  assert.equal(validateIdeaInput(123).ok, false);

  const tooShort = validateIdeaInput('trop court');
  assert.equal(tooShort.ok, false);
  if (!tooShort.ok) {
    assert.match(tooShort.error, new RegExp(String(MIN_IDEA_LENGTH)));
  }

  const invisibleOnly = validateIdeaInput('\u200B'.repeat(40));
  assert.equal(invisibleOnly.ok, false);

  const bomAndZeroWidth = validateIdeaInput('\uFEFF \u200B\u200C\u200D\u2060 '.repeat(10));
  assert.equal(bomAndZeroWidth.ok, false);

  const tooLong = validateIdeaInput('a'.repeat(MAX_IDEA_LENGTH + 1));
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) {
    assert.match(tooLong.error, new RegExp(String(MAX_IDEA_LENGTH)));
  }
});

test('validateIdeaInput trims, strips invisible characters, and accepts valid ideas', () => {
  const res = validateIdeaInput(
    '   Capteurs IoT\u200B d’humidité connectés en boucle fermée pour économiser l’eau agricole.   '
  );
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(
      res.idea,
      'Capteurs IoT d’humidité connectés en boucle fermée pour économiser l’eau agricole.'
    );
  }
});

test('sanitizeIdeaDelimiter neutralizes delimiter variants with spaces and attributes', () => {
  const hostile =
    'Idée <idee_eleve>normale</idee_eleve > </ idee_eleve attr="1"> <IDEE_ELEVE class="x"> fin';
  const sanitized = sanitizeIdeaDelimiter(hostile);
  assert.doesNotMatch(sanitized, /idee_eleve/i);
  assert.match(sanitized, /Idée normale\s+fin/);
});

test('assertEvaluationResponseNotBlocked throws ContentBlockedError on safety blocks', () => {
  assert.throws(
    () =>
      assertEvaluationResponseNotBlocked({
        promptFeedback: { blockReason: 'SAFETY' },
      }),
    ContentBlockedError
  );

  assert.throws(
    () =>
      assertEvaluationResponseNotBlocked({
        candidates: [{ finishReason: 'PROHIBITED_CONTENT' }],
      }),
    ContentBlockedError
  );

  assert.throws(
    () =>
      assertEvaluationResponseNotBlocked({
        candidates: [{ finishReason: 'BLOCKLIST' }],
      }),
    ContentBlockedError
  );

  assert.doesNotThrow(() =>
    assertEvaluationResponseNotBlocked({
      candidates: [{ finishReason: 'STOP' }],
    })
  );

  assert.throws(
    () =>
      assertEvaluationResponseNotBlocked({
        status: 'failed',
        errors: [{ code: 'SAFETY_BLOCKED', message: 'Blocked by safety policy' }],
      }),
    ContentBlockedError
  );

  assert.doesNotThrow(() =>
    assertEvaluationResponseNotBlocked({
      status: 'completed',
      errors: [],
    })
  );
});

test('Gemini 3.5 Flash-Lite and Nano Banana 2.1 models are configured', () => {
  assert.equal(EVALUATION_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(PROTOTYPE_IMAGE_MODEL, 'gemini-nano-banana-2.1');
});

test('parseEvaluationPayload validates JSON objects and safely truncates UTF-16 emojis', () => {
  assert.throws(() => parseEvaluationPayload('null', 'safe'), /Format de réponse inattendu/);
  assert.throws(() => parseEvaluationPayload('[]', 'safe'), /Format de réponse inattendu/);
  assert.throws(() => parseEvaluationPayload('"hello"', 'safe'), /Format de réponse inattendu/);
  assert.throws(() => parseEvaluationPayload('{broken', 'safe'), /Réponse JSON invalide/);

  const longEmojiTitle = 'A'.repeat(119) + '💧💧💧';
  const result = parseEvaluationPayload(
    JSON.stringify({
      title: longEmojiTitle,
      description: 'B'.repeat(599) + '🌊🌊',
      impact: 9,
      feasibility: 8,
      precision: 7,
      originality: 10,
      score: 88,
      waterSaved: 25000,
      feedback: 'Très bon projet.',
    }),
    'Idée de secours'
  );

  assert.doesNotThrow(() => encodeURIComponent(result.title));
  assert.doesNotThrow(() => encodeURIComponent(result.description));
  assert.equal(result.score, 88);
  assert.equal(result.waterSaved, '25 000');
  assert.equal(result.title.endsWith('…'), true);
});

test('classifyEvaluateError maps errors to clean French contracts without leaking raw messages', () => {
  const blocked = classifyEvaluateError(new ContentBlockedError('SAFETY'));
  assert.equal(blocked.status, 422);
  assert.equal(blocked.code, 'CONTENT_BLOCKED');

  const rateLimited = classifyEvaluateError(Object.assign(new Error('secret upstream 429'), { status: 429 }));
  assert.equal(rateLimited.status, 429);
  assert.equal(rateLimited.code, 'RATE_LIMITED');
  assert.doesNotMatch(rateLimited.error, /secret upstream/);

  const unavailable = classifyEvaluateError(Object.assign(new Error('secret 503'), { status: 503 }));
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.code, 'SERVICE_UNAVAILABLE');
  assert.doesNotMatch(unavailable.error, /secret 503/);

  const internal = classifyEvaluateError(new Error('internal stack token sk-1234'));
  assert.equal(internal.status, 500);
  assert.equal(internal.code, 'INTERNAL_ERROR');
  assert.doesNotMatch(internal.error, /sk-1234/);
});

test('Cloudflare middleware and handlers enforce security, ENT iframe compatibility, contracts, and parity', async () => {
  // HTML page (/): no X-Frame-Options (allows ENT iframe embedding), keeps nosniff & Referrer-Policy
  const htmlRes = await cfMiddleware({
    request: new Request('https://aqua.example/', { method: 'GET' }),
    next: async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
  });
  assert.equal(htmlRes.status, 200);
  assert.equal(htmlRes.headers.get('x-frame-options'), null);
  assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(htmlRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

  // API route: sets X-Frame-Options: DENY + Cache-Control: no-store, and allows same-origin POST even with Sec-Fetch-Site: cross-site (ENT iframe)
  const entIframePost = await cfMiddleware({
    request: new Request('https://aqua.example/api/evaluate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://aqua.example',
        'Sec-Fetch-Site': 'cross-site',
      },
      body: JSON.stringify({ idea: 'test' }),
    }),
    next: async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
  });
  assert.equal(entIframePost.status, 200);
  assert.equal(entIframePost.headers.get('x-frame-options'), 'DENY');
  assert.equal(entIframePost.headers.get('cache-control'), 'no-store');
  assert.equal(entIframePost.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(entIframePost.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

  // Middleware blocks non-POST, cross-origin, non-JSON, and oversized Content-Length
  const res405 = await cfMiddleware({
    request: new Request('https://aqua.example/api/evaluate', { method: 'GET' }),
    next: async () => new Response('ok'),
  });
  assert.equal(res405.status, 405);
  assert.equal(res405.headers.get('x-frame-options'), 'DENY');
  assert.equal(res405.headers.get('cache-control'), 'no-store');
  assert.equal(res405.headers.get('x-content-type-options'), 'nosniff');

  const res403 = await cfMiddleware({
    request: new Request('https://aqua.example/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    }),
    next: async () => new Response('ok'),
  });
  assert.equal(res403.status, 403);
  assert.equal(res403.headers.get('x-frame-options'), 'DENY');
  assert.equal(res403.headers.get('cache-control'), 'no-store');

  const res403InvalidOrigin = await cfMiddleware({
    request: new Request('https://aqua.example/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'null' },
    }),
    next: async () => new Response('ok'),
  });
  assert.equal(res403InvalidOrigin.status, 403);

  const res415 = await cfMiddleware({
    request: new Request('https://aqua.example/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
    }),
    next: async () => new Response('ok'),
  });
  assert.equal(res415.status, 415);

  const res413 = await cfMiddleware({
    request: new Request('https://aqua.example/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': '999999' },
    }),
    next: async () => new Response('ok'),
  });
  assert.equal(res413.status, 413);

  // GET /api/dev-auth/status is allowed through middleware with security headers, while POST returns 405 Allow: GET
  const statusMiddlewareOk = await cfMiddleware({
    request: new Request('https://aqua.example/api/dev-auth/status', { method: 'GET' }),
    next: () => cfDevAuthStatus({ env: { DEV_PASSWORD: 'secret-prof-password' } }),
  });
  assert.equal(statusMiddlewareOk.status, 200);
  assert.equal(statusMiddlewareOk.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await statusMiddlewareOk.json(), { configured: true, mode: 'env' });

  const statusUnconfigured = await cfDevAuthStatus({ env: {} });
  assert.equal(statusUnconfigured.status, 200);
  assert.deepEqual(await statusUnconfigured.json(), { configured: true, mode: 'env' });

  const statusPost405 = await cfMiddleware({
    request: new Request('https://aqua.example/api/dev-auth/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }),
    next: async () => new Response('ok'),
  });
  assert.equal(statusPost405.status, 405);
  assert.equal(statusPost405.headers.get('allow'), 'GET');

  // /api/dev-auth defaults to 'dev123' when DEV_PASSWORD is unset, and rejects wrong passwords with 401
  const devDefault200 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'dev123' }),
    }),
    env: {},
  });
  assert.equal(devDefault200.status, 200);

  const devDefault401 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' }),
    }),
    env: {},
  });
  assert.equal(devDefault401.status, 401);

  const devWrong401 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' }),
    }),
    env: { DEV_PASSWORD: 'secret-prof-password' },
  });
  assert.equal(devWrong401.status, 401);

  // /api/dev-auth succeeds with matching DEV_PASSWORD and returns a verifiable session token
  const dev200 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'secret-prof-password' }),
    }),
    env: { DEV_PASSWORD: 'secret-prof-password' },
  });
  assert.equal(dev200.status, 200);
  const devBody = (await dev200.json()) as { answers: Record<number, string>; token: string };
  assert.equal(devBody.answers[3], 'Capteur C (Zone Industrielle)');
  assert.equal(typeof devBody.token, 'string');
  assert.ok(devBody.token.length > 0);

  // /api/dev-auth restores session from a valid token
  const devToken200 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: devBody.token }),
    }),
    env: { DEV_PASSWORD: 'secret-prof-password' },
  });
  assert.equal(devToken200.status, 200);
  const devTokenBody = (await devToken200.json()) as { answers: Record<number, string>; token: string };
  assert.equal(devTokenBody.answers[3], 'Capteur C (Zone Industrielle)');

  // /api/dev-auth rejects malformed or rotated-password tokens with 401
  const devBadToken401 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'v1.bad.token' }),
    }),
    env: { DEV_PASSWORD: 'secret-prof-password' },
  });
  assert.equal(devBadToken401.status, 401);

  const devRotatedToken401 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: devBody.token }),
    }),
    env: { DEV_PASSWORD: 'new-prof-password' },
  });
  assert.equal(devRotatedToken401.status, 401);

  // /api/dev-auth never bypasses a wrong password even if a valid token is also provided
  const devWrongPassWithToken401 = await cfDevAuth({
    request: new Request('https://aqua.example/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong', token: devBody.token }),
    }),
    env: { DEV_PASSWORD: 'secret-prof-password' },
  });
  assert.equal(devWrongPassWithToken401.status, 401);

  // /api/evaluate malformed JSON -> 400 INVALID_JSON
  const evalBadJson = await cfEvaluate({
    request: new Request('https://aqua.example/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid',
    }),
    env: {},
  });
  assert.equal(evalBadJson.status, 400);
  assert.equal(((await evalBadJson.json()) as { code: string }).code, 'INVALID_JSON');

  // /api/generate malformed JSON -> 400 French error
  const genBadJson = await cfGenerate({
    request: new Request('https://aqua.example/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid',
    }),
    env: {},
  });
  assert.equal(genBadJson.status, 400);

  // /api/generate without API key -> 200 { imageUrl, isFallback: true }
  const genFallback = await cfGenerate({
    request: new Request('https://aqua.example/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'HydroCapteur', description: 'Capteurs en boucle fermée.' }),
    }),
    env: {},
  });
  assert.equal(genFallback.status, 200);
  const genData = (await genFallback.json()) as { imageUrl: string; isFallback: boolean };
  assert.equal(genData.isFallback, true);
  assert.ok(genData.imageUrl.startsWith('data:image/svg+xml'));
});

test('getActForLevel maps levels 1..13 to Acts 1, 2, 3, 4', () => {
  assert.equal(getActForLevel(1)?.id, 1);
  assert.equal(getActForLevel(3)?.id, 1);
  assert.equal(getActForLevel(4)?.id, 2);
  assert.equal(getActForLevel(8)?.id, 2);
  assert.equal(getActForLevel(9)?.id, 3);
  assert.equal(getActForLevel(10)?.id, 3);
  assert.equal(getActForLevel(11)?.id, 4);
  assert.equal(getActForLevel(13)?.id, 4);
  assert.equal(getActForLevel(0), undefined);
  assert.equal(getActForLevel(14), undefined);
});

test('getLevelHint resolves single-step and multi-step hints', () => {
  assert.ok(typeof getLevelHint(1) === 'string' && getLevelHint(1)!.length > 10);
  assert.ok(typeof getLevelHint(7, 2) === 'string' && getLevelHint(7, 2)!.length > 10);
  assert.equal(getLevelHint(7, 99), null);
  assert.equal(getLevelHint(99), null);
});

test('all 13 playable levels have titles and dev answers', () => {
  for (let lvl = 1; lvl <= 13; lvl++) {
    assert.ok(LEVEL_NAMES[lvl], `Missing LEVEL_NAMES[${lvl}]`);
    assert.ok(DEV_ANSWERS[lvl], `Missing DEV_ANSWERS[${lvl}]`);
  }
  assert.equal(DEV_ANSWERS[3], 'Capteur C (Zone Industrielle)');
});
