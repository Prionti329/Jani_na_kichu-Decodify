import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface DroneOptions {
  dx?: number;
  dy?: number;
  speed?: number;
}

/**
 * Hovering Pulse Drone: floats in a smooth back-and-forth patrol path without
 * gravity, guarding aerial gaps. Stompable from above for 150 points.
 */
export class Drone extends Enemy {
  private homeX: number;
  private homeY: number;
  private rangeX: number;
  private rangeY: number;
  private hoverPhase = 0;

  constructor(scene: GameScene, x: number, y: number, options: DroneOptions = {}) {
    super(scene, x, y, TEX.drone, 0);
    this.homeX = x;
    this.homeY = y;
    this.rangeX = (options.dx ?? 4) * GAME.TILE_SIZE;
    this.rangeY = (options.dy ?? 0) * GAME.TILE_SIZE;
    this.speed = Math.max(20, options.speed ?? 75);
    this.points = 150;

    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(24, 20);
    this.body.setOffset(4, 6);
    this.play('drone-hover');
  }

  protected tick(_time: number, delta: number): void {
    const dist = Math.hypot(this.rangeX, this.rangeY);
    const omega = dist > 1 ? this.speed / dist : 1.5;
    this.hoverPhase += (delta / 1000) * omega * 2;

    const factor = (1 - Math.cos(this.hoverPhase)) * 0.5;
    const nextX = this.homeX + this.rangeX * factor;
    const nextY = this.homeY + this.rangeY * factor + Math.sin(this.hoverPhase * 2.2) * 4;

    this.setFlipX(nextX > this.x);
    this.setPosition(nextX, nextY);
    this.body.updateFromGameObject();
  }
}
