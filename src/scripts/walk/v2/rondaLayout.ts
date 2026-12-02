/*
  Pure, anchor-driven layout for Ronda i Parc in /walk?v2.
  Zero Three.js imports so node --test can run directly.
*/
import type { RondaLayout } from '../rondaLife';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';
import { sampleFloorV2 } from './worldPhysics.ts';

export function rondaLayoutV2(map: TownMapV2): RondaLayout {
  const dist = map.districts.find((d) => d.id === 'ronda');
  const surf = (id: string) => dist?.surfaces.find((s) => s.id === id);
  const cross = (id: string) => dist?.crossings.find((c) => c.id === id);

  const trench = surf('ronda-trench');
  const park = surf('ronda-park');
  const pip = surf('pipica6');
  const bridge = cross('pont-vianants');

  const skater = findAnchorV2(map, 'ronda-skater') ?? { x: 513, z: 416 };
  const deck = findAnchorV2(map, 'ronda-deck') ?? { x: 500, z: 366 };
  const timid = findAnchorV2(map, 'ronda-timid') ?? { x: 487, z: 372 };
  const fetcher = findAnchorV2(map, 'ronda-fetcher') ?? { x: 484, z: 446 };
  const ball = findAnchorV2(map, 'ronda-ball') ?? { x: 502, z: 452 };

  return {
    groundY: surf('ronda-ground')?.elevation ?? map.manifest.groundY,
    trenchY: trench?.elevation ?? -4.0,
    viewRadius: 145,
    center: { x: 496, z: 408 },
    trench: trench
      ? { x0: trench.x0, x1: trench.x1, z0: trench.z0, z1: trench.z1 }
      : { x0: 412, x1: 600, z0: 376, z1: 402 },
    bridge: bridge
      ? { x0: bridge.x0, x1: bridge.x1, z0: bridge.z0, z1: bridge.z1 }
      : { x0: 472, x1: 502, z0: 374, z1: 404 },
    pipica: pip
      ? { x0: pip.x0, x1: pip.x1, z0: pip.z0, z1: pip.z1 }
      : { x0: 440, x1: 466, z0: 428, z1: 452 },
    parkBounds: park
      ? { x0: park.x0 + 4, x1: park.x1 - 4, z0: park.z0 + 4, z1: park.z1 - 4 }
      : { x0: 416, x1: 596, z0: 406, z1: 476 },
    skater: { x: skater.x, z: skater.z },
    deckPos: { x: deck.x, z: deck.z },
    timid: { x: timid.x, z: timid.z },
    fetcher: { x: fetcher.x, z: fetcher.z },
    ballPos: { x: ball.x, z: ball.z },
    traffic: {
      x0: 416,
      x1: 596,
      laneZ: [383, 389, 395],
    },
    scooters: {
      lanes: [478, 487, 496],
      startZ: 370,
      endZ: 408,
      safeSouthZ: 368,
      safeNorthZ: 410,
      safeWestX: 470,
      safeEastX: 504,
      trigger: { x0: 472, x1: 502, z0: 369, z1: 382 },
      bark: { x0: 470, x1: 504, z0: 366, z1: 406 },
      beaconSouth: { x: 487, z: 367.5 },
      beaconNorth: { x: 487, z: 409.5 },
    },
    floorY: (x, z) => sampleFloorV2(map, x, z, 2),
  };
}
