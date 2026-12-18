import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACK_PRIORITY,
  createBackShortcutStack,
  isBackShortcutKey,
  isEditableEventTarget,
} from './keyboardShortcuts.ts';

function fakeEl(overrides: {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  attrs?: Record<string, string | null>;
  closestMatch?: boolean;
}): EventTarget {
  return {
    tagName: overrides.tagName ?? 'DIV',
    type: overrides.type,
    isContentEditable: overrides.isContentEditable ?? false,
    getAttribute: (name: string) => overrides.attrs?.[name] ?? null,
    closest: () => (overrides.closestMatch ? {} : null),
  } as unknown as EventTarget;
}

test('isBackShortcutKey accepts Backspace and Delete on non-editable targets', () => {
  const nonEditableTargets = [
    fakeEl({ tagName: 'BUTTON' }),
    fakeEl({ tagName: 'DIV' }),
    fakeEl({ tagName: 'BODY' }),
    fakeEl({ tagName: 'INPUT', type: 'range' }),
    fakeEl({ tagName: 'INPUT', type: 'checkbox' }),
  ];

  for (const target of nonEditableTargets) {
    assert.equal(isBackShortcutKey({ key: 'Backspace', target }, null), true);
    assert.equal(isBackShortcutKey({ key: 'Delete', target }, null), true);
  }
});

test('isBackShortcutKey rejects non-back keys', () => {
  for (const key of ['Escape', 'ArrowLeft', 'Enter', 'a', ' ']) {
    assert.equal(isBackShortcutKey({ key, target: fakeEl({ tagName: 'DIV' }) }, null), false);
  }
});

test('isBackShortcutKey rejects defaultPrevented, repeat, isComposing, and modifier keys', () => {
  const target = fakeEl({ tagName: 'DIV' });
  const rejectedFlags = [
    { defaultPrevented: true },
    { repeat: true },
    { isComposing: true },
    { altKey: true },
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
  ];

  for (const flags of rejectedFlags) {
    assert.equal(isBackShortcutKey({ key: 'Backspace', target, ...flags }, null), false);
    assert.equal(isBackShortcutKey({ key: 'Delete', target, ...flags }, null), false);
  }
});

test('isBackShortcutKey rejects when target or activeElement is editable', () => {
  const editableTargets = [
    fakeEl({ tagName: 'INPUT', type: 'text' }),
    fakeEl({ tagName: 'INPUT', type: 'password' }),
    fakeEl({ tagName: 'INPUT', type: 'number' }),
    fakeEl({ tagName: 'INPUT' }), // default type is text
    fakeEl({ tagName: 'TEXTAREA' }),
    fakeEl({ tagName: 'SELECT' }),
    fakeEl({ tagName: 'DIV', isContentEditable: true }),
    fakeEl({ tagName: 'DIV', attrs: { contenteditable: '' } }),
    fakeEl({ tagName: 'DIV', attrs: { contenteditable: 'true' } }),
    fakeEl({ tagName: 'SPAN', closestMatch: true }),
  ];

  const nonEditable = fakeEl({ tagName: 'BUTTON' });

  for (const editable of editableTargets) {
    assert.equal(isEditableEventTarget(editable), true);
    assert.equal(isBackShortcutKey({ key: 'Backspace', target: editable }, nonEditable), false);
    assert.equal(isBackShortcutKey({ key: 'Delete', target: editable }, nonEditable), false);
    assert.equal(isBackShortcutKey({ key: 'Backspace', target: nonEditable }, editable), false);
    assert.equal(isBackShortcutKey({ key: 'Delete', target: nonEditable }, editable), false);
  }
});

test('createBackShortcutStack runs higher priority handlers before lower priority', () => {
  const stack = createBackShortcutStack();
  const calls: string[] = [];

  stack.register(() => {
    calls.push('station');
  }, BACK_PRIORITY.STATION);
  stack.register(() => {
    calls.push('glossary');
  }, BACK_PRIORITY.GLOSSARY);
  stack.register(() => {
    calls.push('page');
  }, BACK_PRIORITY.PAGE);

  assert.equal(stack.size(), 3);
  assert.equal(stack.dispatch(), true);
  assert.deepEqual(calls, ['glossary']);
});

test('createBackShortcutStack breaks priority ties in LIFO order and invokes only top handler', () => {
  const stack = createBackShortcutStack();
  const calls: string[] = [];

  stack.register(() => {
    calls.push('first-popover');
  }, BACK_PRIORITY.POPOVER);
  stack.register(() => {
    calls.push('second-popover');
  }, BACK_PRIORITY.POPOVER);

  assert.equal(stack.dispatch(), true);
  assert.deepEqual(calls, ['second-popover']);
});

test('createBackShortcutStack falls through when handler returns false and returns false if unhandled', () => {
  const stack = createBackShortcutStack();
  assert.equal(stack.dispatch(), false);

  const calls: string[] = [];
  stack.register(() => {
    calls.push('lower-declined');
    return false;
  }, BACK_PRIORITY.PAGE);
  stack.register(() => {
    calls.push('upper-declined');
    return false;
  }, BACK_PRIORITY.STATION);

  assert.equal(stack.dispatch(), false);
  assert.deepEqual(calls, ['upper-declined', 'lower-declined']);

  calls.length = 0;
  stack.register(() => {
    calls.push('page-handled');
  }, BACK_PRIORITY.PAGE);

  assert.equal(stack.dispatch(), true);
  assert.deepEqual(calls, ['upper-declined', 'page-handled']);
});

test('createBackShortcutStack unregister removes only its entry and is idempotent', () => {
  const stack = createBackShortcutStack();
  const calls: string[] = [];

  const unregisterLower = stack.register(() => {
    calls.push('lower');
  }, BACK_PRIORITY.POPOVER);
  const unregisterUpper = stack.register(() => {
    calls.push('upper');
  }, BACK_PRIORITY.POPOVER);

  assert.equal(stack.size(), 2);
  unregisterUpper();
  unregisterUpper(); // idempotent
  assert.equal(stack.size(), 1);

  assert.equal(stack.dispatch(), true);
  assert.deepEqual(calls, ['lower']);

  unregisterLower();
  assert.equal(stack.size(), 0);
  assert.equal(stack.dispatch(), false);
});
