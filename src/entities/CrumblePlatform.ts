import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Glitch Bridge: solid from above, shakes and vanishes 650 ms after being
 * stepped on, then phases back in 2.2 s later.
 */
export class CrumblePlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  private phase: 'solid' | 'shaking' | 'gone' = 'solid';
  private homeX: number;
  private homeY: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.crumble);
    this.homeX = x;
    this.homeY = y;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.platforms);
    scene.groups.crumbles.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(32, 16);
    this.body.setOffset(0, 4);
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;
  }

  steppedOn(): void {
    if (this.phase !== 'solid') return;
    this.phase = 'shaking';
    this.setTint(0xff9f43);

    this.scene.tweens.add({
      targets: this,
      x: this.homeX + 2,
      duration: 55,
      yoyo: true,
      repeat: 10,
    });

    // Flake off warning sparks while shaking.
    const sparks = this.scene.add.particles(this.homeX, this.homeY + 4, TEX.particle, {
      speed: { min: 15, max: 55 },
      angle: { min: 50, max: 130 },
      lifespan: 340,
      gravityY: 300,
      scale: { start: 0.65, end: 0 },
      tint: 0xff9f43,
      frequency: 90,
    });
    sparks.setDepth(DEPTH.effects);
    this.scene.time.delayedCall(620, () => sparks.destroy());

    this.scene.time.delayedCall(650, () => {
      if (!this.active) return;
      this.phase = 'gone';
      this.body.enable = false;
      this.scene.tweens.killTweensOf(this);
      this.setPosition(this.homeX, this.homeY);

      this.scene.tweens.add({
        targets: this,
        alpha: 0.14,
        scaleY: 0.4,
        duration: 140,
      });

      this.scene.time.delayedCall(2200, () => {
        if (!this.active) return;
        this.phase = 'solid';
        this.clearTint();
        this.body.enable = true;
        this.scene.tweens.add({
          targets: this,
          alpha: 1,
          scaleY: 1,
          duration: 180,
          ease: 'Back.easeOut',
        });
      });
    });
  }
}
