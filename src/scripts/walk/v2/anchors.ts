/*
  Pure anchor lookup and v2-district-to-area mapping helpers.
  Zero Three.js imports so node --test can import directly.
*/
import type { AnchorDefV2, AnchorKind, TownMapV2 } from './schema';

export const BOOTH_HREFS: Record<string, string> = {
  dopepod: '/projects/dopepod',
  'eat-prey-nap': '/projects/eat-prey-nap',
  leash: '/projects/path-of-leash-resistance',
  stemma: '/projects/stemma',
  coriolis: '/projects/coriolis',
  about: '/about',
  blog: '/blog',
  how: '/how-i-build',
};

export const METRO_STATIONS_V2 = [
  { id: 'metro-pompeu-fabra', key: 'plaza', label: 'Pompeu Fabra' },
  { id: 'metro-pep-ventura', key: 'progres', label: 'Pep Ventura' },
  { id: 'metro-gorg', key: 'gorg', label: 'Gorg' },
] as const;

export type LocatedAnchorV2 = AnchorDefV2 & { districtId: string };

export function findAnchorV2(map: TownMapV2, id: string): LocatedAnchorV2 | null {
  for (const d of map.districts) {
    const a = d.anchors.find((q) => q.id === id);
    if (a) return { ...a, districtId: d.id };
  }
  return null;
}

export function anchorsByKindV2(map: TownMapV2, kind: AnchorKind): LocatedAnchorV2[] {
  const out: LocatedAnchorV2[] = [];
  for (const d of map.districts) {
    for (const a of d.anchors) {
      if (a.kind === kind) out.push({ ...a, districtId: d.id });
    }
  }
  return out;
}

export function nearestAnchorV2(
  map: TownMapV2,
  x: number,
  z: number,
  kinds: AnchorKind[],
  maxDist: number,
): (LocatedAnchorV2 & { dist: number }) | null {
  let best: (LocatedAnchorV2 & { dist: number }) | null = null;
  let bestD = maxDist;
  for (const d of map.districts) {
    for (const a of d.anchors) {
      if (!kinds.includes(a.kind)) continue;
      const dist = Math.hypot(a.x - x, a.z - z);
      if (dist <= bestD) {
        bestD = dist;
        best = { ...a, districtId: d.id, dist };
      }
    }
  }
  return best;
}

const DISTRICT_TO_AREA: Record<string, string> = {
  seafront: 'seafront',
  port: 'marina',
  gorg: 'gorg',
  gorgnord: 'gorg',
  ronda: 'ronda',
  magica: 'ronda',
  fabrica: 'fabrica',
  santpau: 'santpau',
  cansolei: 'santpau',
  plaza: 'plaza',
  hill: 'hill',
  rambla: 'town',
  town: 'town',
  pepventura: 'town',
  pepventuranord: 'town',
  collipujol: 'town',
  c31: 'town',
};

export function v2DistrictToArea(districtId: string): string {
  return DISTRICT_TO_AREA[districtId] ?? 'seafront';
}
