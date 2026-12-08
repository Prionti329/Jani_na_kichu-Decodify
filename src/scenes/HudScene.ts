import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';

function formatClock(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
}

/**
 * Heads-up display, running as a parallel scene above the game.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private fragmentsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private dashText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private aiBadge!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 56, 0x0b1220, 0.62)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(26, 28, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(44, 28, '', { fontFamily: GAME.FONT, fontSize: '17px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add.image(102, 28, TEX.fragment).setScale(0.85).setScrollFactor(0).setDepth(DEPTH.hud);

    this.fragmentsText = this.add
      .text(118, 28, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#7ef2d0' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(184, 28, '', { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 10, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.timerText = this.add
      .text(GAME.WIDTH / 2, 33, '00:00.0', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);

    this.dashText = this.add
      .text(GAME.WIDTH - 210, 28, '⚡ DASH READY', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#00e5c3',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 318, 28, '[H] HINT', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffe9a8',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.livesText = this.add
      .text(GAME.WIDTH - 96, 28, '', { fontFamily: GAME.FONT, fontSize: '19px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.muteBtn = this.add
      .text(GAME.WIDTH - 62, 28, audio.isMuted ? '🔇' : '🔊', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => audio.toggleMute());

    this.add
      .text(GAME.WIDTH - 26, 28, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.aiBadge = this.add
      .text(GAME.WIDTH - 14, 64, '', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#9fb4cc',
        backgroundColor: '#0b1220aa',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.toast = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 74, '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: '#0b1220d8',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('fragments:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('dash:changed', ({ ready }) => {
        this.dashText.setText(ready ? '⚡ DASH READY' : '⚡ CHARGING');
        this.dashText.setColor(ready ? '#00e5c3' : '#7d8ea6');
      }),
      bus.on('audio:muted', ({ muted }) => {
        this.muteBtn.setText(muted ? '🔇' : '🔊');
      }),
      bus.on('ai:status', ({ status, detail }) => {
        if (!detail) return;
        this.aiBadge.setText(`AI: ${detail}`);
        this.aiBadge.setColor(status === 'online' ? '#7ef2d0' : '#9fb4cc');
        this.aiBadge.setAlpha(0.9);
      }),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(350, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(): void {
    this.timerText.setText(formatClock(gameState.levelElapsedMs));
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.fragmentsText.setText(
      `${gameState.levelFragments}/${Math.max(0, gameState.totalLevelFragments)}`,
    );
    this.scoreText.setText(`SCORE ${gameState.score}`);
    if (gameState.assistMode) {
      this.livesText.setText('∞ ASSIST');
      this.livesText.setColor('#7ef2d0');
    } else {
      const filled = '♥'.repeat(gameState.lives);
      const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
      this.livesText.setText(filled + empty);
      this.livesText.setColor('#ff8ba5');
    }
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4000, () => {
          if (!this.toast.active) return;
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    audio.setBgmDucked(true);
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
