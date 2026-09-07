import type { EnemyKind as HarborEnemyKind } from './enemy-animation';
import type { Difficulty } from './rules';

export type StageId = 1 | 2;
export type FoundryEnemyKind = 'stalker' | 'wasp' | 'overseer';
export type StageEnemyKind = HarborEnemyKind | FoundryEnemyKind;
export const isFoundryEnemy = (kind: StageEnemyKind): kind is FoundryEnemyKind =>
  kind === 'stalker' || kind === 'wasp' || kind === 'overseer';
export const isBoss = (kind: StageEnemyKind) => kind === 'boss' || kind === 'overseer';
export const isFlying = (kind: StageEnemyKind) => kind === 'drone' || kind === 'wasp' || kind === 'overseer';
type Placement = readonly [number, number];
interface Stage {
  id: StageId; name: string; subtitle: string; bossName: string; bossKind: 'boss' | 'overseer';
  sector: string; platforms: readonly (readonly [number, number, number])[];
  enemies: readonly (readonly [number, number, StageEnemyKind])[];
  supplies: Record<'heavy' | 'health' | 'grenade', readonly Placement[]>;
}
export const STAGES: Record<StageId, Stage> = {
  1: {
    id: 1, name: 'IRON HARBOR', subtitle: '錆びた港湾基地', bossName: 'GOLIATH', bossKind: 'boss',
    sector: 'INDUSTRIAL COMPLEX',
    platforms: [[760, 386, 190], [1120, 330, 160], [1660, 393, 240], [2190, 366, 190], [2540, 298, 170], [3020, 391, 250], [3600, 370, 180], [3970, 312, 210], [4580, 390, 230], [5150, 365, 170]],
    enemies: [
      ...[680, 1120, 1440, 1920, 2380, 2780, 3290, 3770, 4250, 4770, 5200].map((x, i) => [x, 428, i % 3 === 2 ? 'heavy' : 'soldier'] as const),
      ...[1350, 2530, 3540, 4630].map(x => [x, 255, 'drone'] as const),
    ],
    supplies: { heavy: [[520, 443], [1660, 345], [3200, 443], [4780, 443]], health: [[2150, 320], [3920, 265], [5330, 443]], grenade: [[1140, 285], [3030, 345], [5120, 320]] },
  },
  2: {
    id: 2, name: 'EMBER FOUNDRY', subtitle: '灼熱の兵器工廠', bossName: 'OVERSEER', bossKind: 'overseer',
    sector: 'FURNACE CORE',
    platforms: [[720, 398, 200], [1060, 322, 180], [1510, 380, 230], [1920, 302, 190], [2440, 386, 240], [2810, 310, 190], [3290, 394, 230], [3650, 316, 190], [4150, 380, 240], [4510, 300, 190], [5010, 385, 220]],
    enemies: [[650, 448, 'stalker'], [1020, 240, 'wasp'], [1400, 448, 'stalker'], [1810, 448, 'stalker'], [2060, 225, 'wasp'], [2360, 448, 'stalker'], [2800, 230, 'wasp'], [3130, 448, 'stalker'], [3540, 448, 'stalker'], [3810, 230, 'wasp'], [4210, 448, 'stalker'], [4550, 215, 'wasp'], [4860, 448, 'stalker'], [5200, 448, 'stalker']],
    supplies: { heavy: [[470, 443], [1920, 261], [3290, 350], [5170, 443]], health: [[1510, 339], [3650, 275], [5380, 443]], grenade: [[1060, 281], [2810, 269], [4510, 259]] },
  },
};

export function overseerAttack(turn: number, enraged: boolean) {
  return turn % 2 === 0
    ? { kind: 'volley' as const, count: enraged ? 7 : 5 }
    : { kind: 'strike' as const, offsets: enraged ? [-140, 0, 140] : [-110, 110] };
}
export const strikeTiming = (difficulty: Difficulty) => ({ warning: difficulty === 'easy' ? 1400 : 1100, active: 380 });
