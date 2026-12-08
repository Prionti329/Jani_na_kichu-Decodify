import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { Button } from '@/ui/Button';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private assistText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.76)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(GAME.WIDTH / 2, 108, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '50px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 198, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, GAME.WIDTH / 2, 254, 'Restart level', { onClick: () => this.restart() });
    new Button(this, GAME.WIDTH / 2, 310, audio.isMuted ? 'Audio: Muted (M)' : 'Audio: On (M)', {
      onClick: () => {
        audio.toggleMute();
        this.scene.restart({ levelId: this.levelId });
      },
    });
    new Button(
      this,
      GAME.WIDTH / 2,
      366,
      gameState.assistMode ? 'Assist Mode: ON (∞ Lives)' : 'Assist Mode: OFF',
      {
        onClick: () => {
          gameState.toggleAssistMode();
          this.scene.restart({ levelId: this.levelId });
        },
      },
    );
    new Button(this, GAME.WIDTH / 2, 422, 'Quit to level select', {
      onClick: () => this.quit(),
    });

    this.assistText = this.add
      .text(GAME.WIDTH / 2, 474, 'ESC / P resume   R restart   M mute   Q quit', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);
    void this.assistText;

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-M', () => {
      audio.toggleMute();
      this.scene.restart({ levelId: this.levelId });
    });
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
  }

  private resume(): void {
    audio.setBgmDucked(false);
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    audio.setBgmDucked(false);
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    audio.setBgmDucked(false);
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
