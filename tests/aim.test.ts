import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceAim, aimFrame, aimDirection } from '../src/aim.ts';

test('raising and lowering pass through all four in-betweens and hold endpoints', () => {
  let position = 0;
  const raising = [aimFrame(position)];
  for (let i = 0; i < 5; i++) { position = advanceAim(position, true, 40); raising.push(aimFrame(position)); }
  assert.deepEqual(raising, [0, 1, 2, 3, 4, 5]);
  assert.equal(advanceAim(position, true, 500), 5);
  const lowering = [];
  for (let i = 0; i < 5; i++) { position = advanceAim(position, false, 40); lowering.push(aimFrame(position)); }
  assert.deepEqual(lowering, [4, 3, 2, 1, 0]);
  assert.equal(advanceAim(position, false, 500), 0);
});

test('reversing mid-transition continues from the current pose without resetting', () => {
  const halfway = advanceAim(0, true, 80);
  assert.equal(halfway, 2);
  assert.equal(advanceAim(halfway, false, 20), 1.5);
  assert.equal(advanceAim(halfway, true, 0), halfway);
  assert.equal(advanceAim(halfway, true, -10), halfway);
  assert.equal(advanceAim(advanceAim(0, true, 20), true, 20), advanceAim(0, true, 40));
});

test('barrel directions mirror horizontally and vertical fire stays exactly vertical', () => {
  for (let frame = 0; frame < 6; frame++) {
    const right = aimDirection(frame, 1), left = aimDirection(frame, -1);
    assert.ok(Math.abs(Math.hypot(right.x, right.y) - 1) < 1e-10);
    assert.equal(left.y, right.y);
    assert.equal(Math.abs(left.x + right.x), 0);
  }
  assert.deepEqual(aimDirection(5, 1), { x: 0, y: -1 });
  assert.deepEqual(aimDirection(5, -1), { x: 0, y: -1 });
});
