import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Player } from '@/entities/Player';
import { input } from '@/systems/InputManager';
import type { GameScene } from '@/scenes/GameScene';

export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/**
 * CipherRunner: Decodify's upgraded hero controller.
 *
 * Adds:
 *   - Mid-air Double Jump with cyan pulse ring
 *   - Wall Slide & Wall Jump off vertical surfaces
 *   - Phase Dash (Shift / X / K / Touch ⚡) with afterimage trail + cooldown HUD
 *   - Squash-and-stretch + dust puffs on jump and landing
 */
export class CipherRunner extends Player {
  private airJumps = 1;
  private dashUntil = 0;
  private dashReadyAt = 0;
  private dashDir = 1;
  private nextGhostAt = 0;
  private nextSlideSparkAt = 0;
  private lastDashReady = true;
  private wallDir = 0;
  private wallCoyoteUntil = 0;

  get isDashing(): boolean {
    return this.scene.time.now < this.dashUntil;
  }

  /** Instantly refills both Phase Dash and Double Jump (used by Dash Crystals). */
  override refillMobility(): void {
    this.airJumps = 1;
    this.dashReadyAt = 0;
    this.lastDashReady = true;
    this.spawnPulseRing(0x38bdf8, 24);
    bus.emit('dash:changed', { ready: true, cooldownPct: 1 });
  }

  override resetForRespawn(x: number, y: number, time: number): void {
    super.resetForRespawn(x, y, time);
    this.airJumps = 1;
    this.dashUntil = 0;
    this.dashReadyAt = 0;
    this.wallDir = 0;
    this.wallCoyoteUntil = 0;
    this.setScale(1, 1);
    this.spawnPulseRing(0x00e5c3, 28);
    bus.emit('dash:changed', { ready: true, cooldownPct: 1 });
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const onGround = this.body.blocked.down;
    if (onGround) {
      this.airJumps = 1;
      this.wallDir = 0;
    } else {
      if (this.body.blocked.left && input.left) {
        this.wallDir = -1;
        this.wallCoyoteUntil = time + 120;
      } else if (this.body.blocked.right && input.right) {
        this.wallDir = 1;
        this.wallCoyoteUntil = time + 120;
      }
    }

    if (input.consumeDash() && time >= this.dashReadyAt && time >= this.dashUntil) {
      this.startDash(time);
    }

    const ready = time >= this.dashReadyAt;
    const remaining = Math.max(0, this.dashReadyAt - time);
    const pct = ready ? 1 : 1 - remaining / Math.max(1, TUNING.dashCooldownMs);
    if (!ready || !this.lastDashReady) {
      bus.emit('dash:changed', { ready, cooldownPct: pct });
    }
    this.lastDashReady = ready;

    super.update(time, delta);

    // Wall slide friction when pressing into a wall while falling.
    if (!onGround && !this.isDashing && this.body.velocity.y > 145) {
      const pressingWall =
        (this.body.blocked.left && input.left) || (this.body.blocked.right && input.right);
      if (pressingWall) {
        this.body.setVelocityY(145);
        if (time >= this.nextSlideSparkAt) {
          this.nextSlideSparkAt = time + 75;
          this.spawnDust(2, 0x9fb4cc);
        }
      }
    }
  }

  protected override isMovementOverridden(time: number): boolean {
    if (time < this.dashUntil) {
      this.body.setAllowGravity(false);
      this.body.setVelocity(this.dashDir * TUNING.dashSpeed, 0);
      if (time >= this.nextGhostAt) {
        this.nextGhostAt = time + 32;
        this.spawnAfterimage();
      }
      return true;
    }

    if (!this.body.allowGravity) {
      this.body.setAllowGravity(true);
      this.body.setVelocityX(this.dashDir * TUNING.maxRun * 0.85);
      this.clearTint();
    }
    return false;
  }

  protected override onGroundJump(): void {
    audio.play('jump');
    this.squash(0.84, 1.18);
    this.spawnDust(6, 0xffe9a8);
  }

  protected override tryAirJump(): boolean {
    const now = this.scene.time.now;
    // Wall Jump takes priority when clinging to or just leaving a wall.
    if (this.wallDir !== 0 && now <= this.wallCoyoteUntil) {
      const kickDir = -this.wallDir;
      this.wallDir = 0;
      this.wallCoyoteUntil = 0;
      this.facing = kickDir;
      this.setFlipX(kickDir < 0);
      this.body.setVelocity(kickDir * TUNING.maxRun * 1.08, -TUNING.jumpVelocity * 0.92);
      audio.play('jump');
      this.squash(0.82, 1.2);
      this.spawnPulseRing(0xffe9a8, 18);
      this.spawnDust(6, 0xffe9a8);
      return true;
    }

    if (this.airJumps <= 0) return false;
    this.airJumps -= 1;
    this.body.setVelocityY(-TUNING.airJumpVelocity);
    audio.play('airJump');
    this.squash(0.84, 1.18);
    this.spawnPulseRing(0x00e5c3, 20);
    this.spawnDust(8, 0x00e5c3);
    return true;
  }

  protected override onLanded(): void {
    this.squash(1.2, 0.82);
    this.spawnDust(5, 0xdbe7ff);
  }

  private startDash(time: number): void {
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.dashDir = dir !== 0 ? dir : this.facing;
    this.facing = this.dashDir;
    this.setFlipX(this.dashDir < 0);

    this.dashUntil = time + TUNING.dashMs;
    this.dashReadyAt = time + TUNING.dashCooldownMs;
    this.nextGhostAt = 0;
    this.grantInvulnerability(TUNING.dashMs + 60, time);
    this.setTint(0x7ef2d0);
    audio.play('dash');
    this.squash(1.28, 0.78);
    this.spawnPulseRing(0x00e5c3, 22);
    this.spawnDust(7, 0x00e5c3);
    bus.emit('dash:changed', { ready: false, cooldownPct: 0 });
  }

  private squash(sx: number, sy: number): void {
    this.scene.tweens.killTweensOf(this);
    this.setScale(sx, sy);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      duration: 130,
      ease: 'Quad.easeOut',
    });
  }

  private spawnPulseRing(color: number, endRadius: number): void {
    const ring = this.scene.add
      .circle(this.x, this.y + 4, 6)
      .setStrokeStyle(2, color, 0.9)
      .setDepth(DEPTH.effects);

    this.scene.tweens.add({
      targets: ring,
      radius: endRadius,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private spawnAfterimage(): void {
    const ghost = this.scene.add
      .sprite(this.x, this.y, this.spec.texture, this.frame.name)
      .setFlipX(this.flipX)
      .setTint(0x00e5c3)
      .setAlpha(0.55)
      .setDepth(DEPTH.player - 1);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 0.9,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnDust(quantity: number, tint: number): void {
    const emitter = this.scene.add.particles(this.x, this.y + 12, TEX.particle, {
      speed: { min: 25, max: 95 },
      angle: { min: 195, max: 345 },
      lifespan: 260,
      scale: { start: 0.75, end: 0 },
      alpha: { start: 0.85, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.scene.time.delayedCall(320, () => emitter.destroy());
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new CipherRunner(scene, x, y, PLAYER_SPEC);
}
