import type Phaser from 'phaser';

export function createCoreTextures(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  const rect = (color: number, x: number, y: number, w: number, h: number) => g.fillStyle(color).fillRect(x, y, w, h);
  rect(0x151220, 0, 0, 960, 540);
  for (let x = 0; x < 960; x += 240) {
    rect(0x292333, x + 7, 14, 220, 490); rect(0x3e3345, x + 17, 24, 200, 450);
    rect(0x1c1b2d, x + 31, 40, 172, 420);
    g.lineStyle(8, 0x403348).lineBetween(x + 39, 55, x + 192, 420).lineBetween(x + 192, 55, x + 39, 420);
    rect(0x261f32, x + 60, 104, 117, 305); rect(0x723941, x + 76, 122, 85, 270);
    rect(0xcf6450, x + 100, 132, 37, 250); rect(0xf5ac72, x + 112, 139, 13, 235);
    for (let y = 155; y < 399; y += 45) { rect(0x31293c, x + 63, y, 111, 13); rect(0x665566, x + 67, y, 103, 3); }
    rect(0x645062, x + 9, 19, 8, 475); rect(0xe78962, x + 11, 64, 4, 23);
    rect(0x141827, x + 203, 24, 17, 454);
    for (let y = 53; y < 480; y += 54) rect(0xb89d8c, x + 206, y, 4, 4);
  }
  rect(0x302c39, 0, 33, 960, 15); rect(0xb07c65, 0, 33, 960, 3);
  rect(0x161c29, 0, 451, 960, 89); rect(0x51434b, 0, 454, 960, 9);
  g.generateTexture('core-background', 960, 540).clear();
  rect(0x282833, 0, 0, 128, 64); rect(0xc6b5a1, 0, 0, 128, 5); rect(0x6d4948, 0, 5, 128, 10);
  for (let x = 0; x < 128; x += 24) { rect(0xf0a766, x + 2, 8, 12, 6); rect(0x111e2a, x + 3, 29, 18, 10); rect(0x525568, x + 4, 29, 15, 2); }
  g.generateTexture('core-ground', 128, 64).clear();
  rect(0x38303e, 0, 0, 128, 24); rect(0xcbb49b, 0, 0, 128, 4); rect(0x6f4b4d, 0, 6, 128, 5);
  for (let x = 0; x < 128; x += 20) rect(0xeab174, x + 3, 14, 9, 6);
  g.generateTexture('core-platform', 128, 24).clear();

  // A suspended command reactor: layered armor, four pylons and rotating halo.
  for (const x of [10, 220]) {
    rect(0x171c2c, x, 40, 70, 190); rect(0x6d4f5d, x + 7, 49, 56, 166);
    rect(0xcaa686, x + 8, 49, 53, 8); rect(0x332c40, x + 15, 70, 42, 105);
    rect(0xde8266, x + 28, 83, 14, 80); rect(0xffc782, x + 33, 93, 4, 56);
    rect(0x8f7a7d, x + 16, 188, 40, 12); rect(0x283041, x + 22, 209, 27, 24);
    rect(0xf6b579, x + 25, 228, 21, 7);
  }
  g.fillStyle(0x7c6574).fillTriangle(64, 72, 150, 11, 234, 72).fillTriangle(66, 199, 150, 263, 234, 199);
  rect(0x333247, 67, 69, 168, 135); rect(0xa28b89, 74, 68, 152, 8);
  g.fillStyle(0x171e32).fillCircle(150, 136, 69);
  g.lineStyle(9, 0xc39679).strokeCircle(150, 136, 60);
  g.fillStyle(0x713c55).fillCircle(150, 136, 49);
  g.fillStyle(0xe47461).fillCircle(150, 136, 36);
  g.fillStyle(0xffd393).fillCircle(150, 136, 23);
  g.fillStyle(0xfff1c7).fillCircle(144, 128, 10);
  for (const x of [79, 212]) for (const y of [79, 189]) rect(0xe6c2a1, x, y, 8, 8);
  rect(0xb4a2a0, 135, 15, 30, 29); rect(0xf2b175, 143, 7, 14, 18);
  g.generateTexture('core-nemesis', 300, 280).clear();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const x = 90 + Math.cos(angle) * 80; const y = 90 + Math.sin(angle) * 80;
    g.fillStyle(0xf4cf93).fillCircle(x, y, 5);
    g.lineStyle(3, 0x987183).lineBetween(90 + Math.cos(angle) * 61, 90 + Math.sin(angle) * 61, x, y);
  }
  g.generateTexture('core-halo', 180, 180).clear();
  g.destroy();
}

export class CoreEnemyAnimation {
  readonly root: Phaser.GameObjects.Container;
  private hull: Phaser.GameObjects.Image;
  private halo: Phaser.GameObjects.Image;
  private jets: Phaser.GameObjects.Rectangle[];
  private hitUntil = 0;
  private recoilAt = -Infinity;
  constructor(scene: Phaser.Scene, readonly sprite: Phaser.Physics.Arcade.Sprite) {
    this.root = scene.add.container(sprite.x, sprite.y).setDepth(3);
    this.jets = [-105, 105].map(x => scene.add.rectangle(x, 87, 15, 40, 0xf5b777, 0.7).setOrigin(0.5, 0));
    this.root.add(this.jets);
    this.hull = scene.add.image(0, 0, 'core-nemesis'); this.root.add(this.hull);
    this.halo = scene.add.image(0, -4, 'core-halo'); this.root.add(this.halo);
    sprite.setVisible(false).once('destroy', () => this.root.destroy()); this.sync(0);
  }
  update(_delta: number) { /* Animation uses the pausable simulation clock in sync. */ }
  hit(now: number) { this.hitUntil = now + 80; }
  fire(now: number) { this.recoilAt = now; }
  sync(now: number) {
    if (!this.sprite.active) return;
    this.root.setPosition(this.sprite.x, this.sprite.y).setScale(this.sprite.scaleX * (this.sprite.flipX ? -1 : 1), this.sprite.scaleY);
    this.hull.x = Math.max(0, 1 - (now - this.recoilAt) / 250) * 4;
    if (now < this.hitUntil) this.hull.setTintFill(0xffefd4); else this.hull.clearTint();
    this.halo.setRotation(now / 1450);
    this.jets.forEach((jet, i) => jet.setScale(1, 0.7 + Math.sin(now / 80 + i) * 0.25));
  }
  muzzle() { return this.root.getWorldTransformMatrix().transformPoint(-125, 22); }
}
