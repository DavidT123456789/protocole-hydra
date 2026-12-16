import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveItemSemanticTone,
  resolvePropGlowTone,
  resolveRoomZoneToneKey,
} from './itemVisualTone';

test('key items consistently resolve to gold across room props, hotspots, and inspection until used', () => {
  assert.equal(resolvePropGlowTone('key'), 'gold');
  assert.equal(resolveItemSemanticTone('key', false), 'gold');
  assert.equal(resolveRoomZoneToneKey('available', 'item', 'key'), 'gold');
  assert.equal(resolveRoomZoneToneKey('active-objective', 'item', 'key'), 'gold');
});

test('clues and archives resolve to neutral everywhere instead of conflicting cyan/amber', () => {
  assert.equal(resolvePropGlowTone('clue'), 'neutral');
  assert.equal(resolvePropGlowTone('lore'), 'neutral');
  assert.equal(resolveItemSemanticTone('clue', false), 'neutral');
  assert.equal(resolveItemSemanticTone('lore', false), 'neutral');
  assert.equal(resolveRoomZoneToneKey('available', 'item', 'clue'), 'neutral');
  assert.equal(resolveRoomZoneToneKey('available', 'item', 'lore'), 'neutral');
  assert.equal(resolveRoomZoneToneKey('active-objective', 'item', 'clue'), 'neutral');
});

test('resolved items, completed stations, and ready exits consistently resolve to emerald', () => {
  assert.equal(resolveItemSemanticTone('key', true), 'emerald');
  assert.equal(resolveItemSemanticTone('clue', true), 'emerald');
  assert.equal(resolveRoomZoneToneKey('collected', 'item', 'key'), 'emerald');
  assert.equal(resolveRoomZoneToneKey('completed', 'puzzle'), 'emerald');
  assert.equal(resolveRoomZoneToneKey('active-objective', 'exit'), 'emerald');
});

test('active digital stations remain cyan and locked hotspots remain locked', () => {
  assert.equal(resolveRoomZoneToneKey('active-objective', 'puzzle'), 'cyan');
  assert.equal(resolveRoomZoneToneKey('locked', 'puzzle'), 'locked');
  assert.equal(resolveRoomZoneToneKey('locked', 'exit'), 'locked');
});
