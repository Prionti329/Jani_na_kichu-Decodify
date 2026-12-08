import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface LaserGateOptions {
  channel?: string;
  heightTiles?: number;
}

/**
 * Solid energy barrier linked to a CipherSwitch via `channel`.
 * Blocks player movement until decoded open.
 */
export class LaserGate extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  opened = false;

  constructor(scene: GameScene, x: number, y: number, options: LaserGateOptions = {}) {
    super(scene, x, y, TEX.laserGate);
    this.channel = options.channel ?? 'A';
    const tiles = Math.max(1, options.heightTiles ?? 3);

    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.displayHeight = tiles * GAME.TILE_SIZE;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.platforms);
    this.body.setSize(16, tiles * GAME.TILE_SIZE);
    this.body.setOffset(8, -(tiles - 1) * GAME.TILE_SIZE);
    this.body.updateFromGameObject();
    scene.groups.gates.add(this);

    scene.tweens.add({
      targets: this,
      alpha: 0.72,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  open(): void {
    if (this.opened) return;
    this.opened = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scaleX: 0.1,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeIn',
      onComplete: () => this.destroy(),
    });
  }
}
