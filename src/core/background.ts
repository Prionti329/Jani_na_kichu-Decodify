import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

/**
 * Rich parallax backdrop: sky gradient bands, optional stars for dark worlds,
 * sun/moon glow, distant hills/spires, and drifting cloud layers.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  // Subtle horizon glow band pinned to camera.
  const horizon = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background + 1);
  horizon.fillStyle(theme.accent, theme.dark ? 0.12 : 0.08);
  horizon.fillRect(0, GAME.HEIGHT * 0.55, GAME.WIDTH, GAME.HEIGHT * 0.45);
  horizon.fillStyle(theme.hillFar, theme.dark ? 0.16 : 0.12);
  horizon.fillRect(0, GAME.HEIGHT * 0.72, GAME.WIDTH, GAME.HEIGHT * 0.28);

  // Twinkling starfield on dark / dusk / cyber themes.
  if (theme.dark) {
    const stars = scene.add.graphics().setScrollFactor(0.05).setDepth(DEPTH.hills - 3);
    const rand = seededRandom(42);
    const span = widthPx * 0.08 + GAME.WIDTH;
    for (let i = 0; i < 65; i++) {
      const sx = rand() * span;
      const sy = 18 + rand() * (GAME.HEIGHT * 0.62);
      const radius = rand() > 0.75 ? 1.8 : 1.1;
      stars.fillStyle(0xffffff, 0.25 + rand() * 0.55);
      stars.fillCircle(sx, sy, radius);
    }
  }

  // Sun / moon, pinned to the camera.
  const sun = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.hills - 1);
  sun.fillStyle(theme.dark ? theme.accent : 0xffffff, theme.dark ? 0.12 : 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 82);
  sun.fillStyle(0xffffff, theme.dark ? 0.22 : 0.34);
  sun.fillCircle(GAME.WIDTH - 150, 110, 48);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  // Distant signal spires on cyber / skyline themes.
  if (theme.dark && theme.accent !== 0x8f7bd8) {
    const spires = scene.add.graphics().setScrollFactor(0.32).setDepth(DEPTH.hills);
    spires.fillStyle(theme.hillFar, 0.85);
    const rand = seededRandom(19);
    for (let x = 30; x < farWidth + 200; x += 120) {
      const h = 90 + Math.floor(rand() * 140);
      const w = 34 + Math.floor(rand() * 28);
      spires.fillRect(x, GAME.HEIGHT - h, w, h);
      spires.fillStyle(theme.accent, 0.38);
      spires.fillRect(x + 6, GAME.HEIGHT - h + 8, w - 12, 3);
      spires.fillStyle(theme.hillFar, 0.85);
    }
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add.graphics().setScrollFactor(0.45).setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, theme.dark ? 0.32 : 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}
