import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS } from '../src/scripts/walk/progress.ts';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import {
  BOOTH_HREFS, METRO_STATIONS_V2, anchorsByKindV2, findAnchorV2, nearestAnchorV2, v2DistrictToArea,
} from '../src/scripts/walk/v2/anchors.ts';

describe('/walk v2 Stage 5 anchors, areas & transit', () => {
  const validAreas = new Set(AREAS.map((a) => a.id));

  it('maps every one of the 17 v2 districts to a valid AREAS id', () => {
    for (const d of TOWN_MAP_V2.districts) {
      const area = v2DistrictToArea(d.id);
      assert.ok(validAreas.has(area), `district ${d.id} mapped to unknown area "${area}"`);
    }
  });

  it('provides valid BOOTH_HREFS for all 8 boardwalk booths', () => {
    const booths = anchorsByKindV2(TOWN_MAP_V2, 'booth');
    assert.equal(booths.length, 8);
    for (const b of booths) {
      const href = BOOTH_HREFS[b.id];
      assert.ok(href && href.startsWith('/'), `missing or invalid BOOTH_HREFS for ${b.id}`);
    }
  });

  it('resolves all 3 L2 metro stations and the R1 Estació anchor', () => {
    for (const m of METRO_STATIONS_V2) {
      const a = findAnchorV2(TOWN_MAP_V2, m.id);
      assert.ok(a && a.kind === 'metro', `missing metro anchor ${m.id}`);
    }
    const station = findAnchorV2(TOWN_MAP_V2, 'station');
    assert.ok(station && station.kind === 'station');
  });

  it('finds all 8 pipicà anchors and key goal landmarks via nearestAnchorV2', () => {
    const pipicas = anchorsByKindV2(TOWN_MAP_V2, 'pipica');
    assert.equal(pipicas.length, 8);
    for (const id of ['pier', 'lighthouse', 'mirador', 'home', 'church']) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      const near = nearestAnchorV2(TOWN_MAP_V2, a.x + 1, a.z + 1, [a.kind], 5);
      assert.ok(near && near.id === id, `nearestAnchorV2 failed to find ${id}`);
    }
  });
});
