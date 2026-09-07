import test from 'node:test';
import assert from 'node:assert/strict';
import { progressAt, blastDamage, canJump, scoreFor, tuning } from '../src/rules.ts';

test('mission progress clamps both ends of the level', () => {
  assert.equal(progressAt(-100), 0);
  assert.equal(progressAt(3000), 50);
  assert.equal(progressAt(6400), 100);
});
test('grenade blast has falloff and never damages outside its radius', () => {
  assert.equal(blastDamage(0), 30);
  assert.equal(blastDamage(90), 21);
  assert.equal(blastDamage(180), 12);
  assert.equal(blastDamage(181), 0);
});
test('coyote time allows a late ledge jump but cannot enable a second jump', () => {
  assert.equal(canJump(true, 500, 0), true);
  assert.equal(canJump(false, 109, 0), true);
  assert.equal(canJump(false, 110, 0), false);
  assert.equal(canJump(false, 500, -999), false);
});
test('easy reduces enemy pressure and lengthens damage protection', () => {
  assert.ok(tuning('easy').enemyBulletSpeed < tuning('normal').enemyBulletSpeed);
  assert.ok(tuning('easy').enemyFireDelay > tuning('normal').enemyFireDelay);
  assert.ok(tuning('easy').invulnerability > tuning('normal').invulnerability);
  assert.ok(tuning('easy').bossHealth < tuning('normal').bossHealth);
});
test('boss defeat earns a distinct completion reward', () => {
  assert.equal(scoreFor('boss'), 10000);
  assert.ok(scoreFor('heavy') > scoreFor('soldier'));
});
