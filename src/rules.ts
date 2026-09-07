export type Difficulty = 'normal' | 'easy';
export type Weapon = 'rifle' | 'heavy';
export const LEVEL_WIDTH = 6400;
export const GROUND_Y = 478;
export const BOSS_TRIGGER = 5350;
export const MAX_HEALTH = 5;
export const tuning = (difficulty: Difficulty) => ({
  enemyBulletSpeed: difficulty === 'easy' ? 155 : 220,
  enemyFireDelay: difficulty === 'easy' ? 2100 : 1450,
  invulnerability: difficulty === 'easy' ? 1800 : 1100,
  bossHealth: difficulty === 'easy' ? 90 : 130,
});
export function progressAt(x: number): number {
  return Math.max(0, Math.min(100, Math.floor((x / (LEVEL_WIDTH - 400)) * 100)));
}
export function blastDamage(distance: number, radius = 180): number {
  return distance <= radius ? Math.round(12 + (1 - distance / radius) * 18) : 0;
}
export function scoreFor(kind: string): number {
  return kind === 'boss' || kind === 'overseer' ? 10000 : kind === 'heavy' ? 500 : kind === 'drone' || kind === 'wasp' ? 350 : kind === 'stalker' ? 300 : 200;
}
export function canJump(grounded: boolean, now: number, lastGrounded: number): boolean {
  return grounded || now - lastGrounded < 110;
}
