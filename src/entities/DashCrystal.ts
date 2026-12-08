import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Floating Dash Crystal: touching it mid-air immediately refills Double Jump
 * and Phase Dash cooldown, then respawns 2.5 seconds later for aerial chains.
 */
export class DashCrystal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  private ready = true;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.dashCrystal);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items);
    scene.groups.dashCrystals.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(20, 20);
    this.body.setOffset(2, 2);

    scene.tweens.add({
      targets: this,
      y: y - 4,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  consume(): boolean {
    if (!this.ready) return false;
    this.ready = false;
    this.body.enable = false;
    this.setAlpha(0.2);
    this.setScale(0.7);

    this.scene.time.delayedCall(2500, () => {
      if (!this.active) return;
      this.ready = true;
      this.body.enable = true;
      this.scene.tweens.add({
        targets: this,
        alpha: 1,
        scale: 1,
        duration: 200,
        ease: 'Back.easeOut',
      });
    });

    return true;
  }
}
