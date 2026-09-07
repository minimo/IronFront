import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, isBoss, isFlying, isFoundryEnemy, overseerAttack, strikeTiming } from '../src/stages.ts';
import { BOSS_TRIGGER, GROUND_Y, LEVEL_WIDTH, scoreFor } from '../src/rules.ts';

test('stage two has an entirely new enemy roster, boss and layout', () => {
  assert.ok(STAGES[2].enemies.every(([, , kind]) => isFoundryEnemy(kind) && !isBoss(kind)));
  assert.equal(STAGES[2].bossKind, 'overseer');
  assert.notDeepEqual(STAGES[2].platforms, STAGES[1].platforms);
  assert.equal(isFlying(STAGES[2].bossKind), true);
  assert.equal(isFlying('stalker'), false);
  assert.equal(scoreFor('overseer'), scoreFor('boss'));
  assert.ok(scoreFor('stalker') > scoreFor('soldier'));
});
test('both missions keep platforms and encounters in bounds and supplies reachable', () => {
  for (const stage of Object.values(STAGES)) {
    for (const [x, y, width] of stage.platforms) {
      assert.ok(x - width / 2 > 0 && x + width / 2 < BOSS_TRIGGER);
      assert.ok(y < GROUND_Y && GROUND_Y - y <= 192);
    }
    for (const [x, y] of stage.enemies) assert.ok(x > 170 && x < BOSS_TRIGGER && y < GROUND_Y);
    for (const supplies of Object.values(stage.supplies)) for (const [x, y] of supplies) {
      assert.ok(x > 0 && x < LEVEL_WIDTH && y > 0 && y < GROUND_Y);
      assert.ok(y >= GROUND_Y - 40 || stage.platforms.some(([px, py, w]) => Math.abs(x - px) <= w / 2 && py - y >= 25 && py - y <= 50));
    }
  }
});
test('Overseer alternates aimed volleys and telegraphed strikes, intensifying below half health', () => {
  for (const enraged of [false, true]) {
    for (let turn = 0; turn < 8; turn++) assert.equal(overseerAttack(turn, enraged).kind, turn % 2 === 0 ? 'volley' : 'strike');
  }
  assert.deepEqual(overseerAttack(0, false), { kind: 'volley', count: 5 });
  assert.deepEqual(overseerAttack(0, true), { kind: 'volley', count: 7 });
  assert.deepEqual(overseerAttack(1, false), { kind: 'strike', offsets: [-110, 110] });
  assert.deepEqual(overseerAttack(1, true), { kind: 'strike', offsets: [-140, 0, 140] });
  assert.ok(strikeTiming('easy').warning > strikeTiming('normal').warning);
  // Even the center-targeted enraged strike allows walking out before it fires.
  assert.ok(strikeTiming('normal').warning / 1000 * 245 > 64);
});
