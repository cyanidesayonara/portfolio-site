import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boneSpots, mapPlaceMarks, poiPos } from '../src/scripts/walk/placements.ts';
import { GOAL_DEFS } from '../src/scripts/walk/goalDefs.ts';
import { AREAS, loadProgress } from '../src/scripts/walk/progress.ts';
import { GAS_SQUARE, GAS_STREETS, LLUCH } from '../src/scripts/walk/placaGasGeom.ts';
import { BRICK_YARD, COT, COT_PASSAGE, COT_SQUARE, COT_STREETS, DRY_PLOT, SCHOOL_COURT } from '../src/scripts/walk/cotonificiGeom.ts';
import { PV_CROSS, PV_NOVA, PV_PLACA, PV_SQUARE, PV_STREET, clampPepVentura, inPepVentura } from '../src/scripts/walk/pepVenturaGeom.ts';
import { inFarCoast } from '../src/scripts/walk/farCoastGeom.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { GN_LINK, GN_SQUARE, GN_STREET, clampGorgNord, inGorgNord } from '../src/scripts/walk/gorgNordGeom.ts';
import { HILL_DX, shiftX } from '../src/scripts/walk/hillOffset.ts';
import { MARINA_DX } from '../src/scripts/walk/marinaOffset.ts';
import { BREAKWATER, CANAL, YARD } from '../src/scripts/walk/marinaGeom.ts';
import { KICK_AREA as KICK_AREA_LOCAL } from '../src/scripts/walk/kickaboutLogic.ts';

/*
  Guards for the map re-orientation (docs/superpowers/specs/2026-11-28-walk-reorientation-design.md):
  districts must tile without overlapping, every POI, pipicà, map marker and bone must sit
  where its district is, and saves made before any district moved must stay valid.
*/

interface Rect { x0: number; x1: number; z0: number; z1: number }
interface District { id: string; bounds: Rect; pois: { id: string; x: number; z: number }[] }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  mapBounds: Rect;
  pier: { x0: number; x1: number };
  districts: District[];
  [key: string]: unknown;
};
const byId = new Map(layout.districts.map((d) => [d.id, d]));
const inside = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

describe('walk layout districts', () => {
  it('have unique ids', () => {
    assert.equal(byId.size, layout.districts.length);
  });

  it('do not overlap (sharing an edge is fine)', () => {
    const ds = layout.districts;
    for (let i = 0; i < ds.length; i++) {
      for (let j = i + 1; j < ds.length; j++) {
        const a = ds[i].bounds;
        const b = ds[j].bounds;
        const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
        const oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
        // The port's pier arm runs out past the end of its street: farCoastGeom.ts says which of the two a spot is in.
        if (ds[i].id === 'marina' && ds[j].id === 'farport') { assert.ok(!inFarCoast(580, -100) && inFarCoast(580, -50) && inFarCoast(625, -95)); continue; }
        assert.ok(ox <= 0 || oz <= 0, `${ds[i].id} overlaps ${ds[j].id} by ${ox} x ${oz} m`);
      }
    }
  });

  it('hold their own POIs', () => {
    for (const d of layout.districts) {
      for (const p of d.pois) assert.ok(inside(d.bounds, p.x, p.z), `${d.id}/${p.id} at (${p.x}, ${p.z}) is outside its district`);
    }
  });

  it('hold every pipicà', () => {
    const pens = Object.entries(layout).filter(([k]) => /^pipica\d*$/.test(k)) as [string, Rect][];
    assert.ok(pens.length >= 6);
    for (const [k, r] of pens) {
      const owner = layout.districts.find((d) => inside(d.bounds, r.x0, r.z0) && inside(d.bounds, r.x1, r.z1));
      assert.ok(owner, `${k} is not inside a single district`);
    }
  });
});

describe('walk placements', () => {
  it('resolve every minimap place inside the map', () => {
    const marks = mapPlaceMarks(layout);
    assert.ok(marks.length > 20);
    for (const m of marks) assert.ok(inside(layout.mapBounds, m.x, m.z), `${m.label} at (${m.x}, ${m.z}) is off the map`);
  });

  it('throw on a POI the data no longer has', () => {
    assert.throws(() => poiPos(layout, 'marina', 'no-such-poi'));
    assert.deepEqual(poiPos(layout, 'rambla', 'station'), { x: 66, z: 17 });
  });

  it('keep each bone group inside its district', () => {
    const groups = boneSpots(layout);
    assert.equal(groups.flatMap((g) => g.spots).length, 22);
    for (const g of groups) {
      const d = byId.get(g.district);
      assert.ok(d, `no district ${g.district}`);
      for (const [x, z] of g.spots) assert.ok(inside(d.bounds, x, z), `bone (${x}, ${z}) is outside ${g.district}`);
    }
  });

  it('put the pier bones on the pier', () => {
    const pierX = (layout.pier.x0 + layout.pier.x1) / 2;
    const seafront = boneSpots(layout).find((g) => g.district === 'seafront')!;
    assert.equal(seafront.spots.filter(([x]) => x === pierX).length, 2);
  });
});

describe('real-town orientation (+x is southwest, toward the city)', () => {
  const station = poiPos(layout, 'rambla', 'station');
  const seafront = byId.get('seafront')!;
  const lm = (id: string) => (seafront as unknown as { landmarks: (Rect & { id: string })[] }).landmarks.find((l) => l.id === id);

  it('puts the old pier a little southwest of the station', () => {
    const pierX = (layout.pier.x0 + layout.pier.x1) / 2;
    assert.ok(pierX > station.x + 60 && pierX < station.x + 170, `pier at x ${pierX}`);
    assert.ok(layout.pier.x1 <= seafront.bounds.x1);
  });

  it('puts the old distillery between the tracks and the promenade, near the pier root', () => {
    const d = lm('distillery');
    const c = lm('chimney');
    assert.ok(d && c);
    assert.ok(d.z1 <= 4 && d.z0 > -10, 'seaward of the tracks, inland of the boardwalk');
    assert.ok(d.x0 > station.x, 'southwest of the station');
    // The real pier's axis is about 55 m southwest of the factory's end wall (about 14 game m).
    const pierX = (layout.pier.x0 + layout.pier.x1) / 2;
    assert.ok(pierX - d.x1 > 10 && pierX - d.x1 < 18, 'just southwest of the distillery, as in the real town');
    assert.ok(c.x0 >= d.x0 && c.x1 <= d.x1 && c.z0 >= d.z0 && c.z1 <= d.z1, 'chimney inside the distillery');
    assert.ok(!byId.get('town')!.pois.some((p) => p.id === 'distillery'));
  });
});

describe('the moved hill and the metro (re-orientation step 2)', () => {
  const zone = (id: string) => (layout as unknown as { zones: (Rect & { id: string })[] }).zones.find((z) => z.id === id)!;

  it('puts the old town on the hill northeast (-x) of Carrer del Mar', () => {
    const church = poiPos(layout, 'hill', 'church');
    const street = poiPos(layout, 'town', 'carrer-del-mar');
    assert.equal(church.x, HILL_DX);
    assert.ok(church.x < street.x - 30, `church at x ${church.x}`);
  });

  it('opens Carrer Major at the foot of the climb', () => {
    const approach = zone('hillApproach');
    const climb = zone('hillClimb');
    assert.ok(approach.x0 >= climb.x0 && approach.x1 <= climb.x1);
    const plaza = byId.get('plaza') as unknown as { blocks: Rect[] };
    for (const b of plaza.blocks) {
      const ox = Math.min(b.x1, approach.x1) - Math.max(b.x0, approach.x0);
      const oz = Math.min(b.z1, approach.z1) - Math.max(b.z0, approach.z0);
      assert.ok(ox <= 0 || oz <= 0, 'a plaza block covers the way up to the hill');
    }
  });

  it('puts the first metro entrance in its square off Carrer Major, not on the Rambla', () => {
    const metro = (layout as unknown as { metros: (Rect & { id: string })[] }).metros[0];
    const sq = zone('metroSquare');
    assert.equal(metro.id, 'plaza', "the 2D street's metro links to the first entrance");
    assert.ok(metro.x0 > sq.x0 && metro.x1 < sq.x1 && metro.z0 > sq.z0 && metro.z1 < sq.z1);
    assert.ok(!byId.get('rambla')!.pois.some((p) => p.id === 'metro'));
  });

  it('shifts x fields and [x, z] pairs only', () => {
    assert.deepEqual(shiftX({ x: 1, z: 2, x0: 3, x1: 4, minX: 5, maxX: 6, y: 7, pts: [[1, 2]], label: 'a' }, 10),
      { x: 11, z: 2, x0: 13, x1: 14, minX: 15, maxX: 16, y: 7, pts: [[11, 2]], label: 'a' });
  });
});

describe('the port (re-orientation step 3)', () => {
  const marina = byId.get('marina')!;
  const seafront = byId.get('seafront')!;
  const zone = (id: string) => (layout as unknown as { zones: (Rect & { id: string })[] }).zones.find((z) => z.id === id)!;

  it('sits southwest of the old pier, where the beach ends', () => {
    assert.ok(marina.bounds.x0 > layout.pier.x1, 'southwest (+x) of the pier');
    assert.equal(marina.bounds.x0, seafront.bounds.x1, 'the beach and promenade run straight into the port');
  });

  it('starts at the boat yard, with the pier beyond it and the canal right beside that', () => {
    const stem = zone('marinaBreakwater'), yard = zone('marinaBoatYard');
    const canal = zone('marinaCanal');
    assert.equal(yard.x0, marina.bounds.x0);
    assert.deepEqual([yard.x0, yard.x1, yard.z0, yard.z1], [YARD.x0 + MARINA_DX, YARD.x1 + MARINA_DX, YARD.z0, YARD.z1]);
    assert.equal(stem.x0, yard.x1);
    assert.equal(stem.x0, BREAKWATER.x0 + MARINA_DX);
    assert.equal(canal.x0, CANAL.x0 + MARINA_DX);
    assert.ok(canal.x0 - stem.x1 < 40, 'the canal opens close to the breakwater root');
  });

  it('keeps the kickabout and the lighthouse inside the port', () => {
    const a = KICK_AREA_LOCAL;
    assert.ok(inside(marina.bounds, a.x0 + MARINA_DX, a.z0) && inside(marina.bounds, a.x1 + MARINA_DX, a.z1));
    assert.ok(inside(marina.bounds, poiPos(layout, 'marina', 'lighthouse').x, poiPos(layout, 'marina', 'lighthouse').z));
  });
});

describe('Canal i Galeria, Ronda and Carrer del Progrés (re-orientation step 4)', () => {
  const b = (id: string) => byId.get(id)!.bounds;
  const zone = (id: string) => (layout as unknown as { zones: (Rect & { id: string })[] }).zones.find((z) => z.id === id)!;

  it('puts Gorg inland of the port, its canal straight on from the port canal', () => {
    assert.equal(zone('gorgCanal').x0, zone('marinaCanal').x0);
    assert.equal(zone('gorgCanal').x1, zone('marinaCanal').x1);
    assert.equal(b('gorg').x0, b('marina').x0 - 6);
    assert.equal(b('gorgnord').z0, b('gorg').z1, 'Rambla del Gorg sits north of Gorg');
    assert.equal(b('tarradellas').z0, b('gorgnord').z1, 'then the avenue and Plaça del President Tarradellas');
    assert.equal(b('ronda').z0, b('tarradellas').z1, 'and the Palau and its park beyond Avinguda d\'Alfons XIII');
  });

  it('closes the gap between La Fàbrica and Gorg with El Progrés, Pep Ventura and Plaça del Cotonifici', () => {
    assert.equal(b('gas').x0, b('fabrica').x1);
    assert.equal(b('gas').z0, b('fabrica').z0);
    assert.equal(b('conquista').z0, b('gas').z1);
    for (const id of ['gas', 'conquista']) { assert.equal(b(id).x0, 176); assert.equal(b(id).x1, b('progres').x0); }
    const zones = Object.fromEntries((layout as unknown as { zones: (Rect & { id: string })[] }).zones.map(({ id, x0, x1, z0, z1 }) => [id, { x0, x1, z0, z1 }]));
    for (const [k, s] of Object.entries(GAS_STREETS)) assert.deepEqual({ ...zones[`gas${k[0].toUpperCase()}${k.slice(1)}`], z1: 0 }, { ...s, z1: 0 }, k);
    assert.deepEqual(zones.gasLluch, { ...LLUCH });
    assert.deepEqual(zones.gasSquare, { ...GAS_SQUARE });
    assert.deepEqual([zones.pepVenturaCrossA, zones.pepVenturaCrossB], PV_CROSS.map((c) => ({ ...c })));
    assert.equal(b('progres').x1, b('cotonifici').x0);
    assert.equal(b('cotonifici').z1, b('cervantes').z0);
    assert.equal(b('cervantes').z1, b('c31').z0);
    assert.equal(b('cervantes').z1, b('ponentdalt').z0);
    assert.deepEqual([b('ponentdalt').x0, b('ponentdalt').x1], [b('placabadalona').x1, b('tarradellas').x0]);
    for (const id of ['cotonifici', 'cervantes']) assert.deepEqual([b(id).x0, b(id).x1], [COT.x0, b('gorg').x0], id);
    for (const [k, s] of Object.entries(COT_STREETS)) assert.deepEqual(zones[`cot${k[0].toUpperCase()}${k.slice(1)}`], { ...s }, k);
    assert.deepEqual([zones.cotSquare, zones.cotPassage, zones.cotYard, zones.cotCourt, zones.cotPlot], [COT_SQUARE, COT_PASSAGE, BRICK_YARD, SCHOOL_COURT, DRY_PLOT].map((r) => ({ ...r })));
  });

  it('paves Gorg right up to Rambla del Gorg, and the rambla right up to the avenue', () => {
    assert.equal(zone('gorgGround').z1, b('gorg').z1);
    assert.equal(zone('gorgGround').z1, b('gorgnord').z0);
    assert.equal(zone('gorgLink').z1, zone('rondaGround').z0);
    assert.deepEqual({ ...GN_STREET }, (({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1 }))(zone('gorgRambla')));
    assert.deepEqual({ ...GN_SQUARE }, (({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1 }))(zone('gorgSquare')));
    assert.deepEqual({ ...GN_LINK }, (({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1 }))(zone('gorgLink')));
    // Up the rambla into the square, and on to the avenue through the link.
    assert.ok(inGorgNord(488, 120) && inGorgNord(470, 194) && inGorgNord(488, 218) && !inGorgNord(450, 120));
    assert.deepEqual(clampGorgNord(470, 215.5), { x: GN_LINK.x0 + 0.4, z: 215.5 });
    assert.deepEqual(clampGorgNord(466, 213.9), { x: 466, z: GN_SQUARE.z1 - 0.4 });
    assert.deepEqual(clampGorgNord(470, 175.6), { x: 470, z: GN_SQUARE.z0 }, 'held at the square edge, not snapped into the rambla');
    // Brushing the side of a street or link by the square: back into it, never a leap to the square.
    assert.deepEqual(clampGorgNord(476.3, 214.9), { x: GN_LINK.x0 + 0.4, z: 214.9 });
    assert.deepEqual(clampGorgNord(476.3, 151.2), { x: GN_STREET.x0 + 0.4, z: 151.2 });
  });

  it('paves every gap between the rows of blocks in Pep Ventura', () => {
    const pr = byId.get('progres')! as unknown as District & { blocks: (Rect & { own?: boolean })[]; streets: { width: number; points: [number, number][] }[] };
    // Blocks in a row share z0..z1 (a row may be split by Carrer de la República Argentina).
    const rows = [...new Map(pr.blocks.filter((k) => !k.own).map((k) => [`${k.z0},${k.z1}`, k])).values()].sort((p, q) => p.z0 - q.z0);
    const streets = pr.streets.filter((s) => s.points[0][1] === s.points[1][1]).map((s) => ({
      x0: Math.min(s.points[0][0], s.points[1][0]), x1: Math.max(s.points[0][0], s.points[1][0]),
      z0: s.points[0][1] - s.width / 2, z1: s.points[0][1] + s.width / 2,
    }));
    let gaps = 0;
    for (let i = 1; i < rows.length; i++) {
      const z0 = rows[i - 1].z1, z1 = rows[i].z0;
      if (z1 <= z0) continue;
      gaps++;
      assert.ok(
        streets.some((s) => s.x0 <= pr.bounds.x0 && s.x1 >= pr.bounds.x1 && s.z0 <= z0 && s.z1 >= z1),
        `no paving between the blocks at z ${z0}..${z1}`,
      );
    }
    assert.ok(gaps >= 2, 'the alleys between the inland blocks are covered');
  });

  it('runs Carrer de la República Argentina from the Rambla up to the Pep Ventura square', () => {
    const z = (id: string) => (layout as unknown as { zones: (Rect & { id: string })[] }).zones.find((q) => q.id === id)!;
    const st = z('pepVenturaStreet'), sq = z('pepVenturaSquare');
    assert.deepEqual({ ...PV_STREET }, { x0: st.x0, x1: st.x1, z0: st.z0, z1: st.z1 });
    assert.deepEqual({ ...PV_SQUARE }, { x0: sq.x0, x1: sq.x1, z0: sq.z0, z1: sq.z1 });
    assert.equal(st.z0, byId.get('rambla')!.bounds.z1 + 0.5, 'starts at the Rambla');
    assert.equal(st.z1, sq.z0, 'ends at the square');
    for (const [id, r] of [['pepVenturaNova', PV_NOVA], ['pepVenturaPlaca', PV_PLACA]] as const) { const q = z(id); assert.deepEqual({ ...r }, { x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1 }); }
    const pr = byId.get('progres')! as unknown as { blocks: (Rect & { instead?: Rect[] })[] };
    for (const k of standing(pr.blocks)) {
      const overlaps = (r: Rect) => k.x0 < r.x1 && k.x1 > r.x0 && k.z0 < r.z1 && k.z1 > r.z0;
      assert.ok(![st, sq, PV_NOVA, PV_PLACA].some(overlaps), `a block stands in the street or square at x ${k.x0}..${k.x1}, z ${k.z0}..${k.z1}`);
    }
    // Walking up the street lands in the square; walking off the side stays in the street.
    assert.ok(inPepVentura(313, 40) && inPepVentura(300, 170) && !inPepVentura(300, 120));
    assert.deepEqual(clampPepVentura(305, 120), { x: PV_STREET.x0 + 0.4, z: 120 });
    assert.deepEqual(clampPepVentura(330, 198), { x: PV_SQUARE.x1 - 0.4, z: PV_SQUARE.z1 - 0.4 });
    // The side streets are open from the square, and run on into El Progrés at their far ends.
    assert.ok(inPepVentura(285, 156) && inPepVentura(285, 191) && !inPepVentura(285, 175));
    for (const [x, zz] of [[298, 158], [298, 191], [309.2, 153], [280, 63], [308, 107]]) assert.deepEqual(clampPepVentura(x, zz), { x, z: zz }, 'nothing in the way between them');
    assert.deepEqual(clampPepVentura(276.8, 155), { x: 276.8, z: 155 });
  });

  it('puts the metro entrances close to real ones, each in a square of its own', () => {
    const metros = (layout as unknown as { metros: (Rect & { id: string })[] }).metros;
    const plaza = metros.find((m) => m.id === 'plaza')!, pv = metros.find((m) => m.id === 'progres')!;
    const gorg = metros.find((m) => m.id === 'gorg')!;
    // Entrances on OpenStreetMap, in the walk's scale: La Creu and Plaça Països Catalans. Gorg's is where the ICGC map names it, by the roundabout.
    // La Creu's goes with its square, which stands farther along to leave room for Carrer de Francesc Layret.
    for (const [m, x, zz, r] of [[plaza, 49 + 51, 185, 22], [pv, 322, 194, 6], [gorg, 482, 225, 20]] as const) {
      assert.ok(Math.hypot((m.x0 + m.x1) / 2 - x, (m.z0 + m.z1) / 2 - zz) < r, `metro ${m.id}`);
    }
    assert.ok(gorg.x0 > GN_SQUARE.x0 && gorg.x1 < GN_SQUARE.x1 && gorg.z0 > GN_SQUARE.z0 && gorg.z1 < GN_SQUARE.z1, 'Gorg inside its square');
    assert.ok(pv.x0 > PV_SQUARE.x0 && pv.x1 < PV_SQUARE.x1 && pv.z0 > PV_SQUARE.z0 && pv.z1 < PV_SQUARE.z1, 'inside its square');
  });

  it('puts a metro entrance where each real L2 stop is, inside its district', () => {
    const metros = (layout as unknown as { metros: (Rect & { id: string })[] }).metros;
    assert.deepEqual(metros.map((m) => m.id), ['plaza', 'progres', 'gorg']);
    for (const m of metros) {
      // Gorg's entrance is in its own square on Rambla del Gorg, north of Canal i Galeria; the first one is in Plaça de Pompeu Fabra.
      const d = byId.get(m.id === 'gorg' ? 'gorgnord' : m.id === 'plaza' ? 'raval' : m.id)!;
      assert.ok(inside(d.bounds, m.x0, m.z0) && inside(d.bounds, m.x1, m.z1), `metro ${m.id} outside its district`);
    }
    // Southwest (+x) in the real order: town hall terminus, then the middle stop, then Gorg.
    assert.ok(metros[0].x0 < metros[1].x0 && metros[1].x0 < metros[2].x0);
  });
});

describe('the Montgat side (re-orientation step 5)', () => {
  const b = (id: string) => byId.get(id)!.bounds;

  it('runs the Rambla and the seafront on northeast (-x) toward Montgat', () => {
    assert.ok(b('rambla').x0 <= -200 && b('seafront').x0 <= -200);
  });

  it('puts Sant Pau i Prim northeast of Carrer del Mar, off the Rambla', () => {
    const sp = byId.get('santpau')!;
    assert.equal(sp.bounds.x1, b('town').x0, 'next to the town, on its -x side');
    assert.equal(sp.bounds.z0, b('rambla').z1 + 0.5);
    const streets = (sp as unknown as { streets: { id: string; points: [number, number][] }[] }).streets;
    for (const id of ['sant-pau', 'prim']) {
      const st = streets.find((t) => t.id === id)!;
      for (const [x, z] of st.points) assert.ok(inside(sp.bounds, x, z), `${id} leaves the district`);
      assert.equal(st.points[0][1], 34, `${id} starts at the Rambla`);
    }
  });
});

describe('inland fill districts', () => {
  const b = (id: string) => byId.get(id)!.bounds;

  it('adds El Raval, Coll i Pujol, Pep Ventura Nord and Casagemes', () => {
    for (const id of ['raval', 'collipujol', 'pepventuranord', 'casagemes']) {
      assert.ok(byId.has(id), `missing district ${id}`);
    }
  });

  it('tiles the inland fill seamlessly against its neighbors', () => {
    assert.equal(b('raval').x0, b('plaza').x1);
    assert.equal(b('raval').z0, b('fabrica').z1);
    assert.equal(b('raval').x1, b('conquista').x0);
    assert.equal(b('collipujol').x0, b('hill').x1);
    assert.equal(b('collipujol').z0, b('raval').z1);
    assert.equal(b('collipujol').z1, b('c31').z0);
    assert.equal(b('conquista').x0, b('collipujol').x1);
    assert.equal(b('conquista').z1, b('c31').z0);
    assert.equal(b('pepventuranord').x0, b('conquista').x1);
    assert.equal(b('pepventuranord').x1, b('cervantes').x0);
    assert.equal(b('cervantes').x1, b('ronda').x0);
    assert.equal(b('pepventuranord').z0, b('progres').z1);
    assert.equal(b('pepventuranord').z1, b('c31').z0);
    assert.equal(b('casagemes').x0, b('santpau').x1);
    assert.equal(b('casagemes').x1, b('plaza').x0);
    assert.equal(b('casagemes').z0, b('town').z1);
    assert.equal(b('casagemes').z1, b('hill').z0);
  });
});

describe('saved progress across district moves', () => {
  // A save made before the re-orientation (walk3d-progress-v1). Goal ids and done keys
  // carry no positions, so moving districts must never invalidate them.
  const before = {
    v: 1,
    bones: 57,
    goals: {
      whirl: { done: true }, mark: { done: false, count: 3 }, finds: { done: true, count: 3 }, pier: { done: true },
      marina_quests: { done: true, count: 3 }, marina_lighthouse: { done: true }, marina_mico: { done: true },
      gorg_quests: { done: false, count: 2 }, gorg_bridges: { done: true, count: 2 }, gorg_carts: { done: true },
      ronda_quests: { done: true, count: 3 }, ronda_bridge: { done: true }, ronda_scooters: { done: true },
      fabrica_quests: { done: false, count: 1 }, plaza_castellers: { done: true }, hill_top: { done: true },
    },
    done: ['gorg:bag', 'gorg:hoop', 'gorg:bridgeS', 'gorg:bridgeN', 'gorg:carts', 'marina:mico', 'marina:lighthouse', 'marina:wake',
      'ronda:bridgeCross', 'ronda:scooters', 'fabrica:bread', 'plaza:castellers', 'hill:home', 'town:tabalers', 'find:3', 'hurdle:1', 'cat:2'],
  };

  it('still names only goals that exist', () => {
    const ids = new Set(GOAL_DEFS.map((g) => g.id));
    for (const id of Object.keys(before.goals)) assert.ok(ids.has(id), `saved goal "${id}" no longer exists`);
  });

  it('maps every goal to an area and every area to districts in the layout', () => {
    const areas = new Set(AREAS.map((a) => a.id));
    for (const g of GOAL_DEFS) assert.ok(g.area && areas.has(g.area), `goal ${g.id} has unknown area ${g.area}`);
    for (const a of AREAS) for (const d of a.districts) assert.ok(byId.has(d) || d === 'pompeu' || d === 'xemeneies', `area ${a.id} names unknown district ${d}`);
  });

  it('keeps done-key prefixes on known areas', () => {
    const prefixes = new Set([...AREAS.map((a) => a.id), 'find', 'hurdle', 'cat']);
    for (const k of before.done) assert.ok(prefixes.has(k.split(':')[0]), `done key ${k} has an unknown prefix`);
  });

  it('loads unchanged', () => {
    const store = new Map<string, string>([['walk3d-progress-v1', JSON.stringify(before)]]);
    const g = globalThis as { localStorage?: unknown };
    const prev = g.localStorage;
    g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: () => {}, removeItem: () => {} };
    try {
      assert.deepEqual(loadProgress(), before);
    } finally {
      g.localStorage = prev;
    }
  });
});
