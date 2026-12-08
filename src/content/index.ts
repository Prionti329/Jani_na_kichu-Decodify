import { registerEntity } from '@/core/Registry';
import { Checkpoint } from '@/entities/Checkpoint';
import { CipherSwitch } from '@/entities/CipherSwitch';
import { Coin } from '@/entities/Coin';
import { CrumblePlatform } from '@/entities/CrumblePlatform';
import { DashCrystal } from '@/entities/DashCrystal';
import { DataFragment } from '@/entities/DataFragment';
import { Goal } from '@/entities/Goal';
import { HeartPickup } from '@/entities/HeartPickup';
import { LaserGate } from '@/entities/LaserGate';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { Drone } from '@/entities/enemies/Drone';
import { Sentinel } from '@/entities/enemies/Sentinel';
import { Walker } from '@/entities/enemies/Walker';

/**
 * Every object in a level JSON is created by a factory registered below.
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ----------------------------------------------------- custom mechanics */

registerEntity('data.fragment', (scene, spec) => new DataFragment(scene, spec.x, spec.y));

registerEntity('pickup.heart', (scene, spec) => new HeartPickup(scene, spec.x, spec.y));

registerEntity('pickup.dashCrystal', (scene, spec) => new DashCrystal(scene, spec.x, spec.y));

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity(
  'platform.crumble',
  (scene, spec) => new CrumblePlatform(scene, spec.x, spec.y),
);

registerEntity('puzzle.switch', (scene, spec) => {
  return new CipherSwitch(scene, spec.x, spec.y, {
    channel: typeof spec.channel === 'string' ? spec.channel : 'A',
  });
});

registerEntity('puzzle.gate', (scene, spec) => {
  return new LaserGate(scene, spec.x, spec.y, {
    channel: typeof spec.channel === 'string' ? spec.channel : 'A',
    heightTiles: typeof spec.heightTiles === 'number' ? spec.heightTiles : 3,
  });
});

registerEntity('enemy.drone', (scene, spec) => {
  return new Drone(scene, spec.x, spec.y, {
    dx: typeof spec.dx === 'number' ? spec.dx : 4,
    dy: typeof spec.dy === 'number' ? spec.dy : 0,
    speed: typeof spec.speed === 'number' ? spec.speed : 75,
  });
});

registerEntity('enemy.sentinel', (scene, spec) => new Sentinel(scene, spec.x, spec.y));

registerEntity('npc.wren', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Wren'),
    lines: Array.isArray(spec.lines)
      ? spec.lines.map(String)
      : ['I mapped these tunnels.', 'Press Shift or X to Phase Dash across wide gaps.'],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  }).setTint(0xffc48a);
});

registerEntity('npc.byte', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Byte'),
    lines: Array.isArray(spec.lines)
      ? spec.lines.map(String)
      : ['Laser gates lock down the grid.', 'Find the Cipher Terminal on the same channel!'],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  }).setTint(0x7ef2d0);
});
