import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateTownMapV2, type TownMapV2 } from '../src/scripts/walk/v2/schema.ts';

function makeValidFixture(): TownMapV2 {
  return {
    manifest: {
      version: 2,
      units: 'meters',
      worldBounds: { x0: -360, x1: 600, z0: -200, z1: 540 },
      seaLevel: -1.6,
      groundY: 0.12,
      tracks: [22, 26],
      districtRefs: [
        { id: 'seafront', path: 'districts/seafront.json' },
        { id: 'town', path: 'districts/town.json' },
      ],
    },
    districts: [
      {
        id: 'seafront',
        label: 'The seafront',
        bounds: { x0: -160, x1: 150, z0: -200, z1: 30 },
        resident: true,
        surfaces: [
          { id: 'promenade', kind: 'paving', x0: -160, x1: 150, z0: -22, z1: -8 },
        ],
        roads: [
          {
            id: 'eduard-maristany',
            name: "Carrer d'Eduard Maristany",
            points: [[-160, 12], [150, 12]],
            carriagewayWidth: 6.5,
            sidewalkLeft: 2.5,
            sidewalkRight: 2.5,
            curbHeight: 0.14,
            crosswalks: [-10, 40],
          },
        ],
        parcels: [
          {
            id: 'seafront-block-a',
            x0: -40,
            x1: -12,
            z0: -8,
            z1: 6,
            floors: 4,
            color: '#e9dcc2',
            roofColor: '#a87561',
            shutterColor: '#2f5a3a',
            facadeStyle: 'catalan',
            faces: ['+x', '-x', '+z', '-z'],
            walkAround: true,
          },
          {
            id: 'seafront-block-b',
            x0: 12,
            x1: 40,
            z0: -8,
            z1: 6,
            floors: 4,
            color: '#efe4cc',
            roofColor: '#b2563a',
            shutterColor: '#4f6f7a',
            facadeStyle: 'rambla',
            faces: ['+x', '-x', '+z', '-z'],
            walkAround: true,
          },
        ],
        barriers: [
          {
            id: 'rail-fence-south',
            kind: 'rail_fence',
            points: [[-160, 19], [-4, 19]],
            height: 1.4,
          },
        ],
        crossings: [
          {
            id: 'central-underpass',
            kind: 'underpass',
            x0: -3,
            x1: 3,
            z0: -8,
            z1: 30,
            deckY: -2.7,
            approachY: 0.12,
            axis: 'z',
            waypoints: [[0, -8], [0, 12], [0, 30]],
          },
        ],
        anchors: [
          { id: 'spawn', kind: 'spawn', label: 'Start', x: 0, z: -26 },
        ],
      },
      {
        id: 'town',
        label: 'Centre',
        bounds: { x0: -160, x1: 150, z0: 30, z1: 220 },
        resident: true,
        surfaces: [
          { id: 'rambla', kind: 'paving', x0: -160, x1: 150, z0: 42, z1: 70 },
        ],
        roads: [],
        parcels: [],
        barriers: [],
        crossings: [],
        anchors: [
          { id: 'station', kind: 'station', label: 'Estació', x: 64, z: 36 },
        ],
      },
    ],
  };
}

describe('TownMapV2 schema validation', () => {
  it('accepts a valid two-district fixture', () => {
    const errors = validateTownMapV2(makeValidFixture());
    assert.deepEqual(errors, []);
  });

  it('rejects overlapping districts', () => {
    const map = makeValidFixture();
    map.districts[1].bounds.z0 = 20;
    const errors = validateTownMapV2(map);
    assert.ok(errors.some((e) => e.includes('overlaps')), `expected overlap error, got ${errors.join('; ')}`);
  });

  it('rejects overlapping parcels in a district', () => {
    const map = makeValidFixture();
    map.districts[0].parcels[1].x0 = -20;
    const errors = validateTownMapV2(map);
    assert.ok(errors.some((e) => e.includes('parcel "seafront-block-a" overlaps')), `expected parcel overlap error, got ${errors.join('; ')}`);
  });

  it('rejects walkAround parcels closer than 1.5 m', () => {
    const map = makeValidFixture();
    map.districts[0].parcels[1].x0 = -11.2;
    const errors = validateTownMapV2(map);
    assert.ok(errors.some((e) => e.includes('walkAround parcel')), `expected clearance error, got ${errors.join('; ')}`);
  });

  it('rejects anchors and parcels outside district bounds', () => {
    const map = makeValidFixture();
    map.districts[0].anchors[0].z = 45;
    map.districts[0].parcels[0].x0 = -170;
    const errors = validateTownMapV2(map);
    assert.ok(errors.some((e) => e.includes('anchor "spawn"')), `expected anchor bounds error, got ${errors.join('; ')}`);
    assert.ok(errors.some((e) => e.includes('parcel "seafront-block-a"')), `expected parcel bounds error, got ${errors.join('; ')}`);
  });

  it('rejects invalid manifest version and degenerate road/barrier geometry', () => {
    const map = makeValidFixture();
    (map.manifest as { version: number }).version = 1;
    map.districts[0].roads[0].points = [[0, 0]];
    map.districts[0].barriers[0].height = 0;
    const errors = validateTownMapV2(map);
    assert.ok(errors.some((e) => e.includes('manifest.version')));
    assert.ok(errors.some((e) => e.includes('at least 2 points')));
    assert.ok(errors.some((e) => e.includes('positive height')));
  });
});
