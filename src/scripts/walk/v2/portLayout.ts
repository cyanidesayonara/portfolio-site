/*
  Pure, anchor-driven layout for El Port in /walk?v2.
  Zero Three.js imports so node --test can run directly.
*/
import type { MarinaLayout } from '../marinaLife';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';
import { sampleFloorV2 } from './worldPhysics.ts';

export function portLayoutV2(map: TownMapV2): MarinaLayout {
  const dist = map.districts.find((d) => d.id === 'port');
  const surf = (id: string) => dist?.surfaces.find((s) => s.id === id);

  const pip = surf('pipica4');
  const arm = surf('espigo-arm');
  const tip = surf('espigo-tip');
  const ramp = surf('espigo-ramp');
  const pA = surf('pontoon-a');
  const pB = surf('pontoon-b');

  const sailor = findAnchorV2(map, 'port-sailor') ?? { x: 555, z: -56 };
  const buoy = findAnchorV2(map, 'port-buoy') ?? { x: 484, z: -13 };
  const fisherman = findAnchorV2(map, 'port-fisherman') ?? { x: 429, z: -17 };
  const crates = findAnchorV2(map, 'port-crates') ?? { x: 424, z: -18 };
  const kick = findAnchorV2(map, 'port-kickabout') ?? { x: 453, z: -13 };
  const lighthouse = findAnchorV2(map, 'lighthouse') ?? { x: 504, z: -156, y: 0.6 };

  const groundY = surf('moll-nord')?.elevation ?? map.manifest.groundY;
  const waterY = surf('port-basin')?.elevation ?? map.manifest.seaLevel;
  const pontoonY = pA?.elevation ?? -0.55;
  const breakwaterY = arm?.elevation ?? 0.6;
  const ly = lighthouse.y ?? breakwaterY;

  return {
    groundY,
    waterY,
    pontoonY,
    breakwaterY,
    beaconY: ly + 13.0,
    viewRadius: 155,
    center: { x: 496, z: -78 },
    pipica: pip
      ? { x0: pip.x0, x1: pip.x1, z0: pip.z0, z1: pip.z1 }
      : { x0: 506, x1: 528, z0: -20, z1: -6 },
    sailor: { x: sailor.x, z: sailor.z },
    buoyPos: { x: buoy.x, z: buoy.z },
    fisherman: { x: fisherman.x, z: fisherman.z },
    cratePos: { x: crates.x, z: crates.z },
    terraceLocal: { x: 574, z: -6 },
    lighthouse: { x: lighthouse.x, z: lighthouse.z },
    pontoonA: { x0: pA?.x0 ?? 552, x1: pA?.x1 ?? 558, zMax: (pA?.z1 ?? -32) - 8 },
    pontoonB: { x0: pB?.x0 ?? 516, x1: pB?.x1 ?? 522, zMax: (pB?.z1 ?? -32) - 8 },
    boats: [
      [562, -40, Math.PI / 2, 0x2a5aa8, 'sail'],
      [562, -62, Math.PI / 2, 0xc8322a, 'sail'],
      [548, -44, -Math.PI / 2, 0x1fc9b7, 'fisher'],
      [548, -66, -Math.PI / 2, 0xe8b42c, 'sail'],
      [526, -42, Math.PI / 2, 0x3d73c7, 'sail'],
      [526, -64, Math.PI / 2, 0xe5487a, 'fisher'],
      [512, -46, -Math.PI / 2, 0x5f7a5a, 'sail'],
      [512, -68, -Math.PI / 2, 0xd9705a, 'fisher'],
    ],
    swell: {
      x0: arm?.x0 ?? 416,
      x1: arm?.x1 ?? 428,
      z0: arm?.z0 ?? -162,
      z1: arm?.z1 ?? -34,
      rampZ1: ramp?.z1 ?? -26,
      armX1: tip?.x1 ?? 512,
      armZ0: tip?.z0 ?? -162,
      armZ1: tip?.z1 ?? -150,
    },
    kickabout: {
      goal: { x: kick.x + 3, z0: kick.z - 2.5, z1: kick.z + 2.5 },
      spot: { x: kick.x - 11, z: kick.z },
      area: { x0: 432, x1: 464, z0: -25, z1: -1, slack: 4 },
    },
    floorY: (x, z) => sampleFloorV2(map, x, z, 2),
  };
}
