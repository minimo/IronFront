import test from 'node:test';
import assert from 'node:assert/strict';
import { EnemyGait, WALK_FRAMES, WALK_STRIDE, walkFoot, walkKnee } from '../src/enemy-gait.ts';

test('walking always has a planted foot and its stance cancels world movement', () => {
  for (let i = 0; i < 120; i++) {
    const phase = i / 120, near = walkFoot(phase, 490), far = walkFoot(phase + 0.5, 490);
    assert.ok(near.y === 490 || far.y === 490);
    assert.ok(near.y <= 490 && near.y >= 464);
    if (phase < 0.5) assert.ok(Math.abs(near.x - WALK_STRIDE * phase + 76) < 1e-8);
  }
  assert.ok(Math.abs(walkFoot(1 - 1e-7, 490).x - walkFoot(0, 490).x) < 0.001);
});

test('both legs retain their bone lengths throughout all twelve drawings', () => {
  for (let i = 0; i < WALK_FRAMES; i++) for (const far of [false, true]) {
    const hip = { x: far ? -5 : 5, y: 268 }, foot = walkFoot(i / WALK_FRAMES + (far ? 0.5 : 0), 490);
    const ankle = { x: foot.x, y: foot.y - 33 * 1.05 }, knee = walkKnee(hip, ankle, 100, 110);
    assert.ok(Math.abs(Math.hypot(knee.x - hip.x, knee.y - hip.y) - 100) < 1e-8);
    assert.ok(Math.abs(Math.hypot(ankle.x - knee.x, ankle.y - knee.y) - 110) < 1e-8);
  }
});

test('gait follows displacement in both directions and cannot advance while blocked', () => {
  for (const direction of [-1, 1]) {
    const gait = new EnemyGait(), frames = new Set([gait.frame]);
    for (let i = 0; i < WALK_FRAMES - 1; i++) {
      gait.update(20, direction * WALK_STRIDE / WALK_FRAMES, true, true); frames.add(gait.frame);
    }
    assert.equal(frames.size, WALK_FRAMES);
    const phase = gait.phase;
    gait.update(50, 0, true, true); assert.equal(gait.phase, phase);
    gait.update(20, direction * WALK_STRIDE / WALK_FRAMES, true, true); assert.equal(gait.frame, 0);
  }
});

test('stopping finishes a step without snapping to a new stance; pause and air preserve phase', () => {
  const gait = new EnemyGait();
  gait.update(50, 0, false, true); assert.equal(gait.phase, 0);
  gait.update(50, WALK_STRIDE * 0.2, true, true);
  gait.update(0, 0, false, true); assert.equal(gait.phase, 0.2);
  gait.update(50, 0, false, true); assert.ok(gait.phase > 0.2 && gait.phase < 0.5);
  gait.update(50, 0, false, false); const airborne = gait.phase;
  gait.update(50, 0, false, false); assert.equal(gait.phase, airborne);
  for (let i = 0; i < 5; i++) gait.update(50, 0, false, true);
  assert.equal(gait.phase, 0.5);
  gait.update(50, 0, false, true); assert.equal(gait.phase, 0.5);
});
