import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { PLAYER_SPEC } from '@/content/player';
import { registerAnimations } from '@/core/animations';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { createGameTextures, TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';

/**
 * Boot: build generated textures and restore tuning overrides.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: registers animations cleanly after any optional external assets load.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // External assets can be preloaded here if desired.
  }

  create(): void {
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    const theme = resolveTheme('cyber');
    createBackground(this, theme, GAME.WIDTH);

    const centerX = GAME.WIDTH / 2;

    this.add
      .text(centerX, 132, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '74px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, '#00e5c355', 14);

    this.add
      .text(centerX, 198, 'Decode the Signal  ·  Master the Grid', {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#7ef2d0',
      })
      .setOrigin(0.5);

    const hero = this.add.sprite(centerX - 36, 292, PLAYER_SPEC.texture, 0).setScale(3);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: 276,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const drone = this.add.sprite(centerX + 54, 274, TEX.drone, 0).setScale(2.2).setFlipX(true);
    drone.play('drone-hover');
    this.tweens.add({
      targets: drone,
      y: 288,
      duration: 640,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const fragL = this.add.image(centerX - 132, 286, TEX.fragment).setScale(1.7);
    const fragR = this.add.image(centerX + 138, 286, TEX.fragment).setScale(1.7);
    this.tweens.add({
      targets: [fragL, fragR],
      y: 274,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const prompt = this.add
      .text(centerX, 384, 'Press ENTER or tap to start', {
        fontFamily: GAME.FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setShadow(0, 3, '#00000066', 6);

    this.tweens.add({
      targets: prompt,
      alpha: 0.55,
      duration: 750,
      yoyo: true,
      repeat: -1,
    });

    this.add
      .text(
        centerX,
        438,
        'A/D move   SPACE jump/wall-jump   SHIFT/X dash   H hint   M mute   ~ tuning',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#dbe7ff',
        },
      )
      .setOrigin(0.5);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 28, 'Decode December Edition   ·   Press R twice to reset save', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5);

    this.input.keyboard?.on('keydown-ENTER', () => this.play());
    this.input.keyboard?.on('keydown-SPACE', () => this.play());
    this.input.once('pointerdown', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
  }

  private play(): void {
    audio.unlock();
    audio.play('ui');
    audio.startBgm();
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        if (!this.footer.active) return;
        this.resetArmed = false;
        this.footer
          .setText('Decode December Edition   ·   Press R twice to reset save')
          .setColor('#9fb4cc');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor('#b7f0c8');
  }
}
