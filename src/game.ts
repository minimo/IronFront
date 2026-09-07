import Phaser from 'phaser';
import { ArcadeAudio } from './audio';
import { ControllerInput, readGamepads, type ControllerFrame } from './gamepad';
import { createCharacterTextures, CharacterAnimation } from './character-animation';
import { createEnemyTextures, EnemyAnimation } from './enemy-animation';
import type { EnemyKind } from './enemy-animation';
import { GrenadeThrow } from './grenade-throw';
import { Crouch, crouchBody, CRAWL_SPEED } from './crouch';
import { DownDoubleTap } from './down-double-tap';
import { LEVEL_WIDTH, GROUND_Y, BOSS_TRIGGER, MAX_HEALTH, tuning, progressAt, blastDamage, scoreFor, canJump } from './rules';
import type { Difficulty } from './rules';

export type GameStatus = 'loading' | 'menu' | 'playing' | 'paused' | 'won' | 'lost';
interface Hud { health: number; score: number; grenades: number; ammo: number; progress: number; bossHealth: number | null }
interface Callbacks {
  onReady: () => void;
  onController: (frame: ControllerFrame) => void;
  onHud: (data: Hud) => void;
  onStatus: (status: GameStatus, score: number, kills: number, seconds: number) => void;
  onMessage: (text: string) => void;
  onError: () => void;
}
type Sprite = Phaser.Physics.Arcade.Sprite;
function overlaps(a: Phaser.Physics.Arcade.Body, b: Phaser.Physics.Arcade.Body) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}
type Enemy = { sprite: Sprite; visuals: EnemyAnimation; kind: EnemyKind; hp: number; maxHp: number; fireAt: number; originX: number; originY: number; phase: number; active: boolean };
type Projectile = { sprite: Sprite; damage: number; expires: number; grenade?: boolean; owner: 'player' | 'enemy' };
type Pickup = { sprite: Sprite; kind: 'heavy' | 'health' | 'grenade' };

export function bootGame(callbacks: Callbacks) {
  const audio = new ArcadeAudio();
  const controller = new ControllerInput();
  let scene: Battle;
  const touchState: Record<string, boolean> = {};
  let status: GameStatus = 'loading';

  class Battle extends Phaser.Scene {
    player!: Sprite;
    playerVisuals!: CharacterAnimation;
    keys!: Record<string, Phaser.Input.Keyboard.Key>;
    floor!: Phaser.Physics.Arcade.StaticGroup;
    enemyBodies!: Phaser.Physics.Arcade.Group;
    grenadeBodies!: Phaser.Physics.Arcade.Group;
    enemies: Enemy[] = [];
    shots: Projectile[] = [];
    pickups: Pickup[] = [];
    health = MAX_HEALTH;
    score = 0;
    ammo = 0;
    grenades = 6;
    kills = 0;
    now = 0;
    shotAt = 0;
    grenadeThrow = new GrenadeThrow();
    crouch = new Crouch();
    downDoubleTap = new DownDoubleTap();
    immuneUntil = 0;
    lastGrounded = -999;
    facing = 1;
    difficulty: Difficulty = 'normal';
    boss?: Enemy;
    jumpHeld = false;
    grenadeHeld = false;
    messageUntil = 0;
    background!: Phaser.GameObjects.TileSprite;
    hudAt = 0;
    bossTriggered = false;
    checkpoint = 0;
    fx!: Phaser.GameObjects.Particles.ParticleEmitter;
    failed = false;

    constructor() { super('battle'); }

    preload() {
      this.load.image('harbor', 'assets/harbor.png');
      this.load.image('atlas', 'assets/sprites.png');
      this.load.image('hero-run-source', 'assets/hero-run-12.png');
      this.load.image('hero-upper-source', 'assets/hero-upper-aim.png');
      this.load.image('hero-throw-source', 'assets/hero-upper-throw-8.png');
      this.load.image('hero-legs-source', 'assets/hero-legs-idle-jump.png');
      this.load.image('hero-crouch-source', 'assets/hero-legs-crouch-4.png');
      this.load.image('hero-prone-source', 'assets/hero-prone-12.png');
      this.load.image('enemy-soldier-walk-source', 'assets/enemy-soldier-walk-source.png');
      this.load.image('enemy-heavy-walk-source', 'assets/enemy-heavy-walk-source.png');
      this.load.on('loaderror', () => { this.failed = true; callbacks.onError(); });
    }

    create() {
      scene = this;
      if (this.failed) return;
      const atlas = this.textures.get('atlas');
      atlas.add('hero', 0, 0, 0, 495, 506);
      atlas.add('soldier', 0, 1060, 0, 476, 506);
      atlas.add('heavy', 0, 0, 512, 440, 512);
      atlas.add('boss', 0, 396, 512, 680, 490);
      atlas.add('drone', 0, 1035, 542, 500, 388);
      createCharacterTextures(this);
      createEnemyTextures(this);
      this.makeTextures();
      this.physics.world.setBounds(0, 0, LEVEL_WIDTH, 620);
      this.background = this.add.tileSprite(480, 270, 960, 540, 'harbor-loop').setScrollFactor(0).setDepth(-10);
      this.background.setTileScale(0.64).setTint(0xc9c4aa);
      this.add.rectangle(480, 270, 960, 540, 0x163c42, 0.13).setScrollFactor(0).setDepth(-9);
      this.floor = this.physics.add.staticGroup();
      this.enemyBodies = this.physics.add.group();
      this.grenadeBodies = this.physics.add.group();
      this.physics.add.collider(this.enemyBodies, this.floor);
      this.physics.add.collider(this.grenadeBodies, this.floor);
      for (let x = 0; x < LEVEL_WIDTH; x += 128) {
        this.floor.create(x + 64, GROUND_Y + 32, 'ground');
      }
      const platforms = [[760, 386, 190], [1120, 330, 160], [1660, 393, 240], [2190, 366, 190], [2540, 298, 170], [3020, 391, 250], [3600, 370, 180], [3970, 312, 210], [4580, 390, 230], [5150, 365, 170]];
      platforms.forEach(([x, y, width]) => {
        const p = this.floor.create(x, y, 'platform') as Phaser.Physics.Arcade.Image;
        p.setDisplaySize(width, 24).refreshBody();
        this.add.tileSprite(x, y + 12 + (GROUND_Y - y - 12) / 2, width - 18, GROUND_Y - y - 12, 'container').setAlpha(0.9).setDepth(-1);
      });
      for (let x = 320; x < LEVEL_WIDTH; x += 570) {
        this.add.image(x, GROUND_Y - 25, 'crate').setDepth(-1);
        this.add.text(x - 24, GROUND_Y + 32, String(Math.floor(x / 570) + 1).padStart(2, '0'), { fontFamily: 'monospace', fontSize: '12px', color: '#778779' }).setAlpha(0.7);
      }
      this.add.text(5450, 240, 'RESTRICTED AREA', { fontFamily: 'monospace', fontSize: '18px', color: '#e2b26e', backgroundColor: '#1e3035', padding: { x: 16, y: 10 } });
      // One fixed physics body; independent upper/lower sprites provide the visuals.
      this.player = this.physics.add.sprite(170, 420, 'atlas', 'hero').setScale(0.17).setVisible(false);
      this.player.body!.setSize(190, 420).setOffset(95, 65);
      this.playerVisuals = new CharacterAnimation(this);
      this.syncPlayerVisuals();
      // Arcade Physics applies positions in postupdate; follow after that update.
      this.events.on('postupdate', this.syncPlayerVisuals, this);
      this.events.on('postupdate', this.syncEnemyVisuals, this);
      this.player.setCollideWorldBounds(true);
      this.physics.add.collider(this.player, this.floor);
      this.cameras.main.setBounds(0, 0, LEVEL_WIDTH, 540);
      this.cameras.main.startFollow(this.player, true, 0.075, 0.075, -180, 0);
      this.cameras.main.setDeadzone(60, 540);
      this.keys = this.input.keyboard!.addKeys('A,D,W,S,LEFT,RIGHT,UP,DOWN,C,J,Z,K,X') as Record<string, Phaser.Input.Keyboard.Key>;
      const trackDown = (event: KeyboardEvent, pressed: boolean) => {
        if (event.code === 'ArrowDown') this.trackDownInput('keyboard-down', pressed);
        if (event.code === 'KeyS') this.trackDownInput('keyboard-s', pressed);
      };
      // Capture edges immediately so a subframe tap is not delayed across pause.
      const downPressed = (event: KeyboardEvent) => trackDown(event, true);
      const downReleased = (event: KeyboardEvent) => trackDown(event, false);
      window.addEventListener('keydown', downPressed);
      window.addEventListener('keyup', downReleased);
      this.events.once('shutdown', () => {
        window.removeEventListener('keydown', downPressed);
        window.removeEventListener('keyup', downReleased);
      });
      this.input.keyboard!.addCapture(['C', 'UP', 'DOWN', 'LEFT', 'RIGHT']);
      this.fx = this.add.particles(0, 0, 'spark', { emitting: false, lifespan: { min: 180, max: 520 }, speed: { min: 55, max: 280 }, scale: { start: 1.2, end: 0 }, gravityY: 360, blendMode: 'ADD' }).setDepth(8);
      this.spawnEnemy(670, 429, 'soldier');
      this.spawnEnemy(910, 250, 'drone');
      this.spawnPickup(490, GROUND_Y - 28, 'heavy');
      this.physics.pause();
      status = 'menu';
      callbacks.onReady();
    }

    makeTextures() {
      // Pair the original with its reflection so both the middle join and the
      // repeating boundary meet at the same source edge, at every height.
      const harbor = this.textures.get('harbor').getSourceImage() as HTMLImageElement;
      const harborLoop = this.textures.createCanvas('harbor-loop', harbor.width * 2, harbor.height)!;
      const context = harborLoop.context;
      context.imageSmoothingEnabled = false;
      context.drawImage(harbor, 0, 0);
      context.save();
      context.translate(harbor.width * 2, 0);
      context.scale(-1, 1);
      context.drawImage(harbor, 0, 0);
      context.restore();
      harborLoop.refresh();

      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x27332f).fillRect(0, 0, 128, 64);
      g.fillStyle(0x909376).fillRect(0, 0, 128, 5);
      g.fillStyle(0x505e49).fillRect(0, 5, 128, 8);
      g.fillStyle(0x152522).fillRect(0, 18, 128, 2).fillRect(0, 45, 128, 2);
      for (let x = 6; x < 128; x += 22) g.fillStyle(0x3e4c3d).fillRect(x, 25, 10, 4);
      g.generateTexture('ground', 128, 64).clear();
      g.fillStyle(0x34453e).fillRect(0, 0, 128, 24);
      g.fillStyle(0xb8a16a).fillRect(0, 0, 128, 4);
      g.fillStyle(0x1c2b2a).fillRect(0, 16, 128, 8);
      for (let x = 0; x < 128; x += 24) g.fillStyle(0xb7894f).fillRect(x, 6, 12, 7);
      g.generateTexture('platform', 128, 24).clear();
      g.fillStyle(0x314b48).fillRect(0, 0, 64, 64);
      for (let x = 3; x < 64; x += 12) { g.fillStyle(0x1f3737).fillRect(x, 0, 3, 64); g.fillStyle(0x4b6154).fillRect(x + 3, 0, 2, 64); }
      g.fillStyle(0x915e3b).fillRect(0, 57, 64, 3);
      g.generateTexture('container', 64, 64).clear();
      g.fillStyle(0x273531).fillRect(0, 0, 54, 50);
      g.fillStyle(0x7a805b).fillRect(2, 2, 50, 46);
      g.fillStyle(0x505d43).fillRect(7, 7, 40, 36);
      g.lineStyle(4, 0x9e9a6c).strokeRect(4, 4, 46, 42).lineBetween(6, 6, 48, 44).lineBetween(48, 6, 6, 44);
      g.generateTexture('crate', 54, 50).clear();
      g.fillStyle(0xffc56d).fillRect(0, 0, 20, 5); g.fillStyle(0xfff5c9).fillRect(6, 1, 14, 3);
      g.generateTexture('bullet', 20, 5).clear();
      g.fillStyle(0xff7045).fillCircle(6, 6, 6); g.fillStyle(0xffe6ac).fillCircle(6, 6, 3);
      g.generateTexture('enemyBullet', 12, 12).clear();
      g.fillStyle(0xffdb8e).fillRect(0, 0, 5, 5); g.generateTexture('spark', 5, 5).clear();
      g.fillStyle(0xadb383).fillRoundedRect(0, 3, 12, 15, 3); g.fillStyle(0xe8d597).fillRect(4, 0, 5, 5);
      g.generateTexture('grenade', 12, 18).clear();
      for (const [key, color] of [['heavy', 0xffb453], ['health', 0xa3d597], ['grenade', 0x98c6bd]] as const) {
        g.fillStyle(0x182c2b).fillRect(0, 0, 32, 32); g.lineStyle(2, color).strokeRect(1, 1, 30, 30);
        g.fillStyle(color);
        if (key === 'health') g.fillRect(13, 7, 6, 18).fillRect(7, 13, 18, 6);
        else if (key === 'heavy') g.fillRect(8, 7, 4, 18).fillRect(20, 7, 4, 18).fillRect(8, 14, 16, 4);
        else g.fillCircle(16, 18, 8).fillRect(13, 5, 6, 5);
        g.generateTexture('pickup-' + key, 32, 32).clear();
      }
      g.destroy();
    }

    start(difficulty: Difficulty) {
      if (this.failed || !this.player) return;
      audio.unlock();
      this.difficulty = difficulty;
      this.enemies.forEach(e => e.sprite.destroy());
      this.shots.forEach(p => p.sprite.destroy());
      this.pickups.forEach(p => p.sprite.destroy());
      this.enemies = []; this.shots = []; this.pickups = []; this.boss = undefined;
      this.health = MAX_HEALTH; this.score = 0; this.ammo = 0; this.grenades = 6; this.kills = 0;
      this.now = 0; this.shotAt = 0; this.grenadeThrow.reset(); this.immuneUntil = 1200; this.lastGrounded = -999;
      this.hudAt = 0; this.facing = 1; this.bossTriggered = false; this.checkpoint = 0;
      this.jumpHeld = false; this.grenadeHeld = false;
      this.tweens.killAll(); this.fx.killAll();
      Object.keys(touchState).forEach(k => touchState[k] = false);
      this.player.setPosition(170, 420).setVelocity(0, 0).setAlpha(1).clearTint().setFlipX(false).setTexture('atlas', 'hero');
      this.player.setScale(0.17); this.player.body!.setSize(190, 420).setOffset(95, 65);
      this.crouch.reset(); this.downDoubleTap.cancel(); this.playerVisuals.reset(); this.syncPlayerVisuals();
      this.cameras.main.setBounds(0, 0, LEVEL_WIDTH, 540).setScroll(0, 0);
      this.background.tilePositionX = 0;
      const soldiers = [680, 1120, 1440, 1920, 2380, 2780, 3290, 3770, 4250, 4770, 5200];
      soldiers.forEach((x, i) => this.spawnEnemy(x, 428, i % 3 === 2 ? 'heavy' : 'soldier'));
      [1350, 2530, 3540, 4630].forEach(x => this.spawnEnemy(x, 255, 'drone'));
      [[520, 443], [1660, 345], [3200, 443], [4780, 443]].forEach(([x, y]) => this.spawnPickup(x, y, 'heavy'));
      [[2150, 320], [3920, 265], [5330, 443]].forEach(([x, y]) => this.spawnPickup(x, y, 'health'));
      [[1140, 285], [3030, 345], [5120, 320]].forEach(([x, y]) => this.spawnPickup(x, y, 'grenade'));
      this.physics.resume(); this.setStatus('playing');
      this.message('MISSION 01 — IRON HARBOR', 2200);
      this.updateHud();
    }

    setStatus(next: GameStatus) {
      status = next;
      callbacks.onStatus(next, this.score, this.kills, Math.floor(this.now / 1000));
    }

    pause() {
      this.downDoubleTap.cancel();
      if (status === 'playing') { this.physics.pause(); this.tweens.pauseAll(); this.setStatus('paused'); callbacks.onMessage(''); }
      else if (status === 'paused') { this.physics.resume(); this.tweens.resumeAll(); this.setStatus('playing'); audio.unlock(); }
    }

    message(text: string, duration = 1500) { callbacks.onMessage(text); this.messageUntil = this.now + duration; }

    spawnEnemy(x: number, y: number, kind: EnemyKind) {
      const scale = kind === 'boss' ? 0.43 : kind === 'drone' ? 0.16 : kind === 'heavy' ? 0.18 : 0.17;
      const sprite = this.physics.add.sprite(x, y, 'atlas', kind).setScale(scale).setDepth(3);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (kind === 'drone') { body.setAllowGravity(false); body.setSize(330, 240).setOffset(100, 85); }
      else {
        body.setSize(kind === 'boss' ? 495 : 215, kind === 'boss' ? 280 : 425).setOffset(kind === 'boss' ? 145 : 150, kind === 'boss' ? 180 : 65);
        this.enemyBodies.add(sprite);
      }
      const hp = kind === 'boss' ? tuning(this.difficulty).bossHealth : kind === 'heavy' ? 12 : kind === 'drone' ? 5 : 4;
      sprite.setFlipX(this.player.x > x);
      const visuals = new EnemyAnimation(this, sprite, kind);
      const enemy: Enemy = { sprite, visuals, kind, hp, maxHp: hp, fireAt: this.now + 900, originX: x, originY: y, phase: x / 100, active: false };
      this.enemies.push(enemy);
      return enemy;
    }

    spawnPickup(x: number, y: number, kind: Pickup['kind']) {
      const sprite = this.physics.add.sprite(x, y, 'pickup-' + kind).setDepth(3);
      (sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      this.pickups.push({ sprite, kind });
    }

    fire() {
      const heavy = this.ammo > 0;
      if (this.grenadeThrow.active || this.now < this.shotAt) return;
      this.shotAt = this.now + (heavy ? 82 : 145);
      this.playerVisuals.recoilUntil = this.now + 65;
      this.syncPlayerVisuals();
      const { x, y, direction } = this.playerVisuals.muzzle(this.facing);
      const bullet = this.physics.add.sprite(x, y, 'bullet').setDepth(5);
      (bullet.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      bullet.setVelocity(direction.x * 810, direction.y * 810).setRotation(Math.atan2(direction.y, direction.x));
      if (heavy) { this.ammo--; bullet.setTint(0xffff9d).setScale(1.4); }
      this.shots.push({ sprite: bullet, damage: heavy ? 2 : 1, expires: this.now + 1150, owner: 'player' });
      this.fx.emitParticleAt(x, y, heavy ? 5 : 2);
      audio.shot(heavy);
    }

    throwGrenade() {
      if (this.grenades <= 0 || !this.grenadeThrow.start()) return;
      this.grenades--;
      this.playerVisuals.recoilUntil = 0;
      this.updateHud();
    }

    releaseGrenade() {
      const { x, y } = this.playerVisuals.grenadeHand(this.facing);
      const grenade = this.physics.add.sprite(x, y, 'grenade').setDepth(5);
      this.grenadeBodies.add(grenade);
      grenade.setVelocity(this.facing * 350, -420).setBounce(0.35).setAngularVelocity(400);
      this.shots.push({ sprite: grenade, damage: 30, expires: this.now + 1400, grenade: true, owner: 'player' });
      audio.tone(240, 0.09, 'triangle');
    }

    enemyFire(enemy: Enemy) {
      const { kind, visuals } = enemy;
      visuals.fire(this.now);
      visuals.sync(this.now);
      const { x, y } = visuals.muzzle();
      const angle = Phaser.Math.Angle.Between(x, y, this.player.x, this.player.y - 10);
      const count = kind === 'boss' ? (enemy.hp < enemy.maxHp / 2 ? 5 : 3) : kind === 'heavy' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const bullet = this.physics.add.sprite(x, y, 'enemyBullet').setDepth(5);
        (bullet.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
        const a = angle + (i - (count - 1) / 2) * 0.17;
        const speed = tuning(this.difficulty).enemyBulletSpeed * (kind === 'boss' ? 1.15 : 1);
        bullet.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
        if (kind === 'boss') bullet.setScale(1.6);
        this.shots.push({ sprite: bullet, damage: 1, expires: this.now + 4300, owner: 'enemy' });
      }
      this.fx.emitParticleAt(x, y, 4);
      if (kind === 'boss') { audio.tone(75, 0.22, 'sawtooth', 0.04, 25); this.cameras.main.shake(80, 0.002); }
    }

    explode(x: number, y: number, radius = 180) {
      audio.explosion(); this.cameras.main.shake(180, 0.006);
      this.fx.emitParticleAt(x, y, 45);
      const flash = this.add.circle(x, y, 15, 0xffb553, 0.7).setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: flash, radius: radius, alpha: 0, duration: 300, onComplete: () => flash.destroy() });
      this.enemies.forEach(enemy => {
        if (!enemy.sprite.active) return;
        const distance = Math.hypot(enemy.sprite.x - x, enemy.sprite.y - y);
        const damage = blastDamage(distance, radius);
        if (damage > 0) this.damageEnemy(enemy, damage);
      });
    }

    damageEnemy(enemy: Enemy, damage: number) {
      if (!enemy.sprite.active || enemy.hp <= 0) return;
      enemy.hp -= damage;
      enemy.visuals.hit(this.now);
      this.fx.emitParticleAt(enemy.sprite.x, enemy.sprite.y - 12, 4);
      if (enemy.hp <= 0) {
        const { x, y } = enemy.sprite;
        enemy.sprite.destroy(); this.kills++; this.score += scoreFor(enemy.kind);
        this.fx.emitParticleAt(x, y, enemy.kind === 'boss' ? 120 : 22);
        if (enemy.kind === 'boss') {
          audio.explosion(); this.cameras.main.flash(450, 255, 200, 110); this.score += this.health * 1000;
          this.finish('won');
        } else {
          audio.hit();
          if (this.kills % 5 === 0) this.spawnPickup(x, Math.min(y, GROUND_Y - 25), 'health');
          const label = this.add.text(x, y - 38, '+' + scoreFor(enemy.kind), { fontFamily: 'monospace', fontSize: '13px', color: '#ffe3a0' }).setDepth(8);
          this.tweens.add({ targets: label, y: y - 90, alpha: 0, duration: 700, onComplete: () => label.destroy() });
        }
      }
    }

    damagePlayer() {
      if (this.now < this.immuneUntil || status !== 'playing') return;
      this.health--; this.immuneUntil = this.now + tuning(this.difficulty).invulnerability;
      this.cameras.main.shake(140, 0.005); audio.hit();
      if (this.health <= 0) this.finish('lost');
      this.updateHud();
    }

    finish(next: 'won' | 'lost') {
      this.physics.pause(); this.player.setAlpha(1);
      this.syncPlayerVisuals();
      callbacks.onMessage(''); this.messageUntil = 0;
      this.setStatus(next); this.updateHud();
    }

    updateHud() {
      callbacks.onHud({ health: this.health, score: this.score, grenades: this.grenades, ammo: this.ammo,
        progress: status === 'won' ? 100 : progressAt(this.player.x),
        bossHealth: this.boss && this.boss.hp > 0 ? this.boss.hp / this.boss.maxHp * 100 : null });
    }

    syncPlayerVisuals() {
      this.playerVisuals.sync(this.player.x, this.player.y, this.facing, this.player.alpha, this.now);
    }

    syncEnemyVisuals() {
      for (const enemy of this.enemies) enemy.visuals.sync(this.now);
    }

    trackDownInput(source: string, down: boolean) {
      const body = this.player?.body as Phaser.Physics.Arcade.Body | undefined;
      const eligible = status === 'playing' && Boolean(body && (body.blocked.down || body.touching.down));
      this.downDoubleTap.set(source, down, performance.now(), eligible);
    }

    updateCrouch(delta: number, down: boolean, grounded: boolean) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      if (!grounded) this.downDoubleTap.cancel();
      const quickProne = this.downDoubleTap.consume();
      this.crouch.advance(delta, down, grounded, frame => {
        const top = body.bottom - crouchBody(frame).height * this.player.scaleY;
        return !this.floor.getChildren().some(object => {
          const obstacle = (object as Phaser.Physics.Arcade.Image).body!;
          return body.left < obstacle.right && body.right > obstacle.left
            && top < obstacle.bottom - 0.01 && body.bottom > obstacle.top + 0.01;
        });
      }, quickProne);
      const { height, offsetY } = crouchBody(this.crouch.frame);
      if (body.offset.y === offsetY) return;
      const shift = (offsetY - body.offset.y) * this.player.scaleY;
      body.setSize(190, height, false).setOffset(95, offsetY);
      // Resize upward from the feet, without turning the offset into motion in
      // Arcade's postupdate or discarding movement from this physics step.
      body.position.y += shift; body.prev.y += shift; body.prevFrame.y += shift;
      body.updateCenter();
    }

    update(_time: number, delta: number) {
      const frame = controller.sample(readGamepads(), status === 'playing', !document.hidden && document.hasFocus());
      if (frame.disconnected && status === 'playing') this.pause();
      callbacks.onController(frame);
      const pad = frame.controls;
      if (!this.player || status !== 'playing') return;
      this.now += Math.min(delta, 50);
      audio.music(this.now);
      this.background.tilePositionX = this.cameras.main.scrollX * 0.22;
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      const left = this.keys.A.isDown || this.keys.LEFT.isDown || touchState.left || pad.left;
      const right = this.keys.D.isDown || this.keys.RIGHT.isDown || touchState.right || pad.right;
      const jump = this.keys.C.isDown || touchState.jump || pad.jump;
      const fire = this.keys.J.isDown || this.keys.Z.isDown || touchState.fire || pad.fire;
      const grenade = this.keys.K.isDown || this.keys.X.isDown || touchState.grenade || pad.grenade;
      const down = this.keys.S.isDown || this.keys.DOWN.isDown || touchState.down || pad.down;
      this.trackDownInput('keyboard-down', this.keys.DOWN.isDown);
      this.trackDownInput('keyboard-s', this.keys.S.isDown);
      this.trackDownInput('touch', Boolean(touchState.down));
      this.trackDownInput('controller', pad.down);
      const grounded = body.blocked.down || body.touching.down;
      if (grounded) this.lastGrounded = this.now;
      this.updateCrouch(Math.min(delta, 50), Boolean(down), grounded);
      const direction = (right ? 1 : 0) - (left ? 1 : 0);
      const crouching = this.crouch.active || (grounded && down);
      const crawling = this.crouch.prone && grounded && Boolean(down);
      const moving = crouching && !crawling ? 0 : direction;
      this.player.setVelocityX(moving * (crawling ? CRAWL_SPEED : 245));
      if (direction && !this.crouch.locksFacing) this.facing = direction;
      this.player.setFlipX(this.facing < 0);
      if (jump && !this.jumpHeld && !crouching && canJump(grounded, this.now, this.lastGrounded)) {
        this.player.setVelocityY(-555); this.lastGrounded = -999; audio.jump();
      }
      if (!jump && this.jumpHeld && body.velocity.y < -230) this.player.setVelocityY(-230);
      this.jumpHeld = Boolean(jump);
      const running = !crouching && moving !== 0 && grounded && body.velocity.y >= 0
        && !(moving < 0 ? body.blocked.left : body.blocked.right);
      const up = this.keys.W.isDown || this.keys.UP.isDown || touchState.up || pad.up;
      const releaseGrenade = this.grenadeThrow.advance(Math.min(delta, 50));
      // Accept a new throw before processing fire, including simultaneous inputs.
      if (grenade && !this.grenadeHeld) this.throwGrenade();
      this.grenadeHeld = Boolean(grenade);
      this.playerVisuals.update(Math.min(delta, 50), running, !grounded || body.velocity.y < 0, Boolean(up), this.grenadeThrow.frame, this.crouch.frame, crawling && moving !== 0);
      this.syncPlayerVisuals();
      if (releaseGrenade) this.releaseGrenade();
      if (fire) this.fire();
      this.player.setAlpha(this.now < this.immuneUntil && Math.floor(this.now / 80) % 2 ? 0.4 : 1);
      if (this.player.y > 570) { this.damagePlayer(); this.player.setPosition(Math.max(170, this.player.x - 100), 370).setVelocityY(0); }
      if (this.player.x > BOSS_TRIGGER && !this.bossTriggered) {
        this.bossTriggered = true;
        this.boss = this.spawnEnemy(6050, 365, 'boss');
        this.cameras.main.setBounds(5360, 0, LEVEL_WIDTH - 5360, 540);
        this.message('WARNING — GOLIATH APPROACHING', 2500); audio.explosion();
      }
      if (this.bossTriggered && this.player.x < 5390) this.player.setX(5390);
      const sector = this.player.x > 2700 ? 2 : 1;
      if (sector === 2 && this.checkpoint < 2) { this.checkpoint = 2; this.message('SECTOR 02 — INDUSTRIAL COMPLEX'); }

      for (const enemy of this.enemies) {
        if (!enemy.sprite.active) continue;
        const e = enemy.sprite;
        const distance = Math.abs(this.player.x - e.x);
        if (distance > 800 && enemy.kind !== 'boss') { e.setVelocityX(0); enemy.visuals.update(delta); continue; }
        enemy.active = true;
        e.setFlipX(this.player.x > e.x);
        if (enemy.kind === 'drone') {
          e.setY(enemy.originY + Math.sin(this.now / 500 + enemy.phase) * 35);
          e.setVelocityX(Math.sin(this.now / 950 + enemy.phase) * 45);
        } else if (enemy.kind === 'boss') {
          e.setVelocityX(Math.sin(this.now / 1000) * 40);
          e.x = Phaser.Math.Clamp(e.x, 5800, 6210);
        } else e.setVelocityX(distance > 310 && distance < 650 ? Math.sign(this.player.x - e.x) * (enemy.kind === 'heavy' ? 28 : 47) : 0);
        enemy.visuals.update(delta);
        if (distance < 680 && this.now > enemy.fireAt) {
          enemy.fireAt = this.now + tuning(this.difficulty).enemyFireDelay * (enemy.kind === 'boss' ? 0.72 : 1) + enemy.phase * 3;
          this.enemyFire(enemy);
        }
        if (overlaps(body, e.body as Phaser.Physics.Arcade.Body)) this.damagePlayer();
      }

      if (status !== 'playing') return;

      for (const shot of this.shots) {
        if (!shot.sprite.active) continue;
        const p = shot.sprite;
        if (shot.grenade) {
          if (this.now >= shot.expires) { this.explode(p.x, p.y); p.destroy(); }
          continue;
        }
        if (this.now >= shot.expires || p.x < 0 || p.x > LEVEL_WIDTH || p.y < -20 || p.y > 555) { p.destroy(); continue; }
        if (shot.owner === 'player') {
          for (const enemy of this.enemies) {
            if (enemy.sprite.active && overlaps(p.body as Phaser.Physics.Arcade.Body, enemy.sprite.body as Phaser.Physics.Arcade.Body)) {
              this.damageEnemy(enemy, shot.damage); p.destroy(); break;
            }
          }
        } else if (overlaps(p.body as Phaser.Physics.Arcade.Body, body)) { this.damagePlayer(); p.destroy(); }
        if (status !== 'playing') return;
      }
      this.shots = this.shots.filter(s => s.sprite.active);
      this.enemies = this.enemies.filter(e => e.sprite.active);
      for (const pickup of this.pickups) {
        if (!pickup.sprite.active) continue;
        pickup.sprite.setAlpha(0.8 + Math.sin(this.now / 180) * 0.2);
        if (overlaps(body, pickup.sprite.body as Phaser.Physics.Arcade.Body)) {
          if (pickup.kind === 'heavy') { this.ammo += 120; this.message('HEAVY MACHINE GUN +120'); }
          else if (pickup.kind === 'health') { this.health = Math.min(MAX_HEALTH, this.health + 2); this.message('MEDICAL SUPPLY +2'); }
          else { this.grenades += 3; this.message('GRENADES +3'); }
          this.score += 100; audio.pickup(); pickup.sprite.destroy();
        }
      }
      this.pickups = this.pickups.filter(p => p.sprite.active);
      if (this.messageUntil && this.now > this.messageUntil) { callbacks.onMessage(''); this.messageUntil = 0; }
      if (this.now >= this.hudAt) { this.hudAt = this.now + 80; this.updateHud(); }
    }
  }

  new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: 960, height: 540,
    backgroundColor: '#253838', pixelArt: true, roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 1300 }, debug: false } },
    scene: Battle, audio: { noAudio: true },
    render: { antialias: false, powerPreference: 'high-performance' },
  });
  return {
    start: (difficulty: Difficulty) => scene?.start(difficulty),
    pause: () => scene?.pause(),
    toggleSound: () => { audio.enabled = !audio.enabled; if (audio.enabled) audio.unlock(); return audio.enabled; },
    touch: (key: string, down: boolean) => { touchState[key] = down; if (key === 'down') scene?.trackDownInput('touch', down); },
    blur: () => { Object.keys(touchState).forEach(k => touchState[k] = false); scene?.input.keyboard?.resetKeys(); if (status === 'playing') scene.pause(); },
  };
}
