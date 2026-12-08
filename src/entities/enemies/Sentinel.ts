import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Armored Charger Sentinel: patrols platforms, telegraphs with an amber flash
 * when spotting the player on its horizontal plane, then charges rapidly.
 */
export class Sentinel extends Enemy {
  private dir = -1;
  private mode: 'patrol' | 'windup' | 'charge' = 'patrol';
  private modeUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.sentinel, 0);
    this.body.setSize(24, 26);
    this.body.setOffset(4, 6);
    this.speed = 55;
    this.points = 200;
    this.play('sentinel-walk');
    scene.groups.enemies.add(this);
  }

  protected tick(time: number): void {
    const game = this.scene as GameScene;
    const level = game.level;
    const player = game.player;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    // Ledge safety check so Sentinel doesn't blindly walk off cliffs.
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 5);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) {
        this.dir *= -1;
        if (this.mode === 'charge') this.mode = 'patrol';
      }
    }

    if (this.mode === 'patrol') {
      this.clearTint();
      this.setVelocityX(this.dir * this.speed);

      if (player && !player.dead) {
        const dx = player.x - this.x;
        const dy = Math.abs(player.y - this.y);
        if (Math.abs(dx) < 190 && dy < 44) {
          this.dir = dx >= 0 ? 1 : -1;
          this.mode = 'windup';
          this.modeUntil = time + 320;
          this.setTint(0xffd166);
          this.setVelocityX(0);
        }
      }
    } else if (this.mode === 'windup') {
      this.setVelocityX(0);
      if (time >= this.modeUntil) {
        this.mode = 'charge';
        this.modeUntil = time + 850;
        this.setTint(0xff6b6b);
      }
    } else {
      this.setVelocityX(this.dir * 185);
      if (time >= this.modeUntil) {
        this.mode = 'patrol';
        this.clearTint();
      }
    }

    this.setFlipX(this.dir > 0);
  }
}
