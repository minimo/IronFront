import type Phaser from 'phaser';
import { EnemyGait } from './enemy-gait';
import { createSoldierLegs } from './enemy-walk-textures';

export type EnemyKind = 'soldier' | 'heavy' | 'drone' | 'boss';
type Point = readonly [number, number];
type Part = { name: string; bounds: readonly [number, number, number, number]; pivot: Point; mask?: readonly Point[]; circle?: boolean };

// Coordinates are local to each existing atlas frame. Soldiers use a separate
// twelve-frame lower-body sheet, anchored underneath their original upper body.
const PARTS: Record<EnemyKind, readonly Part[]> = {
  soldier: [
    { name: 'lower', bounds: [0, 0, 476, 506], pivot: [290, 262] },
    { name: 'upper', bounds: [0, 0, 476, 272], pivot: [290, 262] },
  ],
  heavy: [
    { name: 'lower', bounds: [0, 0, 440, 512], pivot: [239, 264] },
    { name: 'upper', bounds: [0, 0, 390, 275], pivot: [239, 264] },
  ],
  boss: [
    { name: 'chassis', bounds: [80, 235, 600, 255], pivot: [340, 415] },
    ...([[282, 405, 31], [406, 414, 34], [505, 414, 34], [601, 407, 34]] as const).map(([x, y, r], i): Part =>
      ({ name: 'wheel-' + i, bounds: [x - r, y - r, r * 2, r * 2], pivot: [x, y], circle: true })),
    { name: 'upper', bounds: [0, 0, 625, 249], pivot: [420, 236] },
  ],
  drone: [
    { name: 'hull', bounds: [50, 73, 450, 315], pivot: [250, 235], mask: [[50, 73], [270, 73], [270, 132], [500, 132], [500, 388], [50, 388]] },
    { name: 'rotor-left', bounds: [0, 29, 300, 47], pivot: [149, 52] },
    { name: 'rotor-right', bounds: [295, 81, 205, 49], pivot: [375, 106] },
  ],
};

export function createEnemyTextures(scene: Phaser.Scene) {
  const atlas = scene.textures.get('atlas');
  const source = atlas.getSourceImage() as HTMLImageElement;
  for (const kind of Object.keys(PARTS) as EnemyKind[]) {
    const frame = atlas.get(kind);
    for (const part of PARTS[kind]) {
      if (part.name === 'lower' && (kind === 'soldier' || kind === 'heavy')) {
        createSoldierLegs(scene, kind); continue;
      }
      const [x, y, w, h] = part.bounds;
      const texture = scene.textures.createCanvas(`enemy-${kind}-${part.name}`, w, h)!;
      const ctx = texture.context;
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      if (part.mask || part.circle) {
        ctx.beginPath();
        if (part.circle) ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        else part.mask!.forEach(([px, py], i) => i ? ctx.lineTo(px - x, py - y) : ctx.moveTo(px - x, py - y));
        ctx.closePath(); ctx.clip();
      }
      ctx.drawImage(source, frame.cutX + x, frame.cutY + y, w, h, 0, 0, w, h);
      ctx.restore(); texture.refresh();
    }
  }
}

export class EnemyAnimation {
  readonly root: Phaser.GameObjects.Container;
  readonly parts = new Map<string, Phaser.GameObjects.Image>();
  private stride = 0;
  private gait = new EnemyGait();
  private lastBodyX: number;
  private walking = false;
  private grounded = false;
  private recoilAt = -Infinity;
  private hitUntil = 0;

  constructor(scene: Phaser.Scene, readonly sprite: Phaser.Physics.Arcade.Sprite, readonly kind: EnemyKind) {
    this.lastBodyX = (sprite.body as Phaser.Physics.Arcade.Body).position.x;
    this.root = scene.add.container(sprite.x, sprite.y).setDepth(sprite.depth);
    for (const part of PARTS[kind]) {
      const [x, y, w, h] = part.bounds;
      const image = scene.add.image(0, 0, `enemy-${kind}-${part.name}`)
        .setOrigin((part.pivot[0] - x) / w, (part.pivot[1] - y) / h);
      if (part.name === 'lower') image.setFrame('idle');
      this.parts.set(part.name, image); this.root.add(image);
    }
    sprite.setVisible(false);
    // Also covers restarts and scene shutdown; no detached visuals survive.
    sprite.once('destroy', () => this.root.destroy());
    this.sync(0);
  }

  update(delta: number) {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    // The tank enters at ground height before it reaches the physical floor.
    this.grounded = (body.blocked.down || body.touching.down || (this.kind === 'boss' && !body.allowGravity)) && body.velocity.y >= 0;
    const velocity = body.velocity.x;
    this.walking = this.grounded && Math.abs(velocity) > 1
      && !(velocity < 0 ? body.blocked.left : body.blocked.right);
    const speed = this.kind === 'boss' ? velocity : Math.abs(velocity);
    if (this.walking) this.stride = (this.stride + Math.min(delta, 50) * speed / 5200) % (Math.PI * 2);
    else if (this.kind !== 'boss') this.stride = 0;
    const displacement = body.position.x - this.lastBodyX;
    this.lastBodyX = body.position.x;
    // Read the displacement once, including when render frames outnumber physics
    // steps. A commanded velocity alone makes feet move while the body is blocked.
    const moved = Math.abs(displacement) < 20 ? displacement / Math.abs(this.sprite.scaleX) : 0;
    this.gait.update(Math.min(delta, 50), moved, this.walking, this.grounded);
    this.parts.get('lower')?.setFrame(this.grounded ? 'walk-' + this.gait.frame : 'jump');
  }

  fire(now: number) { this.recoilAt = now; }
  hit(now: number) { this.hitUntil = now + 70; }

  sync(now: number) {
    if (!this.sprite.active) return;
    const { sprite, kind } = this;
    const phase = now / 1000 + sprite.x * 0.017;
    const recoil = Math.max(0, 1 - (now - this.recoilAt) / (kind === 'boss' ? 240 : 150));
    const infantry = kind === 'soldier' || kind === 'heavy';
    const step = this.walking ? Math.sin(this.stride) : 0;
    const breath = Math.sin(phase * 3) * 2.5;
    const mirror = sprite.flipX ? -1 : 1;
    let rootX = sprite.x;
    if (infantry) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      const hipOffset = PARTS[kind][0].pivot[0] - sprite.width / 2;
      const colliderOffset = body.offset.x + body.sourceWidth / 2 - sprite.width / 2;
      rootX += (colliderOffset - hipOffset * mirror) * sprite.scaleX;
    }
    this.root.setPosition(rootX, sprite.y).setScale(sprite.scaleX * mirror, sprite.scaleY);
    this.root.setRotation(kind === 'drone' ? Math.sin(phase * 4) * 0.035 * (sprite.flipX ? -1 : 1) : 0);
    for (const part of PARTS[kind]) {
      const image = this.parts.get(part.name)!;
      image.setPosition(part.pivot[0] - sprite.width / 2, part.pivot[1] - sprite.height / 2)
        .setScale(1).setRotation(0);
      if (now < this.hitUntil) image.setTintFill(0xffe5b0); else image.clearTint();
      if (part.name === 'upper') {
        image.x += recoil * (kind === 'boss' ? 19 : 12);
        image.y += infantry ? (this.walking ? 0 : breath * 0.4) : breath - (this.walking ? Math.abs(step) * 5 : 0);
        if (kind !== 'boss') image.rotation = -recoil * 0.025;
      } else if (part.name.startsWith('wheel-')) {
        image.rotation = this.stride * (sprite.flipX ? -1 : 1);
      } else if (part.name.startsWith('rotor-')) {
        const angle = now / 27 + (part.name === 'rotor-right' ? 1.4 : 0);
        image.setScale(0.22 + Math.abs(Math.cos(angle)) * 0.78, 0.65 + Math.abs(Math.sin(angle)) * 0.35);
      } else if (part.name === 'hull') image.y += recoil * 8;
    }
  }

  muzzle() {
    const point = this.kind === 'boss' ? [12, 177] : this.kind === 'drone' ? [192, 326]
      : this.kind === 'heavy' ? [17, 191] : [24, 155];
    const partName = this.kind === 'drone' ? 'hull' : 'upper';
    const spec = PARTS[this.kind].find(part => part.name === partName)!;
    const image = this.parts.get(partName)!;
    return image.getWorldTransformMatrix().transformPoint(point[0] - spec.pivot[0], point[1] - spec.pivot[1]);
  }
}
