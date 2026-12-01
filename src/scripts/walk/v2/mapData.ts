/*
  Loads the Godot-portable TownMapV2 JSON manifest and district files.
  Works in both Vite/Astro and Node 22 --test.
*/
import manifestRaw from './data/map.json' with { type: 'json' };
import seafrontRaw from './data/districts/seafront.json' with { type: 'json' };
import ramblaRaw from './data/districts/rambla.json' with { type: 'json' };
import type { DistrictV2, MapManifestV2, TownMapV2 } from './schema';

export const TOWN_MAP_V2: TownMapV2 = {
  manifest: manifestRaw as unknown as MapManifestV2,
  districts: [
    seafrontRaw as unknown as DistrictV2,
    ramblaRaw as unknown as DistrictV2,
  ],
};
