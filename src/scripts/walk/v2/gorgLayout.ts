/*
  Pure, anchor-driven layout for Canal i Galeria (Gorg) in /walk?v2.
  Zero Three.js imports so node --test can run directly.
*/
import type { GorgLayout } from '../gorgLife';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';
import { sampleFloorV2 } from './worldPhysics.ts';

export function gorgLayoutV2(map: TownMapV2): GorgLayout {
  const dist = map.districts.find((d) => d.id === 'gorg');
  const surf = (id: string) => dist?.surfaces.find((s) => s.id === id);
  const cross = (id: string) => dist?.crossings.find((c) => c.id === id);

  const pip = surf('pipica5');
  const tramSurf = surf('gorg-tram');
  const bS = cross('gorg-bridge-s');
  const bN = cross('gorg-bridge-n');

  const shopper = findAnchorV2(map, 'gorg-shopper') ?? { x: 462, z: 102 };
  const bag = findAnchorV2(map, 'gorg-bag') ?? { x: 484, z: 55 };
  const baller = findAnchorV2(map, 'gorg-baller') ?? { x: 531, z: 88.5 };
  const hoop = findAnchorV2(map, 'gorg-hoop') ?? { x: 540, z: 101 };
  const commuter = findAnchorV2(map, 'gorg-commuter') ?? { x: 516, z: 68.5 };

  const tramZ = tramSurf ? (tramSurf.z0 + tramSurf.z1) / 2 : 74;
  const tramX0 = tramSurf ? tramSurf.x0 + 12 : 516;
  const tramX1 = tramSurf ? tramSurf.x1 - 12 : 588;

  return {
    groundY: surf('gorg-ground')?.elevation ?? map.manifest.groundY,
    viewRadius: 145,
    center: { x: 504, z: 96 },
    pipica: pip
      ? { x0: pip.x0, x1: pip.x1, z0: pip.z0, z1: pip.z1 }
      : { x0: 506, x1: 528, z0: 44, z1: 62 },
    bridgeS: bS
      ? { x0: bS.x0, x1: bS.x1, z0: bS.z0, z1: bS.z1 }
      : { x0: 472, x1: 496, z0: 50, z1: 60 },
    bridgeN: bN
      ? { x0: bN.x0, x1: bN.x1, z0: bN.z0, z1: bN.z1 }
      : { x0: 472, x1: 496, z0: 110, z1: 120 },
    shopper: { x: shopper.x, z: shopper.z },
    bagPos: { x: bag.x, z: bag.z },
    baller: { x: baller.x, z: baller.z },
    ballPos: { x: hoop.x - 9, z: hoop.z },
    hoopPos: { x: hoop.x, z: hoop.z },
    commuter: { x: commuter.x, z: commuter.z },
    tram: {
      z: tramZ,
      x0: tramX0,
      x1: tramX1,
      stopX: tramX0,
    },
    carts: {
      lanes: [462.5, 465.5, 468.5],
      startZ: 142,
      endZ: 82,
      safeSouthZ: 83,
      safeNorthZ: 144,
      safeEastX: 471.2,
      trigger: { x0: 461, x1: 470.5, z0: 90, z1: 136 },
      bark: { x0: 460.5, x1: 471.5, z0: 84, z1: 142 },
      beaconSouth: { x: 465.5, z: 82.5 },
      beaconEast: { x: 471.5, z: 112 },
    },
    floorY: (x, z) => sampleFloorV2(map, x, z, 2),
  };
}
