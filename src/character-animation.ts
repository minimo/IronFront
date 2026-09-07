import type Phaser from 'phaser';
import { advanceAim, aimDirection, aimFrame } from './aim';
import { CROUCH_DROP } from './crouch';
import { createProneTexture, ProneAnimation } from './prone-animation';

export const RUN_FRAME_MS = 50;
export const RUN_FRAME_COUNT = 12;

const COLUMNS = 4;
const ROWS = 3;
const SCALE = 0.17;
const WIDTH = 640, HEIGHT = 506, HIP_X = 262, HIP_Y = 250;
const UPPER_SCALE = 0.85;
// Source bounds, waist seam and muzzle tip in the 1536 × 1024 upper-body atlas.
// The shared row boundary is above y=512 to retain the vertical rifle's tip.
const UPPER_POSES = [
  { x: 0, y: 0, w: 512, h: 480, waist: [187, 424], muzzle: [475, 289] },
  { x: 512, y: 0, w: 512, h: 480, waist: [680, 428], muzzle: [961, 157] },
  { x: 1024, y: 0, w: 512, h: 480, waist: [1173, 430], muzzle: [1417, 106] },
  { x: 0, y: 480, w: 512, h: 544, waist: [192, 927], muzzle: [397, 544] },
  { x: 512, y: 480, w: 496, h: 544, waist: [681, 932], muzzle: [858, 517] },
  { x: 1008, y: 480, w: 528, h: 544, waist: [1158, 936], muzzle: [1237, 507] },
];
// Measured waist seams in the 1774 × 887 throwing atlas, in reading order.
const THROW_WAISTS = [
  [205, 377], [631, 376], [1078, 382], [1530, 384],
  [200, 762], [601, 757], [1037, 757], [1452, 757],
];
const THROW_HAND = [420, 493]; // Open fingertips in release pose (frame 5).
// Local hip anchors measured in each 362px cell of the 1448 × 1086 source.
// Anchor the torso, not the lowest boot: airborne poses must retain lifted feet.
const HIP_ANCHORS = [
  [170, 171], [160, 177], [147, 177], [137, 177],
  [185, 158], [159, 158], [152, 158], [139, 158],
  [177, 150], [148, 152], [160, 158], [140, 148],
];

export function keyedSource(scene: Phaser.Scene, key: string) {
  const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const cutout = document.createElement('canvas');
  cutout.width = source.width;
  cutout.height = source.height;
  const ctx = cutout.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, cutout.width, cutout.height);
  // The source uses a magenta color key; tolerate compression/edge color drift.
  for (let i = 0; i < pixels.data.length; i += 4) {
    const r = pixels.data[i], g = pixels.data[i + 1], b = pixels.data[i + 2];
    if (r > g * 1.5 + 30 && b > g * 1.5 + 30) pixels.data[i + 3] = 0;
  }
  ctx.putImageData(pixels, 0, 0);
  return cutout;
}

function keepConnectedLowerBody(texture: Phaser.Textures.CanvasTexture, frame: string) {
  const f = texture.get(frame), ctx = texture.context;
  const image = ctx.getImageData(f.cutX, f.cutY, f.cutWidth, f.cutHeight);
  const width = image.width, height = image.height, count = width * height;
  const visited = new Uint8Array(count), queue = new Int32Array(count);
  let largest = new Int32Array(0);
  // The belt connects both legs. Discard detached fragments of the original
  // rifle/hand that extend below the waist in some full-body running poses.
  for (let start = 0; start < count; start++) {
    if (visited[start] || !image.data[start * 4 + 3]) continue;
    let head = 0, tail = 1;
    queue[0] = start; visited[start] = 1;
    while (head < tail) {
      const index = queue[head++], x = index % width, y = Math.floor(index / width);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const next = ny * width + nx;
        if (!visited[next] && image.data[next * 4 + 3]) {
          visited[next] = 1; queue[tail++] = next;
        }
      }
    }
    if (tail > largest.length) largest = queue.slice(0, tail);
  }
  visited.fill(0);
  for (const index of largest) visited[index] = 1;
  for (let i = 0; i < count; i++) if (!visited[i]) image.data[i * 4 + 3] = 0;
  ctx.putImageData(image, f.cutX, f.cutY);
}

export function createCharacterTextures(scene: Phaser.Scene) {
  createProneTexture(scene, keyedSource(scene, 'hero-prone-source'));
  const source = keyedSource(scene, 'hero-run-source');
  const width = WIDTH, height = HEIGHT;
  const cellWidth = source.width / COLUMNS, cellHeight = source.height / ROWS;
  const scale = 1.6;
  // Keep the texture compact instead of a 7680px-wide strip (mobile GPU limits).
  const texture = scene.textures.createCanvas('hero-lower', width * COLUMNS, height * (ROWS + 2))!;
  texture.context.imageSmoothingEnabled = false;
  HIP_ANCHORS.forEach(([hipX, hipY], frame) => {
    const column = frame % COLUMNS, row = Math.floor(frame / COLUMNS);
    const x = column * width, y = row * height;
    // Pose 4's trailing boot crosses the nominal grid line. Move that shared
    // boundary into the empty gap so pose 3 never includes a fragment of it.
    const sourceLeft = row === 0 && column === 3 ? 1068 / 1448 * source.width : column * cellWidth;
    const sourceRight = row === 0 && column === 2 ? 1068 / 1448 * source.width : (column + 1) * cellWidth;
    const sourceOffset = (sourceLeft - column * cellWidth) / cellWidth * 362;
    texture.context.save();
    texture.context.beginPath();
    // Retain the belt and legs only; the upper body covers the waist overlap.
    // Near the belt, exclude the old horizontal rifle's dangling magazine.
    texture.context.rect(x + HIP_X - 130, y + 236, 245, 32);
    texture.context.rect(x, y + 268, width, height - 268);
    texture.context.clip();
    texture.context.drawImage(source, sourceLeft, row * cellHeight, sourceRight - sourceLeft, cellHeight,
      x + Math.round(HIP_X + (sourceOffset - hipX) * scale), y + Math.round(HIP_Y - hipY * scale),
      (sourceRight - sourceLeft) / cellWidth * 362 * scale, 362 * scale);
    texture.context.restore();
    texture.add('run-' + frame, 0, x, y, width, height);
    keepConnectedLowerBody(texture, 'run-' + frame);
  });

  const legs = keyedSource(scene, 'hero-legs-source');
  const legPoses = [
    { name: 'idle', x: 0, waistX: 460, waistY: 228, scale: 0.486 },
    { name: 'jump', x: 887, waistX: 1190, waistY: 177, scale: 0.44 },
  ];
  legPoses.forEach((pose, i) => {
    const x = i * width, y = ROWS * height;
    texture.context.save();
    texture.context.beginPath();
    texture.context.rect(x, y, width, height);
    texture.context.clip();
    texture.context.drawImage(legs, pose.x, 0, 887, 887,
      x + HIP_X + (pose.x - pose.waistX) * pose.scale, y + HIP_Y - pose.waistY * pose.scale,
      887 * pose.scale, 887 * pose.scale);
    texture.context.restore();
    texture.add(pose.name, 0, x, y, width, height);
  });
  const crouching = keyedSource(scene, 'hero-crouch-source');
  const crouchWaists = [[291, 130], [856, 203], [292, 796], [877, 862]];
  crouchWaists.forEach(([waistX, waistY], i) => {
    const x = i * width, y = (ROWS + 1) * height;
    const sx = i % 2 * 627, sy = Math.floor(i / 2) * 627;
    texture.context.save();
    texture.context.beginPath(); texture.context.rect(x, y, width, height); texture.context.clip();
    texture.context.drawImage(crouching, sx, sy, 627, 627,
      x + HIP_X + (sx - waistX) * 0.52, y + HIP_Y + (sy - waistY) * 0.52,
      627 * 0.52, 627 * 0.52);
    texture.context.restore();
    texture.add('crouch-' + (i + 1), 0, x, y, width, height);
  });
  texture.refresh();

  const upperSource = keyedSource(scene, 'hero-upper-source');
  const upper = scene.textures.createCanvas('hero-upper', 640 * 3, 640 * 2)!;
  upper.context.imageSmoothingEnabled = false;
  UPPER_POSES.forEach((pose, i) => {
    const x = i % 3 * 640, y = Math.floor(i / 3) * 640;
    upper.context.save();
    upper.context.beginPath();
    upper.context.rect(x, y, 640, 640);
    upper.context.clip();
    upper.context.drawImage(upperSource, pose.x, pose.y, pose.w, pose.h,
      x + 320 + (pose.x - pose.waist[0]) * UPPER_SCALE,
      y + 600 + (pose.y - pose.waist[1]) * UPPER_SCALE,
      pose.w * UPPER_SCALE, pose.h * UPPER_SCALE);
    upper.context.restore();
    upper.add(i, 0, x, y, 640, 640);
  });
  upper.refresh();

  const throwSource = keyedSource(scene, 'hero-throw-source');
  const throwing = scene.textures.createCanvas('hero-throw', 640 * 4, 640 * 2)!;
  throwing.context.imageSmoothingEnabled = false;
  THROW_WAISTS.forEach(([waistX, waistY], i) => {
    const x = i % 4 * 640, y = Math.floor(i / 4) * 640;
    const sx = i % 4 * 443.5, sy = Math.floor(i / 4) * 443.5;
    throwing.context.save();
    throwing.context.beginPath();
    throwing.context.rect(x, y, 640, 640);
    throwing.context.clip();
    throwing.context.drawImage(throwSource, sx, sy, 443.5, 443.5,
      x + 320 + (sx - waistX) * UPPER_SCALE,
      y + 600 + (sy - waistY) * UPPER_SCALE,
      443.5 * UPPER_SCALE, 443.5 * UPPER_SCALE);
    throwing.context.restore();
    throwing.add(i, 0, x, y, 640, 640);
  });
  throwing.refresh();
}

export class CharacterAnimation {
  readonly lower: Phaser.GameObjects.Image;
  readonly upper: Phaser.GameObjects.Image;
  readonly prone: ProneAnimation;
  runElapsed = 0;
  aim = 0;
  running = false;
  recoilUntil = 0;
  crouchFrame = 0;

  constructor(scene: Phaser.Scene) {
    this.prone = new ProneAnimation(scene);
    this.lower = scene.add.image(0, 0, 'hero-lower', 'idle')
      .setOrigin(HIP_X / WIDTH, HIP_Y / HEIGHT).setScale(SCALE).setDepth(4);
    this.upper = scene.add.image(0, 0, 'hero-upper', 0)
      .setOrigin(0.5, 600 / 640).setScale(SCALE).setDepth(4.1);
  }

  reset() {
    this.runElapsed = 0; this.aim = 0; this.running = false; this.recoilUntil = 0; this.crouchFrame = 0;
    this.lower.setFrame('idle'); this.upper.setTexture('hero-upper', 0);
    this.prone.reset(); this.lower.setVisible(true); this.upper.setVisible(true);
  }

  update(delta: number, running: boolean, airborne: boolean, up: boolean, throwFrame: number | null = null, crouchFrame = 0, crawling = false) {
    this.prone.update(crouchFrame, throwFrame, crawling);
    this.lower.setVisible(!this.prone.active); this.upper.setVisible(!this.prone.active);
    this.crouchFrame = Math.min(4, crouchFrame);
    this.running = running && crouchFrame === 0;
    this.runElapsed = this.running ? (this.runElapsed + delta) % (RUN_FRAME_MS * RUN_FRAME_COUNT) : 0;
    // The last throw pose returns to horizontal ready; raise smoothly from it.
    this.aim = throwFrame === null && !this.prone.active ? advanceAim(this.aim, up, delta) : 0;
    this.lower.setFrame(this.crouchFrame > 0 ? 'crouch-' + this.crouchFrame : this.running ? 'run-' + Math.floor(this.runElapsed / RUN_FRAME_MS) : airborne ? 'jump' : 'idle');
    this.upper.setTexture(throwFrame === null ? 'hero-upper' : 'hero-throw', throwFrame ?? aimFrame(this.aim));
  }

  sync(playerX: number, playerY: number, facing: number, alpha: number, now: number) {
    this.prone.sync(playerX, playerY, facing, alpha, now, this.recoilUntil);
    // Pivot around the collider center, including when mirrored to face left.
    const x = playerX - 57.5 * SCALE;
    const bob = this.running ? Math.cos(this.runElapsed / (RUN_FRAME_MS * RUN_FRAME_COUNT) * Math.PI * 4) * 4 : 0;
    const y = playerY - 3 * SCALE + (bob + CROUCH_DROP[this.crouchFrame]) * SCALE;
    const direction = aimDirection(aimFrame(this.aim), facing);
    const recoil = Math.max(0, (this.recoilUntil - now) / 65) * 1.2;
    // Negative scale mirrors around the waist origin; flipX mirrors the image
    // rectangle and would move the lower body's off-center attachment point.
    this.lower.setPosition(x, y).setScale(SCALE * facing, SCALE).setAlpha(alpha);
    this.upper.setPosition(x - direction.x * recoil, y - direction.y * recoil)
      .setScale(SCALE * facing, SCALE).setAlpha(alpha);
  }

  grenadeHand(facing: number) {
    if (this.prone.active) return this.prone.grenadeHand(facing);
    const waist = THROW_WAISTS[4];
    return {
      x: this.upper.x + (THROW_HAND[0] - waist[0]) * UPPER_SCALE * SCALE * facing,
      y: this.upper.y + (THROW_HAND[1] - waist[1]) * UPPER_SCALE * SCALE,
    };
  }

  muzzle(facing: number) {
    if (this.prone.active) return this.prone.muzzle(facing);
    const frame = aimFrame(this.aim), pose = UPPER_POSES[frame];
    return {
      x: this.upper.x + (pose.muzzle[0] - pose.waist[0]) * UPPER_SCALE * SCALE * facing,
      y: this.upper.y + (pose.muzzle[1] - pose.waist[1]) * UPPER_SCALE * SCALE,
      direction: aimDirection(frame, facing),
    };
  }
}
