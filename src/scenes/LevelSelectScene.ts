import Phaser from 'phaser';
import { generateAiOrFallbackLevel } from '@/ai/cipherAi';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { registerLevel, WORLDS, type World } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { LevelDef } from '@/types';
import { Button } from '@/ui/Button';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

function formatBestTime(ms?: number): string {
  if (!ms) return '';
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Level select: multi-world grid with fragment/grade/time tracking,
 * preserved `U` judge unlock-all shortcut, and AI Cipher Lab launcher.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private aiStatusLabel!: Phaser.GameObjects.Text;
  private generatingAi = false;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.generatingAi = false;

    const theme = resolveTheme('dusk');
    createBackground(this, theme, GAME.WIDTH);

    this.add
      .text(GAME.WIDTH / 2, 36, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    const all = WORLDS.flatMap((w) => w.levels);
    const totalFrags = all.reduce((sum, lvl) => sum + (save.bestFor(lvl.id)?.fragments ?? 0), 0);
    const maxFrags = all.length * 3;
    const totalScore = all.reduce((sum, lvl) => sum + (save.bestFor(lvl.id)?.score ?? 0), 0);

    this.add
      .text(
        GAME.WIDTH / 2,
        74,
        `Campaign: ◆ ${totalFrags}/${maxFrags} Fragments  ·  ${totalScore} Total Pts  ·  Press U to unlock all`,
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#e6f0ff',
        },
      )
      .setOrigin(0.5);

    WORLDS.forEach((world, worldIndex) => {
      const titleY = 114 + worldIndex * 168;
      this.add
        .text(GAME.WIDTH / 2, titleY, world.name, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#ffe9a8',
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, titleY + 80);
      });
    });

    new Button(this, GAME.WIDTH / 2, 456, 'AI Cipher Lab  [G]', {
      width: 240,
      height: 38,
      primary: true,
      onClick: () => void this.launchAiStage(),
    });

    this.aiStatusLabel = this.add
      .text(GAME.WIDTH / 2, 484, 'Generates an AI stage (auto-falls back offline)', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 20,
        '← → select   ENTER play   1-9 quick play   G AI lab   U unlock all   ESC back',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-UP', () => this.move(-3));
    this.input.keyboard?.on('keydown-DOWN', () => this.move(3));
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-G', () => void this.launchAiStage());
    this.input.keyboard?.on('keydown-U', () => {
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      audio.play('ui');
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 204;
    const height = 124;
    const gap = 18;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const accentColor = resolveTheme(level.theme).accent;
    const accentBar = this.add
      .rectangle(0, -height / 2 + 3, width - 4, 5, accentColor, unlocked ? 0.95 : 0.3)
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const headerText = best?.grade ? `${level.id}   ·   RANK ${best.grade}` : level.id;
    const number = this.add
      .text(0, -height / 2 + 12, headerText, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: best?.grade === 'S' ? '#ffd166' : '#9fb4cc',
      })
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -16, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 20 },
      })
      .setOrigin(0.5);

    const fragsFound = best?.fragments ?? 0;
    const diamonds = [0, 1, 2].map((idx) =>
      this.add
        .text((idx - 1) * 18, 12, '◆', {
          fontFamily: GAME.FONT,
          fontSize: '14px',
          color: idx < fragsFound ? '#00e5c3' : '#334155',
        })
        .setOrigin(0.5),
    );

    const statLine = best
      ? `${best.coins}c · ${best.score}pts${
          best.bestTimeMs ? ` · ${formatBestTime(best.bestTimeMs)}` : ''
        }`
      : 'not played yet';

    const stats = this.add
      .text(0, 30, statLine, {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#b9c9dd',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 14, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [
      frame,
      accentBar,
      number,
      name,
      ...diamonds,
      stats,
      badge,
    ]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = ((index % this.cards.length) + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    if (this.generatingAi) return;
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      this.cameras.main.shake(120, 0.004);
      return;
    }

    audio.unlock();
    audio.play('ui');
    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }

  private async launchAiStage(): Promise<void> {
    if (this.generatingAi) return;
    this.generatingAi = true;
    audio.unlock();
    audio.play('ui');
    this.aiStatusLabel.setText('Generating Cipher Room (AI / fallback)...').setColor('#ffd166');

    const seed = Date.now() % 100_000;
    const { level, source } = await generateAiOrFallbackLevel(seed);
    if (!this.scene.isActive(SCENES.LEVEL_SELECT)) return;

    registerLevel(level);
    this.aiStatusLabel
      .setText(
        source === 'ai'
          ? 'AI stage validated! Launching...'
          : 'Gateway offline — launching Procedural Cipher Room...',
      )
      .setColor('#7ef2d0');

    gameState.startRun(level.id);
    this.scene.start(SCENES.GAME, { levelId: level.id });
  }
}
