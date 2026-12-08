import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
    dark: false,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
    dark: true,
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
    dark: true,
  },
  skyline: {
    sky: 0x1e223d,
    hillFar: 0x343866,
    hillNear: 0x4b4376,
    cloud: 0xffb38a,
    accent: 0xff9e64,
    dark: true,
  },
  cyber: {
    sky: 0x0b1021,
    hillFar: 0x15223d,
    hillNear: 0x1f3356,
    cloud: 0x2d4e78,
    accent: 0x00e5c3,
    dark: true,
  },
  aurora: {
    sky: 0x0b1c2c,
    hillFar: 0x16384a,
    hillNear: 0x1e4d63,
    cloud: 0x64dfdf,
    accent: 0x64dfdf,
    dark: true,
  },
  reactor: {
    sky: 0x1b0b16,
    hillFar: 0x361526,
    hillNear: 0x4d1d31,
    cloud: 0xff7b54,
    accent: 0xff7b54,
    dark: true,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}

export interface TileTextureSet {
  top: string;
  body: string;
  oneway: string;
}

/** Returns biome-matched tile texture keys for a given level theme. */
export function tileKeysForTheme(name?: string): TileTextureSet {
  switch (name) {
    case 'cave':
      return { top: 'tile-cave-top', body: 'tile-cave-body', oneway: 'tile-oneway-stone' };
    case 'skyline':
    case 'cyber':
      return { top: 'tile-cyber-top', body: 'tile-cyber-body', oneway: 'tile-oneway-cyber' };
    case 'aurora':
      return { top: 'tile-aurora-top', body: 'tile-aurora-body', oneway: 'tile-oneway-aurora' };
    case 'reactor':
      return { top: 'tile-reactor-top', body: 'tile-reactor-body', oneway: 'tile-oneway-reactor' };
    default:
      return { top: 'tile-grass', body: 'tile-dirt', oneway: 'tile-oneway' };
  }
}
