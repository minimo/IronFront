import test from 'node:test';
import assert from 'node:assert/strict';
import { Crouch, crouchBody, CROUCH_FRAME_MS, PRONE_HOLD_MS, PRONE_FRAME_MS } from '../src/crouch.ts';
import { ControllerInput, type PadSnapshot } from '../src/gamepad.ts';

test('quick prone skips the hold delay but plays all four prone poses before holding', () => {
  const posture = new Crouch();
  posture.advance(0, true, true, () => false, true);
  assert.equal(posture.frame, 4); assert.equal(posture.prone, false);
  const lowering = [];
  for (let i = 0; i < 4; i++) {
    posture.advance(PRONE_FRAME_MS, true, true);
    lowering.push(posture.frame);
    assert.equal(posture.locksFacing, true);
  }
  assert.deepEqual(lowering, [5, 6, 7, 8]);
  posture.advance(16, true, true); assert.equal(posture.prone, true);
  posture.advance(1000, false, true); assert.equal(posture.active, false);
});

test('quick prone can reverse on release and another quick input never rewinds the descent', () => {
  const posture = new Crouch();
  posture.advance(PRONE_FRAME_MS, true, true, undefined, true);
  assert.equal(posture.frame, 5);
  posture.advance(PRONE_FRAME_MS, true, true, undefined, true);
  assert.equal(posture.frame, 6);
  posture.advance(PRONE_FRAME_MS, false, true); assert.equal(posture.frame, 5);
  posture.advance(1000, false, true); assert.equal(posture.active, false);
});

test('quick prone still requires grounded and currently held down input', () => {
  const posture = new Crouch();
  posture.advance(16, true, false, undefined, true);
  assert.equal(posture.active, false);
  posture.advance(16, false, true, undefined, true);
  assert.equal(posture.active, false);
});

test('crouch plays all four poses in both directions and holds while pressed', () => {
  const crouch = new Crouch(), down = [], up = [];
  for (let i = 0; i < 4; i++) { crouch.advance(CROUCH_FRAME_MS, true, true); down.push(crouch.frame); }
  assert.deepEqual(down, [1, 2, 3, 4]);
  crouch.advance(100, true, true); assert.equal(crouch.frame, 4);
  for (let i = 0; i < 4; i++) { crouch.advance(CROUCH_FRAME_MS, false, true); up.push(crouch.frame); }
  assert.deepEqual(up, [3, 2, 1, 0]); assert.equal(crouch.active, false);
});

test('each collider keeps the feet fixed and lowers the top with the waist', () => {
  let previousHeight = Infinity;
  for (let i = 0; i <= 8; i++) {
    const body = crouchBody(i);
    assert.equal(body.height + body.offsetY, 485);
    assert.ok(body.height < previousHeight); previousHeight = body.height;
  }
});

test('long hold lowers through four prone poses and release returns all the way to standing', () => {
  const posture = new Crouch();
  posture.advance(PRONE_HOLD_MS, true, true);
  assert.equal(posture.frame, 4); assert.equal(posture.prone, false);
  const lowering = [];
  for (let i = 0; i < 4; i++) { posture.advance(PRONE_FRAME_MS, true, true); lowering.push(posture.frame); }
  assert.deepEqual(lowering, [5, 6, 7, 8]);
  assert.equal(posture.prone, true); assert.equal(posture.locksFacing, true);
  posture.advance(5000, true, true); assert.equal(posture.frame, 8);
  const rising = [];
  for (let i = 0; i < 4; i++) { posture.advance(PRONE_FRAME_MS, false, true); rising.push(posture.frame); }
  assert.deepEqual(rising, [7, 6, 5, 4]);
  assert.equal(posture.locksFacing, false);
  posture.advance(CROUCH_FRAME_MS * 4, false, true); assert.equal(posture.active, false);
});

test('hold timing is independent of tick size, and release restarts the hold timer', () => {
  const whole = new Crouch(), chunks = new Crouch();
  whole.advance(PRONE_HOLD_MS + PRONE_FRAME_MS * 2, true, true);
  for (let t = 0; t < PRONE_HOLD_MS + PRONE_FRAME_MS * 2; t += 10) chunks.advance(10, true, true);
  assert.equal(whole.frame, 6); assert.equal(chunks.frame, whole.frame);
  whole.advance(70, false, true); assert.equal(whole.frame, 5);
  whole.advance(70, true, true); assert.equal(whole.frame, 6);
  whole.advance(1000, false, true); whole.advance(220, true, true);
  assert.equal(whole.frame, 4);
  whole.advance(0, true, true); assert.equal(whole.frame, 4);
});

test('blocked prone recovery keeps facing locked until there is room to rise', () => {
  const posture = new Crouch(); posture.advance(1500, true, true);
  posture.advance(1000, false, true, () => false);
  assert.equal(posture.prone, true); assert.equal(posture.locksFacing, true);
  posture.advance(1000, false, true, () => true); assert.equal(posture.active, false);
  posture.advance(1500, true, true); posture.reset(); assert.equal(posture.locksFacing, false);
});

test('headroom blocks standing, pause freezes and airborne input does not crouch', () => {
  const crouch = new Crouch(); crouch.advance(220, true, true);
  crouch.advance(220, false, true, () => false); assert.equal(crouch.frame, 4);
  crouch.advance(0, false, true); assert.equal(crouch.frame, 4);
  crouch.advance(55, false, true, () => true); assert.equal(crouch.frame, 3);
  crouch.advance(55, true, true); assert.equal(crouch.frame, 4);
  crouch.advance(55, true, false); assert.equal(crouch.active, false);
  crouch.advance(55, true, true); crouch.reset(); assert.equal(crouch.frame, 0);
});

test('controller down works with D-pad or stick, independently of fire and grenade', () => {
  const pad: PadSnapshot = { index: 0, id: 'test', connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
  const input = new ControllerInput(); input.sample([pad], true);
  const buttons = pad.buttons.map((b, i) => [13, 2, 1].includes(i) ? { pressed: true, value: 1 } : b);
  const result = input.sample([{ ...pad, buttons }], true).controls;
  assert.equal(result.down, true); assert.equal(result.fire, true); assert.equal(result.grenade, true);
  assert.equal(input.sample([{ ...pad, axes: [0, 0.8] }], true).controls.down, true);
  assert.equal(input.sample([{ ...pad, axes: [0, 0.2] }], true).controls.down, false);
  assert.equal(input.sample([{ ...pad, axes: [0, 0.8] }], false).controls.down, false);
});
