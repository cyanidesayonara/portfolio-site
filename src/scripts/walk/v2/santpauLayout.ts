/*
  Pure, anchor-driven layout for Sant Pau i Prim in /walk?v2.
  Zero Three.js imports so node --test can run directly.
*/
import type { SantPauLayout } from '../santpauLife';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';

export function santpauLayoutV2(map: TownMapV2): SantPauLayout {
  const dist = map.districts.find((d) => d.id === 'santpau');
  const surf = (id: string) => dist?.surfaces.find((s) => s.id === id);

  const pip = surf('pipica8');
  const neighbor = findAnchorV2(map, 'santpau-neighbor') ?? { x: -194, z: 175 };
  const sheet = findAnchorV2(map, 'santpau-sheet') ?? { x: -276, z: 195 };
  const musician = findAnchorV2(map, 'santpau-musician') ?? { x: -222, z: 124 };
  const esmolet = findAnchorV2(map, 'santpau-esmolet') ?? { x: -273.5, z: 96 };

  return {
    groundY: surf('santpau-ground')?.elevation ?? map.manifest.groundY,
    viewRadius: 155,
    center: { x: -238, z: 150 },
    pipica: pip
      ? { x0: pip.x0, x1: pip.x1, z0: pip.z0, z1: pip.z1 }
      : { x0: -258, x1: -238, z0: 108, z1: 126 },
    neighbor: { x: neighbor.x, z: neighbor.z },
    sheetPos: { x: sheet.x, z: sheet.z },
    musician: { x: musician.x, z: musician.z },
    esmolet: { x: esmolet.x, z: esmolet.z },
    bottles: {
      street: { x0: -206, x1: -194, z0: 70, z1: 280, midX: -200 },
      lanes: [-203.0, -201.6, -198.4, -197.0],
      startZ: 220,
      endZ: 76,
      trigger: { z0: 155, z1: 205 },
      beaconZ: 170,
    },
  };
}
