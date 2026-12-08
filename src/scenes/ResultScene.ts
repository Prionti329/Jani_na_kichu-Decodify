import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel, nextLevel, WORLDS } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { RunResult } from '@/types';
import { Button } from '@/ui/Button';

/** End-of-level / game-over screen with speedrun stats and rank badge. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const campaignClear = complete && !next && !data.isAiLevel;
    const best = save.bestFor(data.levelId);

    this.add
      .rectangle(
        0,
        0,
        GAME.WIDTH,
        GAME.HEIGHT,
        campaignClear ? 0x0d2129 : complete ? 0x0e221b : 0x26141a,
        0.94,
      )
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(
        GAME.WIDTH / 2,
        82,
        campaignClear ? 'CAMPAIGN DECODED!' : complete ? 'STAGE DECODED' : 'GAME OVER',
        {
          fontFamily: GAME.FONT,
          fontSize: campaignClear ? '46px' : '50px',
          fontStyle: 'bold',
          color: campaignClear ? '#ffd166' : complete ? '#b7f0c8' : '#ffb4b4',
          stroke: '#0b1220',
          strokeThickness: 8,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (campaignClear) {
      const all = WORLDS.flatMap((w) => w.levels);
      const totalFrags = all.reduce((sum, lvl) => sum + (save.bestFor(lvl.id)?.fragments ?? 0), 0);
      this.add
        .text(
          GAME.WIDTH / 2,
          118,
          `System Restored · ${totalFrags}/${all.length * 3} Campaign Fragments`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#7ef2d0',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);

      [200, 480, 760].forEach((fx, i) => {
        this.time.delayedCall(i * 180, () => {
          if (!this.scene.isActive(SCENES.RESULT)) return;
          const emitter = this.add.particles(fx, 140, TEX.particle, {
            speed: { min: 70, max: 200 },
            angle: { min: 0, max: 360 },
            lifespan: 700,
            gravityY: 220,
            scale: { start: 1, end: 0 },
            tint: [0xffd166, 0x00e5c3, 0xff8ba5],
            emitting: false,
          });
          emitter.setDepth(DEPTH.effects);
          emitter.explode(16);
          this.time.delayedCall(900, () => emitter.destroy());
        });
      });
    }

    this.add
      .text(GAME.WIDTH / 2, campaignClear ? 142 : 136, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (complete && data.grade) {
      this.add
        .text(GAME.WIDTH / 2, 174, `RANK  ${data.grade}`, {
          fontFamily: GAME.MONO,
          fontSize: '22px',
          fontStyle: 'bold',
          color: data.grade === 'S' ? '#ffd166' : '#7ef2d0',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const timeSec = data.elapsedMs !== undefined ? `${(data.elapsedMs / 1000).toFixed(1)}s` : '--';
    const fragText = `${data.fragments ?? 0}/${data.totalFragments ?? 3}`;

    const lines = complete
      ? [
          `Coins collected     ${data.coins}`,
          `Data Fragments      ${fragText}`,
          `Clear Time          ${timeSec}`,
          `Score               ${data.score}`,
          `Lives remaining     ${data.lives}`,
        ]
      : [
          `Coins collected     ${data.coins}`,
          `Data Fragments      ${fragText}`,
          `Score               ${data.score}`,
        ];

    this.add
      .text(GAME.WIDTH / 2, 208, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#dbe7ff',
        align: 'center',
        lineSpacing: 7,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && best && !data.isAiLevel) {
      this.add
        .text(
          GAME.WIDTH / 2,
          334,
          `Personal best: ${best.coins} coins · ◆${best.fragments ?? 0}/3 · ${best.score} pts`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next && !data.isAiLevel) {
      new Button(this, GAME.WIDTH / 2, 396, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, 454, 'Retry this level', { onClick: () => this.retry() });
    } else {
      new Button(this, GAME.WIDTH / 2, 396, complete ? 'Back to level select' : 'Try again', {
        primary: !complete,
        onClick: () => (complete ? this.toSelect() : this.retry()),
      });
      new Button(this, GAME.WIDTH / 2, 454, 'Level select', { onClick: () => this.toSelect() });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 22,
        complete && next && !data.isAiLevel
          ? 'ENTER  next      R  retry      ESC  level select'
          : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next && !data.isAiLevel) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
