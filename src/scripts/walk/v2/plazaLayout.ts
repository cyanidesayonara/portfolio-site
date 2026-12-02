/*
  Pure, anchor-driven layout for Plaça del Mercat in /walk?v2.
  Zero Three.js imports so node --test can run directly.
*/
import type { PlazaLayout } from '../plazaLife';
import type { TownMapV2 } from './schema';
import { findAnchorV2 } from './anchors.ts';

export function plazaLayoutV2(map: TownMapV2): PlazaLayout {
  const dist = map.districts.find((d) => d.id === 'plaza');
  const sq = dist?.surfaces.find((s) => s.id === 'plaza-square');
  const pip = dist?.surfaces.find((s) => s.id === 'pipica2');
  const mercat = dist?.parcels.find((p) => p.id === 'mercat');

  const castellers = findAnchorV2(map, 'castellers') ?? { x: 0, z: 208 };
  const butcher = findAnchorV2(map, 'butcher') ?? { x: -10, z: 226.4 };
  const kiosk = findAnchorV2(map, 'kiosk') ?? { x: -22, z: 182 };
  const grandpa = findAnchorV2(map, 'grandpa') ?? { x: -10, z: 196 };
  const terrace = findAnchorV2(map, 'terrace') ?? { x: -28, z: 204 };

  return {
    groundY: map.manifest.groundY,
    center: { x: 0, z: 204 },
    square: sq ? { x0: sq.x0, x1: sq.x1, z0: sq.z0, z1: sq.z1 } : { x0: -44, x1: 44, z0: 170, z1: 226 },
    market: mercat ? { x0: mercat.x0, x1: mercat.x1, z0: mercat.z0, z1: mercat.z1 } : { x0: -24, x1: 24, z0: 228, z1: 244 },
    street: { x0: -154, x1: 144, z0: 248, z1: 260 },
    alleyX: 32,
    kiosk: { x: kiosk.x, z: kiosk.z },
    paper: { x: kiosk.x + 1.5, z: kiosk.z + 0.2 },
    grandpa: { x: grandpa.x, z: grandpa.z },
    terrace: { x0: terrace.x - 6, x1: terrace.x + 6, z0: terrace.z - 6, z1: terrace.z + 6 },
    tables: [
      [terrace.x - 3.5, terrace.z - 3.5],
      [terrace.x + 2, terrace.z - 1.2],
      [terrace.x - 3.5, terrace.z + 1.5],
      [terrace.x + 2, terrace.z + 3.8],
    ],
    waiter: { x: terrace.x + 7, z: terrace.z },
    stall: { x0: butcher.x - 3, x1: butcher.x + 3, z0: butcher.z - 2.2, z1: butcher.z - 0.8 },
    butcher: { x: butcher.x, z: butcher.z },
    florist: { x: 10, z: butcher.z },
    grab: { x: butcher.x, z: butcher.z - 2.9 },
    pipica: pip ? { x0: pip.x0, x1: pip.x1, z0: pip.z0, z1: pip.z1 } : { x0: 16, x1: 38, z0: 204, z1: 222 },
    regular: { x: (pip?.x0 ?? 16) + 2.5, z: pip ? (pip.z0 + pip.z1) / 2 : 213 },
    castellers: { x: castellers.x, z: castellers.z },
    fountainLocals: [
      { x: 10, z: 196, heading: -Math.PI / 2 },
      { x: -12, z: 186, heading: 0 },
    ],
  };
}
