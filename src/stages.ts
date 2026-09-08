import type { EnemyKind as HarborEnemyKind } from './enemy-animation';
import type { Difficulty } from './rules';

export type StageId = 1 | 2 | 3 | 4;
export type FoundryEnemyKind = 'stalker' | 'wasp' | 'overseer';
export type CitadelEnemyKind = 'mortar' | 'skimmer' | 'bastion';
export type StageEnemyKind = HarborEnemyKind | FoundryEnemyKind | CitadelEnemyKind | 'nemesis';
export type BossKind = 'boss' | 'overseer' | 'bastion' | 'nemesis';
export const isCitadelEnemy = (kind: StageEnemyKind): kind is CitadelEnemyKind =>
  kind === 'mortar' || kind === 'skimmer' || kind === 'bastion';
export const isFoundryEnemy = (kind: StageEnemyKind): kind is FoundryEnemyKind =>
  kind === 'stalker' || kind === 'wasp' || kind === 'overseer';
export const isBoss = (kind: StageEnemyKind) => kind === 'boss' || kind === 'overseer' || kind === 'bastion' || kind === 'nemesis';
export const isFlying = (kind: StageEnemyKind) => kind === 'drone' || kind === 'wasp' || kind === 'overseer' || kind === 'skimmer' || kind === 'nemesis';
type Placement = readonly [number, number];
interface Stage {
  id: StageId; width: number; name: string; subtitle: string; bossName: string; bossKind: BossKind;
  sector: string; platforms: readonly (readonly [number, number, number])[];
  enemies: readonly (readonly [number, number, StageEnemyKind])[];
  supplies: Record<'heavy' | 'health' | 'grenade', readonly Placement[]>;
}
export const STAGES: Record<StageId, Stage> = {
  1: {
    id: 1, width: 6400, name: 'IRON HARBOR', subtitle: '錆びた港湾基地', bossName: 'GOLIATH', bossKind: 'boss',
    sector: 'INDUSTRIAL COMPLEX',
    platforms: [[760, 386, 190], [1120, 330, 160], [1660, 393, 240], [2190, 366, 190], [2540, 298, 170], [3020, 391, 250], [3600, 370, 180], [3970, 312, 210], [4580, 390, 230], [5150, 365, 170]],
    enemies: [
      ...[680, 1120, 1440, 1920, 2380, 2780, 3290, 3770, 4250, 4770, 5200].map((x, i) => [x, 428, i % 3 === 2 ? 'heavy' : 'soldier'] as const),
      ...[1350, 2530, 3540, 4630].map(x => [x, 255, 'drone'] as const),
    ],
    supplies: { heavy: [[520, 443], [1660, 345], [3200, 443], [4780, 443]], health: [[2150, 320], [3920, 265], [5330, 443]], grenade: [[1140, 285], [3030, 345], [5120, 320]] },
  },
  2: {
    id: 2, width: 6400, name: 'EMBER FOUNDRY', subtitle: '灼熱の兵器工廠', bossName: 'OVERSEER', bossKind: 'overseer',
    sector: 'FURNACE CORE',
    platforms: [[720, 398, 200], [1060, 322, 180], [1510, 380, 230], [1920, 302, 190], [2440, 386, 240], [2810, 310, 190], [3290, 394, 230], [3650, 316, 190], [4150, 380, 240], [4510, 300, 190], [5010, 385, 220]],
    enemies: [[650, 448, 'stalker'], [1020, 240, 'wasp'], [1400, 448, 'stalker'], [1810, 448, 'stalker'], [2060, 225, 'wasp'], [2360, 448, 'stalker'], [2800, 230, 'wasp'], [3130, 448, 'stalker'], [3540, 448, 'stalker'], [3810, 230, 'wasp'], [4210, 448, 'stalker'], [4550, 215, 'wasp'], [4860, 448, 'stalker'], [5200, 448, 'stalker']],
    supplies: { heavy: [[470, 443], [1920, 261], [3290, 350], [5170, 443]], health: [[1510, 339], [3650, 275], [5380, 443]], grenade: [[1060, 281], [2810, 269], [4510, 259]] },
  },
  3: {
    id: 3, width: 6400, name: 'FROST CITADEL', subtitle: '雪嶺の通信要塞', bossName: 'BASTION', bossKind: 'bastion',
    sector: 'UPLINK RIDGE',
    platforms: [[690, 392, 180], [1030, 315, 190], [1480, 375, 220], [1880, 298, 170], [2320, 396, 210], [2690, 323, 230], [3150, 386, 190], [3500, 303, 180], [3980, 396, 230], [4350, 319, 200], [4930, 379, 240]],
    enemies: [[660, 439, 'mortar'], [1080, 233, 'skimmer'], [1460, 439, 'mortar'], [1840, 221, 'skimmer'], [2190, 439, 'mortar'], [2550, 439, 'mortar'], [2810, 219, 'skimmer'], [3200, 439, 'mortar'], [3630, 229, 'skimmer'], [4000, 439, 'mortar'], [4380, 217, 'skimmer'], [4710, 439, 'mortar'], [5130, 230, 'skimmer']],
    supplies: { heavy: [[470, 443], [1880, 257], [3150, 345], [5170, 443]], health: [[1480, 334], [3500, 262], [5400, 443]], grenade: [[1030, 274], [2690, 282], [4350, 278]] },
  },
  4: {
    id: 4, width: 8960, name: 'NEMESIS CORE', subtitle: '最終防衛線・中枢要塞', bossName: 'NEMESIS', bossKind: 'nemesis',
    sector: 'INNER DEFENSE LINE',
    platforms: [[690, 392, 200], [1040, 315, 180], [2830, 388, 190], [3150, 310, 180], [4800, 390, 200], [5140, 315, 170], [6860, 389, 210], [7190, 310, 190], [7570, 385, 220]],
    enemies: [[650, 428, 'heavy'], [1100, 235, 'wasp'], [2820, 448, 'stalker'], [3180, 439, 'mortar'], [4800, 230, 'skimmer'], [5170, 428, 'heavy'], [6770, 439, 'mortar'], [7140, 235, 'wasp'], [7490, 448, 'stalker']],
    supplies: {
      heavy: [[470, 443], [2830, 347], [4800, 349], [7570, 344]],
      health: [[1040, 274], [3150, 269], [5140, 274], [7800, 443]],
      grenade: [[690, 351], [7190, 269]],
    },
  },
};

export function overseerAttack(turn: number, enraged: boolean) {
  return turn % 2 === 0
    ? { kind: 'volley' as const, count: enraged ? 7 : 5 }
    : { kind: 'strike' as const, offsets: enraged ? [-140, 0, 140] : [-110, 110] };
}
export const strikeTiming = (difficulty: Difficulty) => ({ warning: difficulty === 'easy' ? 1400 : 1100, active: 380 });

export function nextStageId(stage: StageId): StageId | null {
  return stage === 1 ? 2 : stage === 2 ? 3 : stage === 3 ? 4 : null;
}

export function bastionAttack(turn: number, enraged: boolean) {
  if (turn % 2 === 0) return { kind: 'mortar' as const, offsets: enraged ? [-110, 0, 110] : [-65, 65] };
  return { kind: 'beam' as const, lane: turn % 4 === 1 ? 'low' as const : 'high' as const };
}
export function beamSpec(lane: 'low' | 'high', difficulty: Difficulty, enraged: boolean) {
  return { y: lane === 'low' ? 462 : 412, height: 18,
    warning: (difficulty === 'easy' ? 1500 : 1250) - (enraged ? 150 : 0), active: 380 };
}

// Solve the arc to the position at firing time; shells never home on the player.
export function mortarVelocity(x: number, y: number, targetX: number, targetY: number, difficulty: Difficulty) {
  const gravity = 420;
  const time = Math.max(1.1, Math.min(1.8, Math.abs(targetX - x) / 310)) + (difficulty === 'easy' ? 0.25 : 0);
  return { x: (targetX - x) / time, y: (targetY - y) / time - gravity * time / 2, gravity, time };
}

export interface BossEncounter {
  kind: BossKind; name: string; trigger: number; left: number; right: number;
  final: boolean; healthScale: number;
}
const FINAL_ENCOUNTERS: readonly BossEncounter[] = [
  { kind: 'boss', name: 'GOLIATH', trigger: 1490, left: 1500, right: 2540, final: false, healthScale: 0.65 },
  { kind: 'overseer', name: 'OVERSEER', trigger: 3490, left: 3500, right: 4540, final: false, healthScale: 0.65 },
  { kind: 'bastion', name: 'BASTION', trigger: 5490, left: 5500, right: 6540, final: false, healthScale: 0.65 },
  { kind: 'nemesis', name: 'NEMESIS', trigger: 7910, left: 7920, right: 8960, final: true, healthScale: 1 },
];
export function stageEncounters(stageId: StageId): readonly BossEncounter[] {
  if (stageId === 4) return FINAL_ENCOUNTERS;
  const stage = STAGES[stageId];
  return [{ kind: stage.bossKind, name: stage.bossName, trigger: 5350, left: 5360, right: 6400, final: true, healthScale: 1 }];
}
export function nemesisAttack(turn: number, enraged: boolean) {
  switch (turn % 4) {
    case 0: return { kind: 'volley' as const, count: enraged ? 7 : 5 };
    case 1: return { kind: 'mortar' as const, offsets: enraged ? [-120, 0, 120] : [-70, 70] };
    default: return { kind: 'beam' as const, lane: turn % 4 === 2 ? 'low' as const : 'high' as const };
  }
}
