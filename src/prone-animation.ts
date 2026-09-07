import type Phaser from 'phaser';

const SCALE = 0.17, ART_SCALE = 1.8;
const WIDTH = 800, HEIGHT = 506, ORIGIN_X = 400, ORIGIN_Y = 250;
// Measurements in the 1448 × 1086 atlas. Align the torso and ground contact.
const POSES = [
  { core: 136, ground: 300, muzzle: [321, 223] },
  { core: 502, ground: 300, muzzle: [685, 251] },
  { core: 866, ground: 300, muzzle: [1062, 270] },
  { core: 1235, ground: 300, muzzle: [1414, 272] },
  { core: 144, ground: 612, muzzle: [330, 585] },
  { core: 508, ground: 612, muzzle: [701, 585] },
  { core: 874, ground: 612, muzzle: [1060, 585] },
  { core: 1238, ground: 612, muzzle: [1415, 588] },
  { core: 143, ground: 940, muzzle: [336, 913] },
  { core: 509, ground: 940, muzzle: [685, 913] },
  { core: 874, ground: 940, muzzle: [1050, 913] },
  { core: 1237, ground: 940, muzzle: [1412, 914] },
];

export function createProneTexture(scene: Phaser.Scene, source: HTMLCanvasElement) {
  const texture = scene.textures.createCanvas('hero-prone', WIDTH * 4, HEIGHT * 3)!;
  texture.context.imageSmoothingEnabled = false;
  POSES.forEach((pose, i) => {
    const x = i % 4 * WIDTH, y = Math.floor(i / 4) * HEIGHT;
    const sx = i % 4 * 362, sy = Math.floor(i / 4) * 362;
    texture.context.save();
    texture.context.beginPath(); texture.context.rect(x, y, WIDTH, HEIGHT); texture.context.clip();
    texture.context.drawImage(source, sx, sy, 362, 362,
      x + ORIGIN_X + (sx - pose.core) * ART_SCALE,
      y + 485 + (sy - pose.ground) * ART_SCALE, 362 * ART_SCALE, 362 * ART_SCALE);
    texture.context.restore();
    texture.add(i, 0, x, y, WIDTH, HEIGHT);
  });
  texture.refresh();
}

export class ProneAnimation {
  readonly image: Phaser.GameObjects.Image;
  active = false;
  private posture = 0;
  private throwing: number | null = null;
  private crawling = false;
  private phase = 0;
  private hasCrawled = false;
  private previousX: number | null = null;

  constructor(scene: Phaser.Scene) {
    this.image = scene.add.image(0, 0, 'hero-prone', 0)
      .setOrigin(ORIGIN_X / WIDTH, ORIGIN_Y / HEIGHT).setScale(SCALE).setDepth(4.1).setVisible(false);
  }

  reset() {
    this.active = false; this.phase = 0; this.hasCrawled = false; this.previousX = null;
    this.image.setVisible(false);
  }

  update(posture: number, throwing: number | null, crawling: boolean) {
    this.posture = posture; this.throwing = throwing; this.crawling = crawling;
    this.active = posture > 4;
    if (!this.active) { this.phase = 0; this.hasCrawled = false; }
    this.image.setVisible(this.active);
  }

  sync(playerX: number, playerY: number, facing: number, alpha: number, now: number, recoilUntil: number) {
    const distance = this.previousX === null ? 0 : playerX - this.previousX;
    this.previousX = playerX;
    // Displacement, not a timer: walls stop the cycle and backwards motion
    // reverses the crawl without mirroring the character or advancing in place.
    if (this.posture === 8 && this.crawling && Math.abs(distance) > 0.001 && Math.abs(distance) < 50) {
      this.phase = (this.phase + distance * facing / 14 % 4 + 4) % 4;
      this.hasCrawled = true;
    }
    const frame = this.throwing !== null ? 8 + Math.floor(this.throwing / 2)
      : this.posture < 8 ? Math.max(0, this.posture - 5)
      : this.hasCrawled ? 4 + Math.floor(this.phase) : 3;
    const recoil = Math.max(0, (recoilUntil - now) / 65) * 1.2;
    this.image.setFrame(frame).setPosition(playerX - 57.5 * SCALE - facing * recoil, playerY - 3 * SCALE)
      .setScale(facing * SCALE, SCALE).setAlpha(alpha);
  }

  private point(x: number, y: number, frame: number, facing: number) {
    const pose = POSES[frame];
    return {
      x: this.image.x + (x - pose.core) * ART_SCALE * SCALE * facing,
      y: this.image.y + (485 - ORIGIN_Y + (y - pose.ground) * ART_SCALE) * SCALE,
    };
  }

  muzzle(facing: number) {
    const frame = Number(this.image.frame.name), pose = POSES[frame];
    return { ...this.point(pose.muzzle[0], pose.muzzle[1], frame, facing), direction: { x: facing, y: 0 } };
  }

  grenadeHand(facing: number) { return this.point(1025, 854, 10, facing); }
}
