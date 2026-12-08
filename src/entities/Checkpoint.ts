import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Cipher Beacon checkpoint. Bottom-anchored like Goal.
 * Touching it stores the respawn point for the current level run.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  activated = false;
  readonly spawnX: number;
  readonly spawnY: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.checkpoint, 0);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.spawnX = x;
    this.spawnY = this.y - 20;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items - 1);
    this.body.setSize(28, 44);
    this.body.setOffset(2, 4);
    scene.groups.checkpoints.add(this);
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setFrame(1);
    this.scene.tweens.add({
      targets: this,
      scaleY: 1.15,
      scaleX: 1.12,
      duration: 140,
      yoyo: true,
      ease: 'Back.easeOut',
    });
    return true;
  }
}
