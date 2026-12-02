/*
  Pure, anchor-driven layout definitions for /walk?v2 seafront set pieces and chases:
  El Dimoni Gegant, Rambla Tabalers, pier gulls (fish bucket), La Neteja, Correfoc,
  and Passeig Marítim cyclists. Zero Three.js imports so node --test can run directly.
*/
import type { DimoniLayout } from '../dimoniLogic';
import type { TabalersLayout } from '../tabalersLogic';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';

export interface SeafrontEventsLayoutV2 {
  dimoni: DimoniLayout;
  tabalers: TabalersLayout;
  fishBucket: {
    pos: { x: number; z: number };
    diveBounds: { x0: number; x1: number; z0: number; z1: number };
    safeBoardwalkZ: { z0: number; z1: number; humanZ: number };
    beacon: { x0: number; x1: number; z: number };
  };
  sweeper: {
    x: number;
    z0: number;
    z1: number;
    safeRamblaZ: number;
    safeSideX: number;
    sideStreetZs: number[];
    beacon: { x: number; z: number };
  };
  correfoc: {
    x0: number;
    x1: number;
    z: number;
    safeCut: { halfW: number; maxZ: number };
    beacon: { x: number; z: number };
    ringBounds: { x0: number; x1: number; z0: number; z1: number };
  };
  bikeLane: {
    xMin: number;
    xMax: number;
    zPos: number;
    zNeg: number;
  };
}

export function dimoniLayoutV2(map: TownMapV2): DimoniLayout {
  const a = findAnchorV2(map, 'dimoni');
  const x = a?.x ?? 34;
  const z = a?.z ?? -71;
  return {
    pos: { x, z },
    fleeZ: -31,
    fleeDist: 52,
    cinderBounds: { x0: -10, x1: 80, z0: -83, z1: -37 },
    drySandZ: -84,
    shoreBeacon: { x0: -10, x1: 80, z: -86 },
  };
}

export function tabalersLayoutV2(map: TownMapV2): TabalersLayout {
  const a = findAnchorV2(map, 'tabalers');
  const startX = a?.x ?? -26;
  const z = a?.z ?? 54;
  const x0 = Number(a?.meta?.x0 ?? -90);
  const x1 = Number(a?.meta?.x1 ?? 44);
  return { z, x0, x1, startX, visMinZ: 26 };
}

export function seafrontEventsLayoutV2(map: TownMapV2): SeafrontEventsLayoutV2 {
  const fb = findAnchorV2(map, 'fish-bucket');
  const sw = findAnchorV2(map, 'sweeper');
  const cf = findAnchorV2(map, 'correfoc');
  return {
    dimoni: dimoniLayoutV2(map),
    tabalers: tabalersLayoutV2(map),
    fishBucket: {
      pos: { x: fb?.x ?? 290, z: fb?.z ?? -38 },
      diveBounds: { x0: -150, x1: 395, z0: -83, z1: -26 },
      safeBoardwalkZ: { z0: -33, z1: -22, humanZ: -35 },
      beacon: { x0: -140, x1: 390, z: -30 },
    },
    sweeper: {
      x: sw?.x ?? 0,
      z0: Number(sw?.meta?.z0 ?? 78),
      z1: Number(sw?.meta?.z1 ?? 160),
      safeRamblaZ: 72,
      safeSideX: 9.5,
      sideStreetZs: [102, 136],
      beacon: { x: sw?.x ?? 0, z: 70 },
    },
    correfoc: {
      x0: cf?.x ?? 110,
      x1: Number(cf?.meta?.x1 ?? -6),
      z: cf?.z ?? 58,
      safeCut: { halfW: 4.5, maxZ: 34 },
      beacon: { x: 0, z: 32 },
      ringBounds: { x0: -100, x1: 120, z0: 44, z1: 68 },
    },
    bikeLane: {
      xMin: -150,
      xMax: 260,
      zPos: -9.6,
      zNeg: -10.8,
    },
  };
}
