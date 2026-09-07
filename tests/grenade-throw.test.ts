import test from 'node:test';
import assert from 'node:assert/strict';
import { GrenadeThrow, THROW_FRAME_MS, THROW_DURATION_MS } from '../src/grenade-throw.ts';

test('throw blocks shooting for eight complete frames and releases only on frame five', () => {
  const action = new GrenadeThrow();
  assert.equal(action.active, false);
  assert.equal(action.frame, null);
  assert.equal(action.start(), true);
  const frames = [action.frame], releases = [];
  for (let i = 1; i < 8; i++) {
    if (action.advance(THROW_FRAME_MS)) releases.push(action.frame);
    assert.equal(action.active, true);
    frames.push(action.frame);
  }
  assert.deepEqual(frames, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(releases, [4]);
  assert.equal(action.advance(THROW_FRAME_MS - 1), false);
  assert.equal(action.active, true);
  assert.equal(action.advance(1), false);
  assert.equal(action.active, false);
  assert.equal(action.frame, null);
  assert.equal(action.advance(1000), false);
});

test('repeated starts cannot restart anticipation or recovery; pause preserves progress', () => {
  const action = new GrenadeThrow();
  action.start();
  action.advance(200);
  assert.equal(action.start(), false);
  assert.equal(action.advance(0), false);
  assert.equal(action.advance(-50), false);
  assert.equal(action.frame, 2);
  assert.equal(action.advance(120), true);
  assert.equal(action.start(), false);
  assert.equal(action.advance(320), false);
  assert.equal(action.start(), true);
  assert.equal(action.frame, 0);
});

test('crossing release boundary between ticks releases once; restarting cancels a pending throw', () => {
  const action = new GrenadeThrow();
  action.start();
  action.advance(319);
  assert.equal(action.advance(17), true);
  assert.equal(action.advance(17), false);
  action.reset();
  action.start();
  action.advance(100);
  action.reset();
  assert.equal(action.active, false);
  assert.equal(action.advance(THROW_DURATION_MS), false);
  assert.equal(action.start(), true);
  assert.equal(action.advance(THROW_DURATION_MS), true);
  assert.equal(action.active, false);
  assert.equal(action.advance(THROW_DURATION_MS), false);
});
