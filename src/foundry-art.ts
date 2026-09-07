import type Phaser from 'phaser';
import type { FoundryEnemyKind } from './stages';

// Native pixel geometry keeps the machines crisp at the game's logical scale.
export function createFoundryTextures(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  const rect = (color: number, x: number, y: number, w: number, h: number) => g.fillStyle(color).fillRect(x, y, w, h);
  rect(0x151e2b, 0, 0, 960, 540);
  for (let x = 0; x < 960; x += 160) {
    rect(0x202a36, x + 8, 65, 115, 370);
    rect(0x2c3541, x + 22, 90, 88, 330);
    rect(0x111c27, x + 37, 107, 58, 220);
    rect(0x74382d, x + 40, 235, 52, 120);
    rect(0xc25b35, x + 45, 274, 42, 76);
    rect(0xf7a451, x + 50, 308, 32, 40);
    for (let y = 115; y < 350; y += 27) rect(0x29303a, x + 34, y, 65, 9);
    rect(0x3b4148, x + 15, 62, 103, 12);
    rect(0x151c26, x + 123, 0, 20, 460);
    rect(0x40414a, x + 126, 0, 4, 450);
    rect(0x5c4640, x, 410, 160, 10);
    for (let y = 40; y < 460; y += 55) rect(0x697079, x + 133, y, 3, 3);
  }
  rect(0x39363c, 0, 35, 960, 14); rect(0x706059, 0, 35, 960, 3);
  rect(0x101b26, 0, 450, 960, 90);
  g.generateTexture('foundry-background', 960, 540).clear();
  rect(0x292d38, 0, 0, 128, 64); rect(0xb2a18c, 0, 0, 128, 5);
  rect(0x181e29, 0, 8, 128, 15);
  for (let x = 0; x < 128; x += 24) {
    g.fillStyle(0xd79443).fillTriangle(x, 8, x + 12, 8, x, 23).fillTriangle(x + 12, 8, x + 12, 23, x, 23);
    rect(0x424350, x + 3, 32, 16, 4); rect(0x151a24, x + 3, 44, 16, 4);
  }
  g.generateTexture('foundry-ground', 128, 64).clear();
  rect(0x171e2b, 0, 0, 128, 24); rect(0xb2aba0, 0, 0, 128, 4);
  rect(0x434651, 0, 4, 128, 6);
  for (let x = 0; x < 128; x += 20) rect(0xcf8c43, x, 12, 10, 8);
  g.generateTexture('foundry-platform', 128, 24).clear();

  // Stalker: low four-legged security automaton with a forward plasma cannon.
  rect(0x141d29, 12, 9, 92, 39); rect(0x55697c, 19, 11, 82, 30);
  rect(0x91a4ad, 24, 11, 65, 5); rect(0x2a394c, 17, 31, 79, 12);
  rect(0xce6f38, 4, 24, 35, 12); rect(0x212735, 0, 27, 18, 7);
  rect(0x152232, 30, 18, 38, 9); rect(0x7cf3e9, 31, 20, 30, 4);
  rect(0xd19a53, 81, 19, 14, 10);
  g.generateTexture('machine-stalker', 112, 64).clear();
  rect(0x202936, 1, 0, 12, 12); rect(0x9da7ac, 3, 1, 8, 5);
  rect(0x4e6173, 6, 8, 10, 17); rect(0xd59449, 7, 11, 6, 5);
  rect(0x151d28, 0, 24, 20, 7);
  g.generateTexture('machine-leg', 22, 32).clear();

  // Wasp: swept wings, twin thrusters, hanging pulse emitter.
  g.fillStyle(0x738595).fillTriangle(3, 9, 39, 21, 32, 39).fillTriangle(109, 9, 73, 21, 80, 39);
  rect(0x293a50, 33, 15, 47, 34); rect(0xaf9b77, 39, 17, 33, 6);
  rect(0x161e2d, 43, 26, 26, 12); rect(0xff8557, 46, 29, 20, 5);
  rect(0x33455b, 14, 27, 17, 23); rect(0x33455b, 82, 27, 17, 23);
  rect(0x7af5ed, 17, 46, 11, 6); rect(0x7af5ed, 85, 46, 11, 6);
  rect(0xc99a5a, 50, 43, 12, 15);
  g.generateTexture('machine-wasp', 112, 68).clear();

  // Overseer: broad suspended reactor with armored shoulders and twin cannons.
  for (const x of [18, 211]) {
    rect(0x111a27, x, 27, 91, 103); rect(0x506277, x + 5, 30, 81, 84);
    rect(0x9aa8b2, x + 10, 30, 71, 7); rect(0x34465c, x + 10, 45, 67, 52);
    rect(0xc38b4d, x + 15, 55, 17, 30); rect(0x202c3f, x + 40, 55, 20, 39);
    rect(0x131e2c, x + 9, 108, 69, 20); rect(0x77e9e7, x + 18, 122, 51, 7);
    rect(0x3b4d61, x + 21, 132, 25, 26); rect(0xd4a468, x + 24, 145, 19, 12);
  }
  g.fillStyle(0x202c3f).fillTriangle(83, 32, 237, 32, 160, 181);
  rect(0x62758a, 103, 19, 114, 85); rect(0xa3afb5, 113, 19, 94, 8);
  rect(0x243247, 114, 34, 92, 66); rect(0xb47646, 122, 39, 76, 8);
  g.fillStyle(0x0f1e2d).fillCircle(160, 79, 30);
  g.fillStyle(0x427d90).fillCircle(160, 79, 24);
  g.fillStyle(0x80f4e4).fillCircle(160, 79, 17);
  g.fillStyle(0xe9fff2).fillCircle(156, 75, 8);
  rect(0x8e9eab, 141, 115, 38, 28); rect(0x182334, 149, 135, 22, 22);
  rect(0xf0a45a, 153, 143, 14, 19);
  for (const x of [111, 204]) { rect(0x5c7187, x, 0, 5, 22); rect(0xff8655, x - 2, 0, 9, 5); }
  g.generateTexture('machine-overseer', 320, 190).clear();
  g.fillStyle(0x60ddd9).fillCircle(7, 7, 7); g.fillStyle(0xe0ffff).fillRect(4, 3, 6, 8);
  g.generateTexture('plasma', 14, 14).clear();
  g.destroy();
}

export class FoundryEnemyAnimation {
  readonly root: Phaser.GameObjects.Container;
  private hull: Phaser.GameObjects.Image;
  private legs: Phaser.GameObjects.Image[] = [];
  private jets: Phaser.GameObjects.Rectangle[] = [];
  private recoilAt = -Infinity;
  private hitUntil = 0;
  private stride = 0;
  constructor(scene: Phaser.Scene, readonly sprite: Phaser.Physics.Arcade.Sprite, readonly kind: FoundryEnemyKind) {
    this.root = scene.add.container(sprite.x, sprite.y).setDepth(3);
    if (kind === 'stalker') {
      for (const x of [-32, -13, 15, 36]) {
        const leg = scene.add.image(x, -2, 'machine-leg').setOrigin(0.5, 0);
        this.legs.push(leg); this.root.add(leg);
      }
    } else {
      for (const x of kind === 'wasp' ? [-34, 34] : [-99, 94]) {
        const jet = scene.add.rectangle(x, kind === 'wasp' ? 17 : 32, kind === 'wasp' ? 8 : 31, 20, 0x70f9ed, 0.65).setOrigin(0.5, 0);
        this.jets.push(jet); this.root.add(jet);
      }
    }
    this.hull = scene.add.image(0, 0, `machine-${kind}`); this.root.add(this.hull);
    sprite.setVisible(false).once('destroy', () => this.root.destroy()); this.sync(0);
  }
  update(delta: number) {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.down || body.touching.down) this.stride += Math.min(delta, 50) * Math.abs(body.velocity.x) / 2600;
  }
  fire(now: number) { this.recoilAt = now; }
  hit(now: number) { this.hitUntil = now + 80; }
  sync(now: number) {
    if (!this.sprite.active) return;
    this.root.setPosition(this.sprite.x, this.sprite.y).setScale(this.sprite.flipX ? -this.sprite.scaleX : this.sprite.scaleX, this.sprite.scaleY);
    const recoil = Math.max(0, 1 - (now - this.recoilAt) / 200);
    this.hull.setX(recoil * 5);
    if (now < this.hitUntil) this.hull.setTintFill(0xffe9bd); else this.hull.clearTint();
    this.legs.forEach((leg, i) => leg.setRotation(Math.sin(this.stride + i * Math.PI) * 0.38));
    this.jets.forEach((jet, i) => jet.setScale(1, 0.65 + Math.sin(now / 65 + i) * 0.25));
  }
  muzzle() {
    return this.root.getWorldTransformMatrix().transformPoint(this.kind === 'stalker' ? -53 : 0, this.kind === 'stalker' ? -3 : this.kind === 'wasp' ? 23 : 64);
  }
}
