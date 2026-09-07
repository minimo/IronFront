import type Phaser from 'phaser';
import { keyedSource } from './character-animation';
import { WALK_FRAMES, walkFoot, walkKnee } from './enemy-gait';
import type { Joint } from './enemy-gait';

type Point = readonly [number, number];
type Limb = { from: Point; to: Point; mask: readonly Point[] };
const RIGS = {
  soldier: {
    hipX: 290, hipY: 268, waist: [206, 112], ankle: [280, 300], sole: 333,
    thigh: { from: [220, 144], to: [238, 222], mask: [[184, 126], [247, 128], [260, 187], [266, 232], [226, 251], [199, 207]] },
    shin: { from: [238, 222], to: [280, 300], mask: [[216, 211], [259, 208], [297, 253], [310, 292], [291, 313], [260, 306], [256, 279], [224, 254]] },
    boot: [[264, 284], [307, 281], [328, 308], [302, 334], [244, 335], [240, 316], [261, 301]],
    pelvis: [[151, 109], [260, 109], [254, 150], [177, 156], [143, 141]],
  },
  heavy: {
    hipX: 239, hipY: 268, waist: [184, 108], ankle: [115, 288], sole: 321,
    thigh: { from: [200, 142], to: [205, 211], mask: [[174, 123], [232, 120], [245, 185], [237, 224], [203, 238], [172, 206]] },
    shin: { from: [205, 211], to: [280, 283], mask: [[187, 204], [233, 193], [270, 233], [307, 253], [311, 284], [278, 303], [250, 284], [214, 258], [193, 238]] },
    boot: [[88, 275], [139, 272], [146, 323], [53, 323], [52, 302], [82, 284]],
    pelvis: [[130, 108], [237, 108], [234, 153], [155, 154], [126, 137]],
  },
} as const;
const BOOT_SCALE = 1.05;
const THIGH_LENGTH = 100, SHIN_LENGTH = 110;
const FLOOR = 490;

/** Bake twelve consistent drawings from one costume sample. The source sheet's
 * other poses are not used: their inconsistent limb identities cannot form a loop.
 * Knee articulation and a grounded foot path provide the actual frame sequence. */
export function createSoldierLegs(scene: Phaser.Scene, kind: 'soldier' | 'heavy') {
  const atlasFrame = scene.textures.get('atlas').get(kind), rig = RIGS[kind];
  const source = keyedSource(scene, `enemy-${kind}-walk-source`);
  const w = atlasFrame.cutWidth, h = atlasFrame.cutHeight;
  const texture = scene.textures.createCanvas(`enemy-${kind}-lower`, w * 4, h * 4)!;
  const ctx = texture.context;
  ctx.imageSmoothingEnabled = false;

  function cutout(mask: readonly Point[]) {
    ctx.beginPath(); mask.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.clip(); ctx.drawImage(source, 0, 0);
  }
  function bone(limb: Limb, start: Joint, end: Joint) {
    const dx = limb.to[0] - limb.from[0], dy = limb.to[1] - limb.from[1];
    ctx.save(); ctx.translate(start.x, start.y);
    ctx.rotate(Math.atan2(end.y - start.y, end.x - start.x));
    ctx.scale(Math.hypot(end.x - start.x, end.y - start.y) / Math.hypot(dx, dy), 1.05);
    ctx.rotate(-Math.atan2(dy, dx)); ctx.translate(-limb.from[0], -limb.from[1]);
    cutout(limb.mask); ctx.restore();
  }
  function leg(phase: number, far: boolean, airborne: boolean) {
    const foot = airborne ? { x: far ? -60 : 55, y: far ? FLOOR - 65 : FLOOR - 35 } : walkFoot(phase, FLOOR);
    const hip = { x: rig.hipX + (far ? -5 : 5), y: rig.hipY };
    const ankle = { x: rig.hipX + foot.x, y: foot.y - (rig.sole - rig.ankle[1]) * BOOT_SCALE };
    const knee = walkKnee(hip, ankle, THIGH_LENGTH, SHIN_LENGTH);
    ctx.save();
    // A consistent darker far leg makes left/right exchanges readable.
    ctx.filter = far ? 'brightness(0.7)' : 'none';
    bone(rig.thigh, hip, knee); bone(rig.shin, knee, ankle);
    // Cover the knee seam with the original cap, keeping it attached to the joint.
    ctx.save(); ctx.translate(knee.x, knee.y); ctx.scale(1.05, 1.05);
    ctx.translate(-rig.thigh.to[0], -rig.thigh.to[1]);
    ctx.beginPath(); ctx.arc(rig.thigh.to[0], rig.thigh.to[1], 19, 0, Math.PI * 2);
    ctx.clip(); ctx.drawImage(source, 0, 0); ctx.restore();
    ctx.save(); ctx.translate(ankle.x, ankle.y); ctx.scale(BOOT_SCALE, BOOT_SCALE);
    ctx.translate(-rig.ankle[0], -rig.ankle[1]); cutout(rig.boot); ctx.restore();
    ctx.restore();
  }
  for (let i = 0; i <= WALK_FRAMES; i++) {
    const x = i % 4 * w, y = Math.floor(i / 4) * h, phase = i / WALK_FRAMES;
    ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 248, w, h - 248); ctx.clip();
    leg(phase + 0.5, true, i === WALK_FRAMES); leg(phase, false, i === WALK_FRAMES);
    ctx.save(); ctx.translate(rig.hipX, 230); ctx.scale(1.1, 1.1);
    ctx.translate(-rig.waist[0], -rig.waist[1]); cutout(rig.pelvis); ctx.restore();
    ctx.restore(); texture.add(i === WALK_FRAMES ? 'jump' : 'walk-' + i, 0, x, y, w, h);
  }
  // The same double-support drawing is used for idle, avoiding a costume or
  // leg-length change when the soldier stops at either end of a step.
  const idle = texture.get('walk-0');
  texture.add('idle', 0, idle.cutX, idle.cutY, w, h);
  texture.refresh();
}
