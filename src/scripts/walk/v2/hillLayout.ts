/*
  Pure, anchor-driven layout for Dalt de la Vila (hillLife.ts + strays.ts) in /walk?v2.
  Zero Three.js imports so node --test can run directly.
*/
import type { HillLayout } from '../hillLife';
import type { StraySpot } from '../strays';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';
import { sampleFloorV2 } from './worldPhysics.ts';

export function hillLayoutV2(map: TownMapV2): HillLayout {
  const dist = map.districts.find((d) => d.id === 'hill');
  const terrace = dist?.surfaces.find((s) => s.id === 'hill-terrace');
  const square = dist?.surfaces.find((s) => s.id === 'hill-square');
  const pip = dist?.surfaces.find((s) => s.id === 'pipica3');

  const midY = terrace?.elevation ?? 5.2;
  const topY = square?.elevation ?? 10.4;

  const church = findAnchorV2(map, 'church');
  const mirador = findAnchorV2(map, 'mirador') ?? { x: -66, z: 398 };
  const home = findAnchorV2(map, 'home') ?? { x: -130, z: 416 };
  const trip = findAnchorV2(map, 'school-trip') ?? { x: -80, z: 350 };
  const senglars = findAnchorV2(map, 'senglars') ?? { x: -98, z: 324 };

  const bellX = Number(church?.meta?.belltowerX ?? -80);
  const bellZ = Number(church?.meta?.belltowerZ ?? 424);
  const tripOffset = { dx: trip.x - 7.5, dz: trip.z - 200.2 };
  const senglarsOffset = { dx: senglars.x, dz: senglars.z - 186 };

  return {
    midY,
    topY,
    bellYOffset: 16,
    center: { x: -92, z: 370 },
    guide: { x: trip.x + 8, z: trip.z },
    caretaker: { x: (church?.x ?? -95) + 8, z: (church?.z ?? 422) - 4 },
    miradorLocal: { x: mirador.x + 2, z: mirador.z },
    squareLocal: { x: mirador.x - 4, z: mirador.z + 8 },
    bellPos: { x: bellX, z: bellZ },
    bellPivotPos: { x: bellX, z: bellZ },
    pigeonSpots: [[-98, 416], [-95, 415], [-92, 416.5], [-89, 415.5]],
    pipica: pip ? { x0: pip.x0, x1: pip.x1, z0: pip.z0, z1: pip.z1 } : { x0: -132, x1: -110, z0: 340, z1: 360 },
    mirador: { x0: mirador.x - 8, x1: mirador.x + 10, z0: mirador.z - 4, z1: mirador.z + 6 },
    home: { x: home.x, z: home.z },
    portal: { x: church?.x ?? -95, z: (church?.z ?? 422) - 2 },
    tripOffset,
    senglarsOffset,
    senglarsFloor: (lx: number, lz: number) => sampleFloorV2(map, lx + senglarsOffset.dx, lz + senglarsOffset.dz, 6),
  };
}

export function straySpotsV2(): StraySpot[] {
  return [
    { x: -86, z: 298, color: 0xd98a3a, heading: -Math.PI / 2 },
    { x: -104, z: 348, color: 0x2b2a2e, heading: Math.PI },
    { x: -60, z: 400, color: 0xe8e4dc, heading: -Math.PI / 2 },
    { x: -118, z: 424, color: 0x8d8a86, heading: 0 },
  ];
}
