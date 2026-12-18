import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFullscreenElement,
  isFullscreenSupported,
  toggleDocumentFullscreen,
  type FullscreenDocument,
} from './useFullscreen';

test('isFullscreenSupported handles standard, webkit, disabled, and missing documents', () => {
  assert.equal(isFullscreenSupported(null), false);
  assert.equal(isFullscreenSupported(undefined), false);

  assert.equal(
    isFullscreenSupported({
      fullscreenEnabled: true,
      documentElement: { requestFullscreen: () => {} },
    }),
    true
  );

  assert.equal(
    isFullscreenSupported({
      fullscreenEnabled: false,
      documentElement: { requestFullscreen: () => {} },
    }),
    false
  );

  assert.equal(
    isFullscreenSupported({
      fullscreenEnabled: true,
      documentElement: {},
    }),
    false
  );

  assert.equal(
    isFullscreenSupported({
      webkitFullscreenEnabled: true,
      documentElement: { webkitRequestFullscreen: () => {} },
    }),
    true
  );
});

test('getFullscreenElement returns standard or webkit element or null', () => {
  const fakeEl = {} as Element;
  assert.equal(getFullscreenElement(null), null);
  assert.equal(getFullscreenElement(undefined), null);
  assert.equal(getFullscreenElement({}), null);
  assert.equal(getFullscreenElement({ fullscreenElement: fakeEl }), fakeEl);
  assert.equal(getFullscreenElement({ webkitFullscreenElement: fakeEl }), fakeEl);
});

test('toggleDocumentFullscreen enters and exits fullscreen with standard API', async () => {
  let enterCount = 0;
  let exitCount = 0;
  const fakeEl = {} as Element;

  const doc: FullscreenDocument = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: {
      requestFullscreen: async () => {
        enterCount += 1;
      },
    },
    exitFullscreen: async () => {
      exitCount += 1;
    },
  };

  await toggleDocumentFullscreen(doc);
  assert.equal(enterCount, 1);
  assert.equal(exitCount, 0);

  doc.fullscreenElement = fakeEl;
  await toggleDocumentFullscreen(doc);
  assert.equal(enterCount, 1);
  assert.equal(exitCount, 1);
});

test('toggleDocumentFullscreen falls back to webkit API', async () => {
  let webkitEnterCount = 0;
  let webkitExitCount = 0;
  const fakeEl = {} as Element;

  const doc: FullscreenDocument = {
    webkitFullscreenEnabled: true,
    webkitFullscreenElement: null,
    documentElement: {
      webkitRequestFullscreen: async () => {
        webkitEnterCount += 1;
      },
    },
    webkitExitFullscreen: async () => {
      webkitExitCount += 1;
    },
  };

  await toggleDocumentFullscreen(doc);
  assert.equal(webkitEnterCount, 1);
  assert.equal(webkitExitCount, 0);

  doc.webkitFullscreenElement = fakeEl;
  await toggleDocumentFullscreen(doc);
  assert.equal(webkitEnterCount, 1);
  assert.equal(webkitExitCount, 1);
});

test('toggleDocumentFullscreen swallows rejected promises gracefully', async () => {
  const docEnterReject: FullscreenDocument = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: {
      requestFullscreen: async () => {
        throw new Error('Blocked by policy');
      },
    },
  };
  await assert.doesNotReject(() => toggleDocumentFullscreen(docEnterReject));

  const docExitReject: FullscreenDocument = {
    fullscreenEnabled: true,
    fullscreenElement: {} as Element,
    documentElement: {
      requestFullscreen: async () => {},
    },
    exitFullscreen: async () => {
      throw new Error('Not in fullscreen');
    },
  };
  await assert.doesNotReject(() => toggleDocumentFullscreen(docExitReject));
});
