import test from 'node:test';
import { crouchBody } from '../src/crouch.ts';
import assert from 'node:assert/strict';
import { STAGES, stageEncounters, nemesisAttack, isCitadelEnemy, nextStageId, bastionAttack, beamSpec, mortarVelocity, isBoss, isFlying, isFoundryEnemy, overseerAttack, strikeTiming } from '../src/stages.ts';
import { BOSS_TRIGGER, GROUND_Y, LEVEL_WIDTH, progressAt, scoreFor } from '../src/rules.ts';

test('stage two has an entirely new enemy roster, boss and layout', () => {
  assert.ok(STAGES[2].enemies.every(([, , kind]) => isFoundryEnemy(kind) && !isBoss(kind)));
  assert.equal(STAGES[2].bossKind, 'overseer');
  assert.notDeepEqual(STAGES[2].platforms, STAGES[1].platforms);
  assert.equal(isFlying(STAGES[2].bossKind), true);
  assert.equal(isFlying('stalker'), false);
  assert.equal(scoreFor('overseer'), scoreFor('boss'));
  assert.ok(scoreFor('stalker') > scoreFor('soldier'));
});
test('all missions keep platforms and encounters in bounds and supplies reachable', () => {
  for (const stage of Object.values(STAGES)) {
    for (const [x, y, width] of stage.platforms) {
      assert.ok(x - width / 2 > 0 && x + width / 2 < stage.width);
      assert.ok(stageEncounters(stage.id).every(arena => x + width / 2 < arena.left || x - width / 2 > arena.right), 'boss arenas keep clear ground');
      assert.ok(y < GROUND_Y && GROUND_Y - y <= 192);
    }
    for (const [x, y] of stage.enemies) assert.ok(x > 170 && x < stageEncounters(stage.id).at(-1)!.trigger && y < GROUND_Y);
    for (const supplies of Object.values(stage.supplies)) for (const [x, y] of supplies) {
      assert.ok(x > 0 && x < stage.width && y > 0 && y < GROUND_Y);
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

test('stage three has its own roster and the campaign continues to the final stage', () => {
  assert.ok(STAGES[3].enemies.every(([, , kind]) => isCitadelEnemy(kind) && !isBoss(kind)));
  assert.equal(STAGES[3].bossKind, 'bastion');
  assert.equal(isFlying('bastion'), false);
  assert.equal(isFlying('skimmer'), true);
  assert.notDeepEqual(STAGES[3].platforms, STAGES[2].platforms);
  assert.equal(nextStageId(1), 2);
  assert.equal(nextStageId(2), 3);
  assert.equal(nextStageId(3), 4);
  assert.equal(nextStageId(4), null);
  assert.equal(scoreFor('bastion'), scoreFor('boss'));
});

test('Bastion alternates artillery and high/low lasers without overlapping both lanes', () => {
  for (const enraged of [false, true]) {
    for (let cycle = 0; cycle < 3; cycle++) {
      assert.equal(bastionAttack(cycle * 4, enraged).kind, 'mortar');
      assert.deepEqual(bastionAttack(cycle * 4 + 1, enraged), { kind: 'beam', lane: 'low' });
      assert.equal(bastionAttack(cycle * 4 + 2, enraged).kind, 'mortar');
      assert.deepEqual(bastionAttack(cycle * 4 + 3, enraged), { kind: 'beam', lane: 'high' });
    }
  }
  assert.deepEqual(bastionAttack(0, true), { kind: 'mortar', offsets: [-110, 0, 110] });
  const high = beamSpec('high', 'normal', true);
  const low = beamSpec('low', 'normal', true);
  assert.ok(high.y + high.height / 2 < GROUND_Y - crouchBody(4).height * 0.17, 'a fully crouched player fits under the high laser');
  assert.ok(high.y + high.height / 2 > GROUND_Y - crouchBody(0).height * 0.17, 'standing is unsafe');
  assert.ok(low.y + low.height / 2 > GROUND_Y - crouchBody(8).height * 0.17, 'prone cannot evade the low laser');
  assert.ok(beamSpec('low', 'easy', false).warning > beamSpec('low', 'normal', false).warning);
  assert.ok(low.warning > 1000 && low.active < 500, 'enraged laser keeps time to react and jump');
});

test('artillery follows a ballistic arc to the original target and easy allows more reaction time', () => {
  for (const difficulty of ['normal', 'easy'] as const) for (const targetX of [400, 600, 1200]) {
    const arc = mortarVelocity(800, 360, targetX, 430, difficulty);
    assert.ok(Math.abs(800 + arc.x * arc.time - targetX) < 0.001);
    assert.ok(Math.abs(360 + arc.y * arc.time + arc.gravity * arc.time ** 2 / 2 - 430) < 0.001);
    assert.ok(arc.y < 0);
    assert.ok(arc.time >= 1.1);
  }
  assert.ok(mortarVelocity(800, 360, 400, 430, 'easy').time > mortarVelocity(800, 360, 400, 430, 'normal').time);
});


test('final stage is forty percent longer and progress uses its own width', () => {
  assert.equal(STAGES[4].width, LEVEL_WIDTH * 1.4);
  assert.equal(progressAt(6400, STAGES[4].width), 74);
  assert.equal(progressAt(STAGES[4].width, STAGES[4].width), 100);
  assert.equal(progressAt(3000), 50, 'earlier missions retain their original progress scale');
});
test('three earlier bosses guard ordered arenas before the unique final boss', () => {
  const encounters = stageEncounters(4);
  assert.deepEqual(encounters.map(e => e.kind), [STAGES[1].bossKind, STAGES[2].bossKind, STAGES[3].bossKind, 'nemesis']);
  assert.deepEqual(encounters.map(e => e.final), [false, false, false, true]);
  assert.equal(encounters.at(-1)!.right, STAGES[4].width);
  for (const [index, encounter] of encounters.entries()) {
    assert.equal(encounter.left - encounter.trigger, 10);
    assert.equal(encounter.right - encounter.left, 1040);
    assert.ok(index === 0 || encounter.trigger > encounters[index - 1].right + 800);
    assert.ok(encounter.healthScale > 0 && encounter.healthScale <= 1);
    if (!encounter.final) assert.ok(encounter.healthScale < 1);
  }
  for (const stage of [1, 2, 3] as const) {
    assert.equal(stageEncounters(stage).length, 1);
    assert.equal(stageEncounters(stage)[0].trigger, BOSS_TRIGGER);
    assert.equal(stageEncounters(stage)[0].healthScale, 1);
  }
});
test('Nemesis cycles through spread, artillery and separately telegraphed laser lanes', () => {
  for (const enraged of [false, true]) {
    assert.deepEqual(nemesisAttack(0, enraged), { kind: 'volley', count: enraged ? 7 : 5 });
    assert.equal(nemesisAttack(1, enraged).kind, 'mortar');
    assert.deepEqual(nemesisAttack(2, enraged), { kind: 'beam', lane: 'low' });
    assert.deepEqual(nemesisAttack(3, enraged), { kind: 'beam', lane: 'high' });
    assert.deepEqual(nemesisAttack(4, enraged), nemesisAttack(0, enraged));
  }
  assert.equal(isBoss('nemesis'), true);
  assert.equal(isFlying('nemesis'), true);
  assert.ok(scoreFor('nemesis') > scoreFor('boss'));
});
