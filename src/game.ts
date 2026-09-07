import Phaser from 'phaser';
import { ArcadeAudio } from './audio';
import { ControllerInput, readGamepads, type ControllerFrame } from './gamepad';
import { createCharacterTextures, CharacterAnimation } from './character-animation';
import { createEnemyTextures, EnemyAnimation } from './enemy-animation';
import { createFoundryTextures, FoundryEnemyAnimation } from './foundry-art';
import { STAGES, isBoss, isFlying, isFoundryEnemy, overseerAttack, strikeTiming, type StageId, type StageEnemyKind as EnemyKind } from './stages';
import { GrenadeThrow } from './grenade-throw';
import { Crouch, crouchBody, CRAWL_SPEED } from './crouch';
import { DownDoubleTap } from './down-double-tap';
import { BossDestruction } from './boss-destruction';
import { LEVEL_WIDTH, GROUND_Y, BOSS_TRIGGER, MAX_HEALTH, tuning, progressAt, blastDamage, scoreFor, canJump } from './rules';
import type { Difficulty } from './rules';

export type GameStatus = 'loading' | 'menu' | 'playing' | 'paused' | 'cleared' | 'won' | 'lost';
interface Hud { stage: StageId; health: number; score: number; grenades: number; ammo: number; progress: number; bossHealth: number | null }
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
type Enemy = { sprite: Sprite; visuals: EnemyAnimation | FoundryEnemyAnimation; kind: EnemyKind; hp: number; maxHp: number; fireAt: number; originX: number; originY: number; phase: number; attackTurn: number; active: boolean };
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
    stageId: StageId = 1;
    scenery!: Phaser.GameObjects.Container;
    atmosphere!: Phaser.GameObjects.Rectangle;
    strikes: { x: number; starts: number; ends: number; visual: Phaser.GameObjects.Rectangle }[] = [];
    get stage() { return STAGES[this.stageId]; }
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
    bossEntering = false;
    bossArenaLocked = false;
    bossDestruction = new BossDestruction();
    destructionEffects = new Set<Phaser.GameObjects.Image | Phaser.GameObjects.Arc>();
    smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
    flames!: Phaser.GameObjects.Particles.ParticleEmitter;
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
      createFoundryTextures(this);
      this.physics.world.setBounds(0, 0, LEVEL_WIDTH, 620);
      this.background = this.add.tileSprite(480, 270, 960, 540, 'harbor-loop').setScrollFactor(0).setDepth(-10);
      this.background.setTileScale(0.64).setTint(0xc9c4aa);
      this.atmosphere = this.add.rectangle(480, 270, 960, 540, 0x163c42, 0.13).setScrollFactor(0).setDepth(-9);
      this.floor = this.physics.add.staticGroup();
      this.enemyBodies = this.physics.add.group();
      this.grenadeBodies = this.physics.add.group();
      this.physics.add.collider(this.enemyBodies, this.floor);
      this.physics.add.collider(this.grenadeBodies, this.floor);
      this.scenery = this.add.container(0, 0).setDepth(-1);
      this.buildStage();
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
      this.smoke = this.add.particles(0, 0, 'smoke', { emitting: false, lifespan: { min: 1700, max: 2700 }, speedX: { min: -35, max: 35 }, speedY: { min: -75, max: -25 }, scale: { start: 0.6, end: 3.4 }, alpha: { start: 0.6, end: 0 }, rotate: { min: 0, max: 360 } }).setDepth(6);
      this.flames = this.add.particles(0, 0, 'fireball', { emitting: false, lifespan: { min: 350, max: 850 }, speed: { min: 35, max: 170 }, gravityY: -100, scale: { start: 1.5, end: 0 }, alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, blendMode: 'ADD' }).setDepth(9);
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
      g.fillStyle(0x85301c).fillCircle(16, 16, 16);
      g.fillStyle(0xf76522).fillCircle(16, 16, 13);
      g.fillStyle(0xffbd47).fillCircle(14, 14, 10);
      g.fillStyle(0xfff1b1).fillCircle(13, 13, 6);
      g.generateTexture('fireball', 32, 32).clear();
      g.fillStyle(0x393633).fillCircle(16, 17, 14).fillCircle(9, 11, 8).fillCircle(23, 10, 9);
      g.fillStyle(0x514b43).fillCircle(13, 12, 10);
      g.generateTexture('smoke', 32, 32).clear();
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

    buildStage() {
      this.floor.clear(true, true);
      this.scenery.removeAll(true);
      const foundry = this.stageId === 2;
      this.background.setTexture(foundry ? 'foundry-background' : 'harbor-loop')
        .setTileScale(foundry ? 1 : 0.64).setTint(foundry ? 0xffffff : 0xc9c4aa);
      this.atmosphere.setFillStyle(foundry ? 0x85391e : 0x163c42, foundry ? 0.06 : 0.13);
      for (let x = 0; x < LEVEL_WIDTH; x += 128) this.floor.create(x + 64, GROUND_Y + 32, foundry ? 'foundry-ground' : 'ground');
      for (const [x, y, width] of this.stage.platforms) {
        const platform = this.floor.create(x, y, foundry ? 'foundry-platform' : 'platform') as Phaser.Physics.Arcade.Image;
        platform.setDisplaySize(width, 24).refreshBody();
        if (foundry) {
          for (const dx of [-width / 2 + 12, width / 2 - 12]) {
            this.scenery.add(this.add.rectangle(x + dx, y + (GROUND_Y - y) / 2, 9, GROUND_Y - y, 0x485160));
          }
          this.scenery.add(this.add.rectangle(x, y - 37, width, 3, 0x737b83));
          for (let dx = -width / 2; dx <= width / 2; dx += 32) this.scenery.add(this.add.rectangle(x + dx, y - 20, 3, 35, 0x596574));
        } else this.scenery.add(this.add.tileSprite(x, y + 12 + (GROUND_Y - y - 12) / 2, width - 18, GROUND_Y - y - 12, 'container').setAlpha(0.9));
      }
      for (let x = 320; x < LEVEL_WIDTH; x += 570) {
        if (foundry) {
          this.scenery.add(this.add.rectangle(x, GROUND_Y - 58, 90, 116, 0x252c3a));
          this.scenery.add(this.add.rectangle(x, GROUND_Y - 54, 68, 78, 0x9f4930));
          this.scenery.add(this.add.rectangle(x, GROUND_Y - 46, 50, 58, 0xef9a49));
          for (let dy = -90; dy < -10; dy += 17) this.scenery.add(this.add.rectangle(x, GROUND_Y + dy, 76, 7, 0x39414b));
        } else this.scenery.add(this.add.image(x, GROUND_Y - 25, 'crate'));
        this.scenery.add(this.add.text(x - 24, GROUND_Y + 32, String(Math.floor(x / 570) + 1).padStart(2, '0'), { fontFamily: 'monospace', fontSize: '12px', color: '#89939e' }));
      }
      this.scenery.add(this.add.text(5450, 210, foundry ? 'REACTOR CONTROL / 02' : 'RESTRICTED AREA', { fontFamily: 'monospace', fontSize: '18px', color: '#e2b26e', backgroundColor: '#1e3035', padding: { x: 16, y: 10 } }));
    }

    clearStrikes() {
      this.strikes.forEach(strike => strike.visual.destroy());
      this.strikes = [];
    }

    previewStage(stageId: StageId) {
      if (status !== 'menu') return;
      this.stageId = stageId;
      this.buildStage();
      this.enemies.forEach(enemy => enemy.sprite.destroy()); this.enemies = [];
      this.stage.enemies.slice(0, 2).forEach(([x, y, kind]) => this.spawnEnemy(x, y, kind));
    }

    nextStage() {
      if (status !== 'cleared' || this.stageId !== 1) return;
      this.start(this.difficulty, 2, { score: this.score, kills: this.kills });
    }

    start(difficulty: Difficulty, stageId: StageId = this.stageId, carry?: { score: number; kills: number }) {
      if (this.failed || !this.player) return;
      audio.unlock();
      this.difficulty = difficulty;
      this.stageId = stageId;
      this.clearStrikes();
      this.buildStage();
      this.enemies.forEach(e => e.sprite.destroy());
      this.shots.forEach(p => p.sprite.destroy());
      this.pickups.forEach(p => p.sprite.destroy());
      this.enemies = []; this.shots = []; this.pickups = []; this.boss = undefined;
      this.health = MAX_HEALTH; this.score = carry?.score ?? 0; this.ammo = 0; this.grenades = 6; this.kills = carry?.kills ?? 0;
      this.now = 0; this.shotAt = 0; this.grenadeThrow.reset(); this.immuneUntil = 1200; this.lastGrounded = -999;
      this.hudAt = 0; this.facing = 1; this.bossTriggered = false; this.checkpoint = 0;
      this.bossEntering = false; this.bossArenaLocked = false;
      this.bossDestruction.reset();
      this.destructionEffects.forEach(effect => effect.destroy()); this.destructionEffects.clear();
      this.smoke.killAll(); this.smoke.resume(); this.flames.killAll(); this.flames.resume();
      (this.player.body as Phaser.Physics.Arcade.Body).setBoundsRectangle();
      this.jumpHeld = false; this.grenadeHeld = false;
      this.tweens.killAll(); this.fx.killAll();
      this.tweens.resumeAll(); this.fx.resume();
      Object.keys(touchState).forEach(k => touchState[k] = false);
      this.player.setPosition(170, 420).setVelocity(0, 0).setAlpha(1).clearTint().setFlipX(false).setTexture('atlas', 'hero');
      this.player.setScale(0.17); this.player.body!.setSize(190, 420).setOffset(95, 65);
      this.crouch.reset(); this.downDoubleTap.cancel(); this.playerVisuals.reset(); this.syncPlayerVisuals();
      this.cameras.main.setBounds(0, 0, LEVEL_WIDTH, 540).setScroll(0, 0);
      this.cameras.main.resetFX();
      this.cameras.main.startFollow(this.player, true, 0.075, 0.075, -180, 0);
      this.background.tilePositionX = 0;
      this.stage.enemies.forEach(([x, y, kind]) => this.spawnEnemy(x, y, kind));
      for (const kind of ['heavy', 'health', 'grenade'] as const) {
        this.stage.supplies[kind].forEach(([x, y]) => this.spawnPickup(x, y, kind));
      }
      this.physics.resume(); this.setStatus('playing');
      this.message(`MISSION 0${this.stageId} — ${this.stage.name}`, 2200);
      this.updateHud();
    }

    setStatus(next: GameStatus) {
      status = next;
      callbacks.onStatus(next, this.score, this.kills, Math.floor(this.now / 1000));
    }

    pause() {
      this.downDoubleTap.cancel();
      if (status === 'playing') {
        this.physics.pause(); this.tweens.pauseAll(); this.fx.pause(); this.smoke.pause(); this.flames.pause();
        this.cameras.main.resetFX(); this.setStatus('paused'); callbacks.onMessage('');
      } else if (status === 'paused') {
        this.physics.resume(); this.tweens.resumeAll(); this.fx.resume(); this.smoke.resume(); this.flames.resume();
        this.setStatus('playing'); audio.unlock();
      }
    }

    message(text: string, duration = 1500) { callbacks.onMessage(text); this.messageUntil = this.now + duration; }

    spawnEnemy(x: number, y: number, kind: EnemyKind) {
      const scale = kind === 'overseer' ? 0.9 : isFoundryEnemy(kind) ? 0.8 : kind === 'boss' ? 0.43 : kind === 'drone' ? 0.16 : kind === 'heavy' ? 0.18 : 0.17;
      const sprite = this.physics.add.sprite(x, y, isFoundryEnemy(kind) ? `machine-${kind}` : 'atlas', isFoundryEnemy(kind) ? undefined : kind).setScale(scale).setDepth(3);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (isFoundryEnemy(kind)) {
        body.setSize(kind === 'overseer' ? 278 : 92, kind === 'overseer' ? 150 : kind === 'wasp' ? 48 : 54).setOffset(kind === 'overseer' ? 21 : 10, kind === 'overseer' ? 12 : 8);
        if (isFlying(kind)) body.setAllowGravity(false); else this.enemyBodies.add(sprite);
      } else if (kind === 'drone') { body.setAllowGravity(false); body.setSize(330, 240).setOffset(100, 85); }
      else {
        body.setSize(kind === 'boss' ? 495 : 215, kind === 'boss' ? 280 : 425).setOffset(kind === 'boss' ? 145 : 150, kind === 'boss' ? 180 : 65);
        this.enemyBodies.add(sprite);
      }
      const hp = kind === 'overseer' ? (this.difficulty === 'easy' ? 115 : 165) : kind === 'stalker' ? 7 : kind === 'wasp' ? 6 : kind === 'boss' ? tuning(this.difficulty).bossHealth : kind === 'heavy' ? 12 : kind === 'drone' ? 5 : 4;
      sprite.setFlipX(this.player.x > x);
      const visuals = isFoundryEnemy(kind) ? new FoundryEnemyAnimation(this, sprite, kind) : new EnemyAnimation(this, sprite, kind);
      const enemy: Enemy = { sprite, visuals, kind, hp, maxHp: hp, fireAt: this.now + 900, originX: x, originY: y, phase: x / 100, attackTurn: 0, active: false };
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
      let overseerVolley = 5;
      if (kind === 'overseer') {
        const attack = overseerAttack(enemy.attackTurn++, enemy.hp <= enemy.maxHp / 2);
        if (attack.kind === 'strike') {
          const timing = strikeTiming(this.difficulty);
          for (const offset of attack.offsets) {
            const target = Phaser.Math.Clamp(this.player.x + offset, 5405, LEVEL_WIDTH - 45);
            const visual = this.add.rectangle(target, GROUND_Y - 4, 64, 8, 0xff955c, 0.8).setDepth(4);
            this.strikes.push({ x: target, starts: this.now + timing.warning, ends: this.now + timing.warning + timing.active, visual });
          }
          this.message('⚠ 雷撃予告 — 光る床から離れろ', timing.warning);
          audio.tone(620, 0.18, 'square', 0.025);
          return;
        }
        overseerVolley = attack.count;
      }
      const count = kind === 'overseer' ? overseerVolley : kind === 'wasp' ? 3 : kind === 'boss' ? (enemy.hp < enemy.maxHp / 2 ? 5 : 3) : kind === 'heavy' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const bullet = this.physics.add.sprite(x, y, isFoundryEnemy(kind) ? 'plasma' : 'enemyBullet').setDepth(5);
        (bullet.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
        const a = angle + (i - (count - 1) / 2) * 0.17;
        const speed = tuning(this.difficulty).enemyBulletSpeed * (isBoss(kind) ? 1.15 : kind === 'stalker' ? 1.25 : 1);
        bullet.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
        if (isBoss(kind)) bullet.setScale(1.6);
        this.shots.push({ sprite: bullet, damage: 1, expires: this.now + 4300, owner: 'enemy' });
      }
      this.fx.emitParticleAt(x, y, 4);
      if (isBoss(kind)) { audio.tone(75, 0.22, 'sawtooth', 0.04, 25); this.cameras.main.shake(80, 0.002); }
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
      if (this.bossDestruction.active || !enemy.sprite.active || enemy.hp <= 0) return;
      enemy.hp -= damage;
      enemy.visuals.hit(this.now);
      this.fx.emitParticleAt(enemy.sprite.x, enemy.sprite.y - 12, 4);
      if (enemy.hp <= 0) {
        const { x, y } = enemy.sprite;
        this.kills++; this.score += scoreFor(enemy.kind);
        if (isBoss(enemy.kind)) {
          this.score += this.health * 1000;
          this.beginBossDestruction(enemy);
        } else {
          enemy.sprite.destroy(); this.fx.emitParticleAt(x, y, 22);
          audio.hit();
          if (this.kills % 5 === 0) this.spawnPickup(x, Math.min(y, GROUND_Y - 25), 'health');
          const label = this.add.text(x, y - 38, '+' + scoreFor(enemy.kind), { fontFamily: 'monospace', fontSize: '13px', color: '#ffe3a0' }).setDepth(8);
          this.tweens.add({ targets: label, y: y - 90, alpha: 0, duration: 700, onComplete: () => label.destroy() });
        }
      }
    }

    beginBossDestruction(enemy: Enemy) {
      if (!this.bossDestruction.start()) return;
      this.bossEntering = false;
      this.clearStrikes();
      enemy.sprite.setVelocity(0, 0);
      (enemy.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
      // Clear every hostile projectile immediately, including off-screen ones.
      for (const shot of this.shots) if (shot.owner === 'enemy') shot.sprite.destroy();
      this.shots = this.shots.filter(shot => shot.sprite.active);
      for (const other of this.enemies) other.sprite.setVelocityX(0);
      this.cameras.main.stopFollow();
      callbacks.onMessage(''); this.messageUntil = 0;
      this.player.setAlpha(1);
      this.updateHud();
      this.updateBossDestruction(0);
    }

    destructionBlast(x: number, y: number, final = false) {
      const flare = this.add.image(x, y, 'fireball').setDepth(10).setScale(0.25).setBlendMode(Phaser.BlendModes.ADD);
      this.destructionEffects.add(flare);
      this.tweens.add({ targets: flare, scale: final ? 10 : 3.2, alpha: 0, duration: final ? 850 : 480, ease: 'Cubic.Out', onComplete: () => { this.destructionEffects.delete(flare); flare.destroy(); } });
      this.flames.emitParticleAt(x, y, final ? 75 : 12);
      this.smoke.emitParticleAt(x, y, final ? 45 : 6);
      this.fx.emitParticleAt(x, y, final ? 160 : 24);
      this.cameras.main.shake(final ? 750 : 180, final ? 0.018 : 0.004, true);
      if (final) {
        const ring = this.add.circle(x, y, 20).setStrokeStyle(5, 0xffdb91).setDepth(10);
        this.destructionEffects.add(ring);
        this.tweens.add({ targets: ring, radius: 300, alpha: 0, duration: 650, ease: 'Cubic.Out', onComplete: () => { this.destructionEffects.delete(ring); ring.destroy(); } });
        this.cameras.main.flash(180, 255, 218, 160);
        audio.explosion(); audio.tone(45, 1.1, 'sawtooth', 0.09, 20);
      } else {
        audio.tone(100 + Math.random() * 45, 0.24, 'sawtooth', 0.045, 25);
        audio.tone(60, 0.3, 'triangle', 0.055, 20);
      }
    }

    updateBossDestruction(delta: number) {
      for (const event of this.bossDestruction.advance(delta)) {
        if (event.kind === 'clear') { this.finish(this.stageId === 1 ? 'cleared' : 'won'); continue; }
        if (!this.boss?.sprite.active) continue;
        const { x, y, flipX } = this.boss.sprite;
        if (event.kind === 'burst') {
          // Turret, engine, front/rear hull and tracks; alternate across the tank.
          const points = [[-45, -55], [82, 5], [-96, 40], [35, -40], [104, 52], [-25, 62], [65, -18], [-78, 10], [10, -55], [92, 32], [-56, 45], [25, 12]];
          const [dx, dy] = points[event.index];
          this.boss.visuals.hit(this.now);
          this.destructionBlast(x + dx * (flipX ? -1 : 1), y + dy);
        } else {
          this.destructionBlast(x, y + 15, true);
          this.boss.sprite.destroy();
        }
      }
    }

    damagePlayer() {
      if (this.bossDestruction.active || this.now < this.immuneUntil || status !== 'playing') return;
      this.health--; this.immuneUntil = this.now + tuning(this.difficulty).invulnerability;
      this.cameras.main.shake(140, 0.005); audio.hit();
      if (this.health <= 0) this.finish('lost');
      this.updateHud();
    }

    finish(next: 'cleared' | 'won' | 'lost') {
      this.physics.pause(); this.player.setAlpha(1);
      this.syncPlayerVisuals();
      callbacks.onMessage(''); this.messageUntil = 0;
      this.setStatus(next); this.updateHud();
    }

    updateHud() {
      callbacks.onHud({ stage: this.stageId, health: this.health, score: this.score, grenades: this.grenades, ammo: this.ammo,
        progress: status === 'won' || status === 'cleared' ? 100 : progressAt(this.player.x),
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
      this.updateBossDestruction(Math.min(delta, 50));
      if (status !== 'playing') return;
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
        this.player.setVelocityY(-750); this.lastGrounded = -999; audio.jump();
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
      this.player.setAlpha(!this.bossDestruction.active && this.now < this.immuneUntil && Math.floor(this.now / 80) % 2 ? 0.4 : 1);
      if (this.player.y > 570) { this.damagePlayer(); this.player.setPosition(Math.max(170, this.player.x - 100), 370).setVelocityY(0); }
      if (this.player.x > BOSS_TRIGGER && !this.bossTriggered) {
        this.bossTriggered = true;
        this.bossEntering = true;
        // Start beyond the viewport, with the tracks already on the ground.
        const camera = this.cameras.main;
        const spawnX = Math.max(6210, camera.scrollX + camera.width + 160);
        this.boss = this.spawnEnemy(spawnX, this.stageId === 2 ? 290 : GROUND_Y - (460 - 245) * 0.43, this.stage.bossKind);
        (this.boss.sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
        this.message(`WARNING — ${this.stage.bossName} APPROACHING`, 2500);
      }
      // Keep normal follow until the camera and the whole player body have
      // entered. Applying these bounds then cannot move either of them.
      if (this.bossTriggered && !this.bossArenaLocked && this.cameras.main.scrollX >= 5360 && body.left >= 5360) {
        this.bossArenaLocked = true;
        this.cameras.main.setBounds(5360, 0, LEVEL_WIDTH - 5360, 540);
        body.setBoundsRectangle(new Phaser.Geom.Rectangle(5360, 0, LEVEL_WIDTH - 5360, 620));
      }
      const sector = this.player.x > 2700 ? 2 : 1;
      if (sector === 2 && this.checkpoint < 2) { this.checkpoint = 2; if (!this.bossTriggered) this.message(`SECTOR 02 — ${this.stage.sector}`); }

      for (const enemy of this.enemies) {
        if (!enemy.sprite.active) continue;
        if (this.bossDestruction.active) { enemy.visuals.update(delta); continue; }
        const e = enemy.sprite;
        const distance = Math.abs(this.player.x - e.x);
        if (distance > 800 && !isBoss(enemy.kind)) { e.setVelocityX(0); enemy.visuals.update(delta); continue; }
        enemy.active = true;
        e.setFlipX(this.player.x > e.x);
        if (enemy.kind === 'drone' || enemy.kind === 'wasp') {
          e.setY(enemy.originY + Math.sin(this.now / 500 + enemy.phase) * 35);
          e.setVelocityX(Math.sin(this.now / 950 + enemy.phase) * 45);
        } else if (isBoss(enemy.kind)) {
          if (this.bossEntering) {
            e.setFlipX(false);
            if (e.x > 6051) {
              e.setVelocityX(-Math.min(150, (e.x - 6050) * 1000 / Math.max(delta, 1)));
              enemy.visuals.update(delta);
              continue;
            }
            this.bossEntering = false;
            (e.body as Phaser.Physics.Arcade.Body).setAllowGravity(enemy.kind === 'boss');
            enemy.fireAt = this.now + 900;
          }
          if (enemy.kind === 'overseer') e.setVelocityY((310 + Math.sin(this.now / 1100) * 58 - e.y) * 3);
          e.setVelocityX(Math.sin(this.now / 1000) * (enemy.kind === 'overseer' ? 65 : 40));
          e.x = Phaser.Math.Clamp(e.x, 5800, 6210);
        } else e.setVelocityX(distance > (enemy.kind === 'stalker' ? 155 : 310) && distance < 650 ? Math.sign(this.player.x - e.x) * (enemy.kind === 'stalker' ? 92 : enemy.kind === 'heavy' ? 28 : 47) : 0);
        enemy.visuals.update(delta);
        if (distance < 680 && this.now > enemy.fireAt) {
          enemy.fireAt = this.now + tuning(this.difficulty).enemyFireDelay * (enemy.kind === 'overseer' ? 1.4 : enemy.kind === 'boss' ? 0.72 : enemy.kind === 'wasp' ? 1.2 : 1) + enemy.phase * 3;
          this.enemyFire(enemy);
        }
        if (overlaps(body, e.body as Phaser.Physics.Arcade.Body)) this.damagePlayer();
      }

      if (status !== 'playing') return;

      for (const strike of this.strikes) {
        if (this.now >= strike.ends) { strike.visual.destroy(); continue; }
        const active = this.now >= strike.starts;
        strike.visual.setPosition(strike.x, active ? GROUND_Y / 2 : GROUND_Y - 4)
          .setSize(64, active ? GROUND_Y : 8).setFillStyle(active ? 0x94fff0 : 0xff955c, active ? 0.65 : 0.45 + Math.sin(this.now / 65) * 0.3);
        if (active && body.right > strike.x - 32 && body.left < strike.x + 32 && body.bottom > 0 && body.top < GROUND_Y) this.damagePlayer();
      }
      this.strikes = this.strikes.filter(strike => strike.visual.active);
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
            if (enemy.sprite.active && enemy.hp > 0 && overlaps(p.body as Phaser.Physics.Arcade.Body, enemy.sprite.body as Phaser.Physics.Arcade.Body)) {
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
    start: (difficulty: Difficulty, stageId?: StageId) => scene?.start(difficulty, stageId),
    nextStage: () => scene?.nextStage(),
    previewStage: (stageId: StageId) => scene?.previewStage(stageId),
    pause: () => scene?.pause(),
    toggleSound: () => { audio.enabled = !audio.enabled; if (audio.enabled) audio.unlock(); return audio.enabled; },
    touch: (key: string, down: boolean) => { touchState[key] = down; if (key === 'down') scene?.trackDownInput('touch', down); },
    blur: () => { controller.blur(); Object.keys(touchState).forEach(k => touchState[k] = false); scene?.input.keyboard?.resetKeys(); if (status === 'playing') scene.pause(); },
  };
}
