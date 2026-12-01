/*
  Loads the Godot-portable TownMapV2 JSON manifest and all 17 district files.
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
import hillRaw from './data/districts/hill.json' with { type: 'json' };
import portRaw from './data/districts/port.json' with { type: 'json' };
import gorgRaw from './data/districts/gorg.json' with { type: 'json' };
import pepventuraRaw from './data/districts/pepventura.json' with { type: 'json' };
import gorgnordRaw from './data/districts/gorgnord.json' with { type: 'json' };
import collipujolRaw from './data/districts/collipujol.json' with { type: 'json' };
import pepventuranordRaw from './data/districts/pepventuranord.json' with { type: 'json' };
import rondaRaw from './data/districts/ronda.json' with { type: 'json' };
import c31Raw from './data/districts/c31.json' with { type: 'json' };
import magicaRaw from './data/districts/magica.json' with { type: 'json' };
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
    hillRaw as unknown as DistrictV2,
    portRaw as unknown as DistrictV2,
    gorgRaw as unknown as DistrictV2,
    pepventuraRaw as unknown as DistrictV2,
    gorgnordRaw as unknown as DistrictV2,
    collipujolRaw as unknown as DistrictV2,
    pepventuranordRaw as unknown as DistrictV2,
    rondaRaw as unknown as DistrictV2,
    c31Raw as unknown as DistrictV2,
    magicaRaw as unknown as DistrictV2,
  ],
};
