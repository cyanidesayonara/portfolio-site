/*
  Loads the Godot-portable TownMapV2 JSON manifest and district files.
  Works in both Vite/Astro and Node 22 --test.
*/
import manifestRaw from './data/map.json' with { type: 'json' };
import seafrontRaw from './data/districts/seafront.json' with { type: 'json' };
import ramblaRaw from './data/districts/rambla.json' with { type: 'json' };
import townRaw from './data/districts/town.json' with { type: 'json' };
import plazaRaw from './data/districts/plaza.json' with { type: 'json' };
import fabricaRaw from './data/districts/fabrica.json' with { type: 'json' };
import santpauRaw from './data/districts/santpau.json' with { type: 'json' };
import cansoleiRaw from './data/districts/cansolei.json' with { type: 'json' };
import type { DistrictV2, MapManifestV2, TownMapV2 } from './schema';

export const TOWN_MAP_V2: TownMapV2 = {
  manifest: manifestRaw as unknown as MapManifestV2,
  districts: [
    seafrontRaw as unknown as DistrictV2,
    ramblaRaw as unknown as DistrictV2,
    townRaw as unknown as DistrictV2,
    plazaRaw as unknown as DistrictV2,
    fabricaRaw as unknown as DistrictV2,
    santpauRaw as unknown as DistrictV2,
    cansoleiRaw as unknown as DistrictV2,
  ],
};
