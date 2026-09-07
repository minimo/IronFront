import test from 'node:test';
import assert from 'node:assert/strict';
import { BossDestruction, BOSS_BURST_TIMES, BOSS_FINAL_BLAST_AT, BOSS_CLEAR_DELAY } from '../src/boss-destruction.ts';

test('boss erupts at multiple points, vanishes once, then waits three seconds before clear', () => {
  const sequence = new BossDestruction();
  assert.deepEqual(sequence.advance(10000), []);
  assert.equal(sequence.start(), true);
  assert.deepEqual(sequence.advance(0), [{ kind: 'burst', index: 0 }]);
  const bursts = sequence.advance(BOSS_FINAL_BLAST_AT - 1);
  assert.deepEqual(bursts, BOSS_BURST_TIMES.slice(1).map((_, i) => ({ kind: 'burst', index: i + 1 })));
  assert.deepEqual(sequence.advance(1), [{ kind: 'final' }]);
  assert.deepEqual(sequence.advance(BOSS_CLEAR_DELAY - 1), []);
  assert.deepEqual(sequence.advance(1), [{ kind: 'clear' }]);
  assert.deepEqual(sequence.advance(10000), []);
  assert.equal(sequence.start(), false);
});

test('pause cannot advance explosions and repeated damage cannot restart the sequence', () => {
  const sequence = new BossDestruction();
  sequence.start(); sequence.advance(0);
  sequence.advance(BOSS_BURST_TIMES[1] - 1);
  assert.equal(sequence.start(), false);
  assert.deepEqual(sequence.advance(0), []);
  assert.deepEqual(sequence.advance(-100), []);
  assert.deepEqual(sequence.advance(1), [{ kind: 'burst', index: 1 }]);
});

test('a delayed frame preserves event order and restart cancels every pending event', () => {
  const sequence = new BossDestruction();
  sequence.start();
  const events = sequence.advance(BOSS_FINAL_BLAST_AT + BOSS_CLEAR_DELAY);
  assert.equal(events.length, BOSS_BURST_TIMES.length + 2);
  assert.deepEqual(events.slice(-2), [{ kind: 'final' }, { kind: 'clear' }]);
  for (const elapsed of [500, BOSS_FINAL_BLAST_AT, BOSS_FINAL_BLAST_AT + BOSS_CLEAR_DELAY]) {
    sequence.reset(); sequence.start(); sequence.advance(elapsed); sequence.reset();
    assert.equal(sequence.active, false);
    assert.deepEqual(sequence.advance(10000), []);
    assert.equal(sequence.start(), true);
    assert.deepEqual(sequence.advance(0), [{ kind: 'burst', index: 0 }]);
  }
});
