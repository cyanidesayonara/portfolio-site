/*
  Pure, anchor-driven layout for La Fàbrica in /walk?v2.
  Zero Three.js imports so node --test can run directly.
*/
import type { FabricaLayout } from '../fabricaLife';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';

export function fabricaLayoutV2(map: TownMapV2): FabricaLayout {
  const dist = map.districts.find((d) => d.id === 'fabrica');
  const surf = (id: string) => dist?.surfaces.find((s) => s.id === id);

  const pip = surf('pipica7');
  const chimney = findAnchorV2(map, 'fabrica-chimney') ?? { x: 262, z: 146 };
  const baker = findAnchorV2(map, 'fabrica-baker') ?? { x: 176.5, z: 97 };
  const bread = findAnchorV2(map, 'fabrica-bread') ?? { x: 183, z: 158 };
  const kid = findAnchorV2(map, 'fabrica-kid') ?? { x: 212, z: 128 };
  const ball = findAnchorV2(map, 'fabrica-ball') ?? { x: 182, z: 134 };
  const shop = findAnchorV2(map, 'fabrica-shop') ?? { x: 223, z: 98.2 };
  const shopkeeper = findAnchorV2(map, 'fabrica-shopkeeper') ?? { x: 227, z: 100.5 };

  return {
    groundY: surf('fabrica-ground')?.elevation ?? map.manifest.groundY,
    viewRadius: 135,
    center: { x: 220, z: 120 },
    pipica: pip
      ? { x0: pip.x0, x1: pip.x1, z0: pip.z0, z1: pip.z1 }
      : { x0: 238, x1: 264, z0: 112, z1: 130 },
    baker: { x: baker.x, z: baker.z },
    breadPos: { x: bread.x, z: bread.z },
    kid: { x: kid.x, z: kid.z },
    ballPos: { x: ball.x, z: ball.z },
    shop: { x: shop.x, z: shop.z },
    shopkeeper: { x: shopkeeper.x, z: shopkeeper.z },
    chimney: { x: chimney.x, z: chimney.z },
    shutterZOffset: 0.12,
    bins: {
      avenue: { x0: 180, x1: 196, z0: 70, z1: 170, midX: 188 },
      lanes: [182.8, 185.4, 190.6, 193.2],
      startZ: 162,
      endZ: 74,
      trigger: { z0: 116, z1: 150 },
      beaconZ: 120,
    },
    clampBall: (x, z) => ({
      x: Math.max(175, Math.min(280, x)),
      z: Math.max(72, Math.min(166, z)),
    }),
  };
}
