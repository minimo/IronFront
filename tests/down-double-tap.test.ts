import test from 'node:test';
import assert from 'node:assert/strict';
import { DownDoubleTap } from '../src/down-double-tap.ts';

test('two separate presses within 250 ms trigger once, including subframe taps', () => {
  for (const interval of [1, 100, 250, 251]) {
    const input = new DownDoubleTap();
    input.set('down', true, 1000, true);
    input.set('down', false, 1000.5, true);
    input.set('down', true, 1000 + interval, true);
    assert.equal(input.consume(), interval <= 250);
    assert.equal(input.consume(), false);
  }
});

test('key repeat and overlapping down sources require a complete release', () => {
  const input = new DownDoubleTap();
  input.set('down', true, 0, true);
  input.set('down', true, 20, true);
  input.set('s', true, 40, true);
  input.set('down', false, 60, true);
  input.set('down', true, 80, true);
  assert.equal(input.consume(), false);
  input.set('down', false, 100, true);
  input.set('s', false, 120, true);
  input.set('touch', true, 140, true);
  assert.equal(input.consume(), true);
});

test('cancel clears timing and queued action without inventing a new held press', () => {
  const input = new DownDoubleTap();
  input.set('down', true, 0, true);
  input.set('down', false, 10, true);
  input.set('down', true, 20, true);
  input.cancel();
  assert.equal(input.consume(), false);
  input.set('down', true, 30, true);
  input.set('down', false, 40, true);
  input.set('down', true, 50, true);
  assert.equal(input.consume(), false);
});

test('airborne or inactive presses cannot combine with a valid press', () => {
  const input = new DownDoubleTap();
  input.set('controller', true, 0, true);
  input.set('controller', false, 10, true);
  input.set('controller', true, 20, false);
  input.set('controller', false, 30, false);
  input.set('controller', true, 40, true);
  assert.equal(input.consume(), false);
  input.set('controller', false, 50, true);
  input.set('controller', true, 60, true);
  assert.equal(input.consume(), true);
});
