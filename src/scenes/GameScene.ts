import Phaser from 'phaser';
import { fetchDynamicNpcLines, fetchTacticalHint } from '@/ai/cipherAi';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createPlayer } from '@/content/player';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { CipherSwitch } from '@/entities/CipherSwitch';
import type { Coin } from '@/entities/Coin';
import type { CrumblePlatform } from '@/entities/CrumblePlatform';
import type { DashCrystal } from '@/entities/DashCrystal';
import type { DataFragment } from '@/entities/DataFragment';
import type { Enemy } from '@/entities/Enemy';
import type { HeartPickup } from '@/entities/HeartPickup';
import type { LaserGate } from '@/entities/LaserGate';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import type { LevelDef, RunResult } from '@/types';
import { TuningPanel } from '@/ui/TuningPanel';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  fragments: Phaser.Physics.Arcade.Group;
  hearts: Phaser.Physics.Arcade.Group;
  dashCrystals: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  switches: Phaser.Physics.Arcade.StaticGroup;
  gates: Phaser.Physics.Arcade.StaticGroup;
  crumbles: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

function computeGrade(
  fragments: number,
  totalFragments: number,
  deaths: number,
  elapsedMs: number,
): string {
  const allFragments = totalFragments > 0 ? fragments >= totalFragments : true;
  if (allFragments && deaths === 0 && elapsedMs <= 75_000) return 'S';
  if (allFragments || (deaths <= 1 && elapsedMs <= 95_000)) return 'A';
  if (deaths <= 2) return 'B';
  return 'C';
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, decode, checkpoint, stomp, hurt, bounce, finish).
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  private respawnPoint = { x: 0, y: 0 };
  private levelStartDeaths = 0;
  private stompCombo = 0;
  private hintBusy = false;
  private ambientEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.stompCombo = 0;
    this.hintBusy = false;
    this.platformPrev.clear();
    this.levelStartDeaths = gameState.deaths;
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      fragments: this.physics.add.group({ allowGravity: false }),
      hearts: this.physics.add.group({ allowGravity: false }),
      dashCrystals: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      switches: this.physics.add.staticGroup(),
      gates: this.physics.add.staticGroup(),
      crumbles: this.physics.add.group({ allowGravity: false, immovable: true }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    const totalFragments = this.groups.fragments.getLength();
    gameState.setTotalFragments(totalFragments);

    const spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.respawnPoint = { ...spawn };
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
      fragments: gameState.levelFragments,
      totalFragments,
    });

    this.bindKeys();
    this.syncDynamicNpcDialogue();
    this.spawnAmbientAtmosphere(def.theme);

    this.input.keyboard?.once('keydown', () => {
      audio.unlock();
      audio.startBgm();
    });
    this.input.once('pointerdown', () => {
      audio.unlock();
      audio.startBgm();
    });

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
      this.ambientEmitter?.destroy();
      this.ambientEmitter = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.levelElapsedMs += delta;
    this.player.update(time, delta);
    if (this.player.body.blocked.down) this.stompCombo = 0;
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(
      this.player,
      this.level.oneways,
      undefined,
      () => !this.player.isDroppingThrough(this.time.now),
    );
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.gates);
    this.physics.add.collider(
      this.player,
      this.groups.crumbles,
      (_p, object) => {
        if (this.player.body.blocked.down) {
          (object as CrumblePlatform).steppedOn();
        }
      },
      () => !this.player.isDroppingThrough(this.time.now),
    );

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.fragments, (_p, object) => {
      this.handleFragment(object as DataFragment);
    });

    this.physics.add.overlap(this.player, this.groups.hearts, (_p, object) => {
      this.handleHeart(object as HeartPickup);
    });

    this.physics.add.overlap(this.player, this.groups.dashCrystals, (_p, object) => {
      this.handleDashCrystal(object as DashCrystal);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.switches, (_p, object) => {
      this.handleSwitch(object as CipherSwitch);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-M', () => {
      const muted = audio.toggleMute();
      bus.emit('toast', { text: muted ? 'Audio muted (M to unmute)' : 'Audio enabled' });
    });
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-H', () => {
      if (this.hintBusy || this.finished) return;
      this.hintBusy = true;
      audio.play('ui');
      const levelDeaths = gameState.deaths - this.levelStartDeaths;
      void fetchTacticalHint(this.levelDef, levelDeaths, gameState.levelFragments).then(
        ({ hint, source }) => {
          this.hintBusy = false;
          if (!this.scene.isActive(SCENES.GAME)) return;
          bus.emit('toast', {
            text: `${source === 'ai' ? 'AI Coach' : 'Tactical Tip'}: ${hint}`,
          });
        },
      );
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  private syncDynamicNpcDialogue(): void {
    const npcs = this.groups.npcs.getChildren() as Npc[];
    for (const npc of npcs) {
      void fetchDynamicNpcLines(npc.npcName, this.levelDef, gameState.deaths).then((lines) => {
        if (lines && npc.active && !this.finished) {
          npc.setLines(lines);
        }
      });
    }
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    audio.play('coin');
    this.burst(coin.x, coin.y, 0xffd166, 6);
    this.floatText(coin.x, coin.y - 12, '+10', '#ffe9a8');
  }

  private handleFragment(fragment: DataFragment): void {
    if (!fragment.collect()) return;
    gameState.addFragment();
    audio.play('fragment');
    this.burst(fragment.x, fragment.y, 0x00e5c3, 14);
    this.floatText(fragment.x, fragment.y - 14, '+100 FRAGMENT!', '#7ef2d0');
    this.cameras.main.shake(80, 0.003);
  }

  private handleHeart(heart: HeartPickup): void {
    if (!heart.collect()) return;
    const healed = gameState.addLife();
    audio.play('checkpoint');
    this.burst(heart.x, heart.y, 0xff4d6d, 10);
    this.floatText(heart.x, heart.y - 14, healed ? '+1 LIFE' : '+150', '#ffb3c1');
  }

  private handleDashCrystal(crystal: DashCrystal): void {
    if (!crystal.consume()) return;
    this.player.refillMobility();
    audio.play('airJump');
    this.burst(crystal.x, crystal.y, 0x38bdf8, 10);
    this.floatText(crystal.x, crystal.y - 14, 'DASH REFILLED!', '#7dd3fc');
  }

  private handleCheckpoint(cp: Checkpoint): void {
    if (!cp.activate()) return;
    this.respawnPoint = { x: cp.spawnX, y: cp.spawnY };
    audio.play('checkpoint');
    this.burst(cp.x, cp.y - 24, 0x00e5c3, 12);
    this.floatText(cp.x, cp.y - 44, 'CHECKPOINT!', '#7ef2d0');
    bus.emit('checkpoint:activated', { x: cp.spawnX, y: cp.spawnY });
    bus.emit('toast', { text: 'Checkpoint decoded — progress saved for this stage!' });
  }

  private handleSwitch(sw: CipherSwitch): void {
    if (!sw.trigger()) return;
    audio.play('switch');
    this.burst(sw.x, sw.y, 0x2ee59d, 10);

    let openedCount = 0;
    for (const child of this.groups.gates.getChildren()) {
      const gate = child as LaserGate;
      if (gate.channel === sw.channel && !gate.opened) {
        gate.open();
        this.burst(gate.x, gate.y - 32, 0xff4d6d, 12);
        openedCount += 1;
      }
    }

    this.cameras.main.shake(90, 0.004);
    this.floatText(sw.x, sw.y - 18, `GATE ${sw.channel} OPEN!`, '#2ee59d');
    if (openedCount > 0) {
      bus.emit('gate:unlocked', { channel: sw.channel });
      bus.emit('toast', { text: `Channel ${sw.channel} Laser Gate decoded!` });
    }
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 20;

    if (stomping) {
      enemy.kill();
      player.bounce();
      this.stompCombo = Math.min(4, this.stompCombo + 1);
      const awarded = enemy.points * this.stompCombo;
      gameState.addScore(awarded);
      audio.play('stomp');
      this.burst(enemy.x, enemy.y, 0x9a6cff, 10);
      const label = this.stompCombo > 1 ? `+${awarded} x${this.stompCombo}!` : `+${awarded}`;
      this.floatText(enemy.x, enemy.y - 16, label, this.stompCombo > 1 ? '#ffd166' : '#e2d4ff');
      this.hitstop(42);
      this.cameras.main.shake(70, 0.004);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    audio.play('hurt');
    this.burst(player.x, player.y, 0xff6b6b, 7);
    this.cameras.main.shake(100, 0.005);
    if (!gameState.loseLife()) this.gameOver();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    audio.play('spring');
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 7);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    audio.play('death');
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(620, () => {
      if (!this.scene.isActive(SCENES.GAME)) return;
      if (alive) {
        this.player.resetForRespawn(this.respawnPoint.x, this.respawnPoint.y, this.time.now);
        this.dying = false;
        this.burst(this.respawnPoint.x, this.respawnPoint.y, 0x00e5c3, 10);
      } else {
        this.gameOver();
      }
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    audio.play('gameover');
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    audio.play('complete');

    const levelDeaths = gameState.deaths - this.levelStartDeaths;
    const totalFragments = gameState.totalLevelFragments;
    const grade = computeGrade(
      gameState.levelFragments,
      totalFragments,
      levelDeaths,
      gameState.levelElapsedMs,
    );

    if (this.levelDef.id !== 'ai-lab') {
      save.recordBest(this.levelDef.id, {
        coins: gameState.levelCoins,
        score: gameState.score,
        fragments: gameState.levelFragments,
        bestTimeMs: Math.round(gameState.levelElapsedMs),
        grade,
      });

      const next = nextLevel(this.levelDef.id);
      if (next && next.id !== 'ai-lab') save.unlock(next.id);
    }

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
      fragments: gameState.levelFragments,
      totalFragments,
      elapsedMs: Math.round(gameState.levelElapsedMs),
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 20);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(580, () => this.finishRun('complete', grade, levelDeaths));
  }

  private finishRun(outcome: RunResult['outcome'], grade?: string, levelDeaths?: number): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      fragments: gameState.levelFragments,
      totalFragments: gameState.totalLevelFragments,
      elapsedMs: Math.round(gameState.levelElapsedMs),
      deaths: levelDeaths ?? gameState.deaths,
      grade,
      isAiLevel: this.levelDef.id === 'ai-lab',
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    audio.setBgmDucked(true);
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private hitstop(ms: number): void {
    if (this.physics.world.isPaused) return;
    this.physics.world.pause();
    this.time.delayedCall(ms, () => {
      if (this.scene.isActive(SCENES.GAME)) {
        this.physics.world.resume();
      }
    });
  }

  private floatText(x: number, y: number, label: string, color: string): void {
    const text = this.add
      .text(x, y, label, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color,
        stroke: '#0b1220',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 1);

    this.tweens.add({
      targets: text,
      y: y - 26,
      alpha: 0,
      duration: 580,
      ease: 'Quad.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  private spawnAmbientAtmosphere(theme?: string): void {
    const isReactor = theme === 'reactor';
    const isAurora = theme === 'aurora';
    const tint =
      theme === 'reactor'
        ? 0xff7b54
        : theme === 'aurora'
          ? 0xc2ffff
          : theme === 'cyber' || theme === 'skyline'
            ? 0x00e5c3
            : theme === 'cave'
              ? 0xb7a8ff
              : 0xfff3c4;

    this.ambientEmitter = this.add.particles(0, 0, TEX.particle, {
      x: { min: 0, max: GAME.WIDTH },
      y: isReactor ? GAME.HEIGHT + 10 : isAurora ? -10 : { min: 20, max: GAME.HEIGHT - 20 },
      speedX: { min: -16, max: 16 },
      speedY: isReactor ? { min: -48, max: -18 } : isAurora ? { min: 22, max: 48 } : { min: -10, max: 10 },
      lifespan: isReactor || isAurora ? 5500 : 4200,
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.42, end: 0 },
      frequency: 190,
      tint,
    });
    this.ambientEmitter.setScrollFactor(0).setDepth(DEPTH.clouds + 1);
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
