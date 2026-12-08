import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The exit beacon. Anchored at its bottom so it always stands on the floor,
 * with a pulsing vertical beacon aura so players can spot it from afar.
 */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private aura: Phaser.GameObjects.Rectangle;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.aura = scene.add
      .rectangle(x, this.y - 48, 22, 110, 0xffd166, 0.14)
      .setDepth(DEPTH.items - 1);

    scene.tweens.add({
      targets: this,
      scaleX: 1.05,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    scene.tweens.add({
      targets: this.aura,
      alpha: 0.28,
      scaleX: 1.4,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => this.aura.destroy());
  }
}
