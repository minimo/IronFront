import type Phaser from 'phaser';
import type { CitadelEnemyKind } from './stages';

export function createCitadelTextures(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  const rect = (color: number, x: number, y: number, w: number, h: number) => g.fillStyle(color).fillRect(x, y, w, h);
  for (let y = 0; y < 540; y += 4) {
    const t = y / 540;
    const color = ((15 + t * 22) << 16) | ((27 + t * 36) << 8) | (48 + t * 42);
    rect(color, 0, y, 960, 4);
  }
  g.fillStyle(0xd0e0e5).fillCircle(728, 83, 29);
  g.fillStyle(0x15243c).fillCircle(739, 76, 27);
  for (let i = 0; i < 70; i++) rect(0xadc8da, (i * 173 + 19) % 960, (i * 37 + 11) % 190, i % 7 === 0 ? 2 : 1, 1);
  for (let x = -240; x < 1200; x += 240) {
    g.fillStyle(0x354b66).fillTriangle(x, 355, x + 151, 118, x + 315, 355);
    g.fillStyle(0x7893a8).fillTriangle(x + 96, 206, x + 151, 118, x + 213, 208);
    g.fillStyle(0xb2c7d0).fillTriangle(x + 135, 166, x + 151, 118, x + 171, 151);
    g.fillStyle(0x243b52).fillTriangle(x + 75, 382, x + 244, 188, x + 360, 382);
  }
  for (let x = 0; x < 960; x += 320) {
    rect(0x1d3042, x + 11, 308, 270, 170); rect(0x6d8391, x + 11, 306, 270, 7);
    rect(0x273f52, x + 31, 330, 230, 148);
    for (let y = 348; y < 460; y += 30) for (let dx = 44; dx < 250; dx += 28) {
      rect((dx + y) % 3 === 0 ? 0xb08e65 : 0x466475, x + dx, y, 10, 8);
    }
    rect(0x182c40, x + 127, 215, 26, 93); rect(0x8295a3, x + 137, 137, 5, 171);
    g.lineStyle(3, 0x607f92).lineBetween(x + 139, 185, x + 91, 247).lineBetween(x + 139, 185, x + 185, 247);
    rect(0xc3dbe4, x + 102, 201, 75, 4); rect(0xe79f88, x + 136, 137, 7, 5);
  }
  rect(0x23384b, 0, 464, 960, 76);
  g.generateTexture('citadel-background', 960, 540).clear();
  for (let i = 0; i < 85; i++) rect(0xdceaf1, (i * 173) % 960, (i * 97) % 540, i % 4 === 0 ? 3 : 1, 2);
  g.generateTexture('citadel-snow', 960, 540).clear();
  rect(0x283947, 0, 0, 128, 64); rect(0xe1edf0, 0, 0, 128, 6); rect(0x8daab8, 0, 6, 128, 8);
  for (let x = 0; x < 128; x += 16) {
    rect(0xbed3dc, x + 1, 8, 5, 8 + x % 7);
    rect(0x172c3b, x + 2, 31, 11, 7); rect(0x435565, x + 3, 30, 10, 2);
  }
  rect(0x152736, 0, 53, 128, 3);
  g.generateTexture('citadel-ground', 128, 64).clear();
  rect(0x344a5c, 0, 0, 128, 24); rect(0xe0edf0, 0, 0, 128, 5); rect(0x839dad, 0, 5, 128, 4);
  for (let x = 3; x < 128; x += 20) { rect(0x182c3c, x, 13, 14, 8); rect(0xd2a56e, x + 2, 13, 5, 6); }
  g.generateTexture('citadel-platform', 128, 24).clear();

  // Mortar: snow armor, elevated barrel and separate rotating road wheels.
  rect(0x152635, 11, 42, 90, 36); rect(0x506879, 15, 36, 86, 32);
  rect(0xb2c5cd, 18, 37, 79, 7); rect(0x819ba9, 28, 22, 58, 22);
  rect(0xd5e0e3, 30, 22, 53, 6); rect(0x354e64, 30, 44, 55, 18);
  g.lineStyle(14, 0x172c3b).lineBetween(44, 34, 15, 12);
  g.lineStyle(8, 0x8fa8b5).lineBetween(44, 31, 15, 9);
  rect(0xeec083, 8, 4, 15, 8); rect(0x163043, 37, 28, 29, 9); rect(0xefae6f, 39, 30, 23, 4);
  for (const x of [22, 85]) rect(0xd4a163, x, 49, 9, 12);
  for (const x of [27, 51, 75, 94]) { rect(0x3d5364, x, 64, 3, 10); rect(0xb1c4cc, x, 48, 3, 3); }
  g.generateTexture('citadel-mortar', 112, 88).clear();
  g.fillStyle(0x122738).fillCircle(13, 13, 13); g.fillStyle(0x658294).fillCircle(13, 13, 9);
  rect(0xbdcfd4, 11, 5, 4, 16); rect(0xbed2d9, 5, 11, 16, 4);
  g.fillStyle(0x2e475d).fillCircle(13, 13, 4);
  g.generateTexture('citadel-wheel', 26, 26).clear();

  // Skimmer: a long needle-shaped interceptor with animated engine fins.
  g.fillStyle(0x243f54).fillTriangle(0, 31, 120, 5, 101, 61);
  g.fillStyle(0x91afbc).fillTriangle(0, 29, 101, 17, 76, 44);
  g.fillStyle(0xd9e7e8).fillTriangle(3, 29, 89, 18, 64, 28);
  rect(0x172c42, 35, 28, 55, 13); rect(0xc099dc, 40, 30, 32, 5);
  rect(0x496b85, 79, 24, 24, 23); rect(0xdeb484, 85, 28, 20, 5);
  rect(0x101f35, 9, 34, 30, 7); rect(0xf7d0a0, 9, 34, 5, 7);
  g.generateTexture('citadel-skimmer', 124, 68).clear();

  // Bastion: a broad six-wheeled fortress with a high command tower.
  rect(0x142737, 21, 147, 282, 57); rect(0x405d70, 26, 133, 276, 55);
  rect(0x99b2bd, 30, 133, 268, 9); rect(0x203f52, 40, 151, 250, 33);
  for (let x = 47; x < 286; x += 32) {
    rect(0x6c8798, x, 151, 23, 22); rect(0xc3d4d8, x + 2, 152, 18, 3); rect(0xd2a365, x + 5, 160, 5, 9);
  }
  g.fillStyle(0x5f7b8d).fillTriangle(43, 127, 93, 68, 135, 127);
  rect(0x263f54, 103, 55, 154, 83); rect(0xa6bdc8, 111, 49, 134, 16);
  rect(0x708d9e, 111, 65, 134, 54); rect(0xd4e1e3, 117, 49, 120, 5);
  rect(0x263a53, 119, 75, 109, 35); rect(0x101f32, 130, 81, 62, 16);
  rect(0xc6a5ee, 135, 86, 50, 6); rect(0xf7deb0, 146, 86, 11, 6);
  rect(0x314d65, 11, 107, 120, 24); rect(0xa2b8c5, 14, 107, 116, 6);
  rect(0x172737, 4, 104, 22, 32); rect(0xf4bf82, 4, 110, 10, 20);
  rect(0x385a70, 197, 16, 95, 40); rect(0xc3d5db, 199, 14, 91, 8);
  for (let x = 204; x < 289; x += 19) { rect(0x142a3e, x, 28, 13, 17); rect(0xeea27b, x + 3, 31, 6, 9); }
  rect(0x7292a4, 153, 6, 5, 42); rect(0xe9a584, 150, 4, 11, 5);
  for (const x of [116, 235]) for (const y of [65, 111]) rect(0xe4e8df, x, y, 4, 4);
  g.generateTexture('citadel-bastion', 320, 220).clear();
  g.fillStyle(0x685a94).fillCircle(9, 9, 9); g.fillStyle(0xd9bef7).fillCircle(9, 9, 6);
  g.fillStyle(0xffead0).fillCircle(7, 7, 3);
  g.generateTexture('citadel-shell', 18, 18).clear();
  g.destroy();
}

export class CitadelEnemyAnimation {
  readonly root: Phaser.GameObjects.Container;
  private hull: Phaser.GameObjects.Image;
  private wheels: Phaser.GameObjects.Image[] = [];
  private thruster?: Phaser.GameObjects.Rectangle;
  private recoilAt = -Infinity;
  private hitUntil = 0;
  private rotation = 0;
  constructor(scene: Phaser.Scene, readonly sprite: Phaser.Physics.Arcade.Sprite, readonly kind: CitadelEnemyKind) {
    this.root = scene.add.container(sprite.x, sprite.y).setDepth(3);
    if (kind === 'skimmer') {
      this.thruster = scene.add.rectangle(47, 2, 25, 9, 0xbda1f4, 0.8).setOrigin(0, 0.5);
      this.root.add(this.thruster);
    }
    this.hull = scene.add.image(0, 0, `citadel-${kind}`); this.root.add(this.hull);
    if (kind !== 'skimmer') {
      for (const x of kind === 'bastion' ? [-118, -70, -22, 26, 74, 122] : [-31, -4, 24]) {
        const wheel = scene.add.image(x, kind === 'bastion' ? 88 : 27, 'citadel-wheel').setScale(kind === 'bastion' ? 1.35 : 1);
        this.wheels.push(wheel); this.root.add(wheel);
      }
    }
    sprite.setVisible(false).once('destroy', () => this.root.destroy()); this.sync(0);
  }
  update(delta: number) {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.down || body.touching.down || !body.allowGravity) this.rotation += Math.min(delta, 50) * body.velocity.x / 19000;
  }
  hit(now: number) { this.hitUntil = now + 80; }
  fire(now: number) { this.recoilAt = now; }
  sync(now: number) {
    if (!this.sprite.active) return;
    this.root.setPosition(this.sprite.x, this.sprite.y).setScale(this.sprite.scaleX * (this.sprite.flipX ? -1 : 1), this.sprite.scaleY);
    this.hull.x = Math.max(0, 1 - (now - this.recoilAt) / 220) * 5;
    if (now < this.hitUntil) this.hull.setTintFill(0xffe1b0); else this.hull.clearTint();
    this.wheels.forEach(wheel => wheel.setRotation(this.rotation * (this.sprite.flipX ? -1 : 1)));
    this.thruster?.setScale(0.8 + Math.sin(now / 57) * 0.25, 1);
  }
  muzzle() {
    const point = this.kind === 'bastion' ? [-145, 9] : this.kind === 'mortar' ? [-39, -34] : [-48, 2];
    return this.root.getWorldTransformMatrix().transformPoint(point[0], point[1]);
  }
}
