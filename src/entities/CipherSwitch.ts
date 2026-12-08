import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface CipherSwitchOptions {
  channel?: string;
}

/**
 * Interactive Cipher Terminal. Overlapping it decodes all LaserGates sharing
 * the same `channel` id.
 */
export class CipherSwitch extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  activated = false;

  constructor(scene: GameScene, x: number, y: number, options: CipherSwitchOptions = {}) {
    super(scene, x, y, TEX.cipherSwitch, 0);
    this.channel = options.channel ?? 'A';

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items - 1);
    this.body.setSize(24, 26);
    this.body.setOffset(4, 6);
    scene.groups.switches.add(this);
  }

  trigger(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setFrame(1);
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.8,
      duration: 90,
      yoyo: true,
    });
    return true;
  }
}
