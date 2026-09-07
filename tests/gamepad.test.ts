import test from 'node:test';
import assert from 'node:assert/strict';
import { ControllerInput, readGamepads, type PadSnapshot } from '../src/gamepad.ts';
const pad = (pressed: number[] = [], axes = [0, 0], index = 0): PadSnapshot => ({
  index, id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',
  connected: true, mapping: 'standard', axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});

test('DS4 standard buttons support simultaneous movement, aim, jump, fire and grenade', () => {
  const input = new ControllerInput(); input.sample([pad()], true);
  const frame = input.sample([pad([0, 1, 2, 12, 15])], true);
  assert.deepEqual(frame.controls, { left: false, right: true, up: true, down: false, jump: true, fire: true, grenade: true });
  assert.equal(input.sample([pad([5, 7])], true).controls.fire, true);
  assert.equal(input.sample([pad([5, 7])], true).controls.grenade, true);
  assert.equal(input.sample([pad([13, 14])], true).controls.down, true);
  assert.equal(input.sample([pad([13, 14])], true).controls.left, true);
});

test('stick drift is ignored and analog triggers can activate fire', () => {
  const input = new ControllerInput(); input.sample([pad()], true);
  const idle = input.sample([pad([], [0.25, -0.25])], true).controls;
  assert.equal(idle.right || idle.left || idle.up || idle.down, false);
  assert.equal(input.sample([pad([], [-0.26, -0.26])], true).controls.left, true);
  assert.equal(input.sample([pad([], [-0.26, -0.26])], true).controls.up, true);
  const trigger = pad(); trigger.buttons[7] = { pressed: false, value: 0.7 };
  assert.equal(input.sample([trigger], true).controls.fire, true);
});

test('deploy does not become a jump until release; pause and menu movement are edges', () => {
  const input = new ControllerInput(); input.sample([pad()], false);
  assert.equal(input.sample([pad([0])], false).confirm, true);
  assert.equal(input.sample([pad([0])], true).controls.jump, false);
  input.sample([pad()], true);
  assert.equal(input.sample([pad([0])], true).controls.jump, true);
  assert.equal(input.sample([pad([9, 15])], false).pause, true);
  const held = input.sample([pad([9, 15])], false);
  assert.equal(held.pause || held.menuRight, false);
});

test('disconnect clears input, reconnect and focus return cannot trigger menu actions', () => {
  const input = new ControllerInput(); input.sample([null, pad([], [0, 0], 1)], true);
  input.sample([pad([2, 15], [0, 0], 1)], true);
  const lost = input.sample([], true);
  assert.equal(lost.disconnected, true);
  assert.equal(Object.values(lost.controls).some(Boolean), false);
  assert.equal(input.sample([], false).disconnected, false);
  assert.equal(input.sample([pad([9])], false).pause, false);
  input.sample([pad()], false);
  input.blur();
  assert.equal(input.sample([pad([9])], false).pause, false);
  assert.equal(input.sample([pad([0, 2, 15])], true, false).controls.fire, false);
  assert.equal(input.sample([pad([0])], false).confirm, false);
  input.sample([pad()], false);
  assert.equal(input.sample([pad([0])], false).confirm, true);
});

test('active pad stays selected and unsupported layouts never generate controls', () => {
  const input = new ControllerInput(); const second = pad([], [0, 0], 1);
  input.sample([null, second], true);
  assert.equal(input.sample([pad([2]), second], true).controls.fire, false);
  assert.equal(input.sample([pad([2])], true).disconnected, true);
  const unknown = { ...pad([0, 2]), mapping: '' };
  const frame = input.sample([unknown], true);
  assert.equal(frame.unsupported, true);
  assert.equal(Object.values(frame.controls).some(Boolean), false);
  assert.doesNotThrow(() => input.sample([{ ...pad(), buttons: [], axes: [] }], true));
});

test('unavailable or denied Gamepad API returns no input', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
    assert.deepEqual(readGamepads(), []);
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads() { throw new Error('denied'); } } });
    assert.deepEqual(readGamepads(), []);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else Reflect.deleteProperty(globalThis, 'navigator');
  }
});
