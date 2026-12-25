/*
  Pont Vermell, Badalona's red footbridge over the railway at Plaça del Patí de Vela (1912, by the
  municipal architect Juli Batllevell). A low riveted lattice span in worn red paint between two
  triangular masonry ends: rubble walls under a rendered parapet, with a stair going down either
  way along the tracks, and a rounded tower on the street side with a fountain in its niche.
  Modeled from four photos (2018) on poblesdecatalunya.cat. Not seen in them, so guessed: the
  Rambla side's outer face, which is plain here, and all the measurements.
  Walkable shapes: patiDeVelaGeom.ts.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, sphere } from './models';
import { paintTexture, rubbleTextures, smoothConcreteTexture, wornRedTexture } from './textures';
import { PATI_BRIDGE as B, PATI_GROUND_Y as Y, PATI_PROFILE, PATI_STAIRS } from './patiDeVelaGeom';
import type { BoxCollider } from './level';

const CX = (B.x0 + B.x1) / 2, RISE = B.y - Y;
const LANE = [[PATI_STAIRS[0].z0, PATI_STAIRS[0].z1], [PATI_STAIRS[2].z0, PATI_STAIRS[2].z1]] as const;
/** Thickness of the parapet walls each side of the stairs, and their height over the steps. */
const WALL = 0.22, PARAPET = 0.98;
const TOWER = { half: 1.75, out: 0.4, top: RISE + 1.3, niche: 1.0, spring: 3.0 };

/** A box whose texture keeps its size in metres on every face. */
function metric(w: number, h: number, d: number, m: THREE.Material, tile: number) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = dims[Math.floor(i / 4)];
    uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile);
  }
  return new THREE.Mesh(g, m);
}

/** An outline in x (from the bridge's middle) and height, extruded from z0 to z1. */
function slab(points: readonly (readonly [number, number])[], z0: number, z1: number, m: THREE.Material, tile: number, hole?: THREE.Path) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  if (hole) shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 14 });
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(CX, Y, z0);
  return mesh;
}

export function buildPontVermell(root: THREE.Object3D, boxes: BoxCollider[]) {
  const add = <T extends THREE.Object3D>(o: T, x?: number, y?: number, z?: number) => {
    if (x !== undefined) o.position.set(x, y!, z!);
    o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    root.add(o);
    return o;
  };
  const rubble = rubbleTextures(), render = smoothConcreteTexture();
  const rubbleM = new THREE.MeshStandardMaterial({ map: rubble.map, normalMap: rubble.normalMap, roughnessMap: rubble.roughnessMap, roughness: 1 });
  const renderM = new THREE.MeshStandardMaterial({ map: render.map, color: 0xd2d5c0, roughness: 0.94 });
  const copingM = M(0xc4bda8, 0.92), stepM = M(0xaaa59a, 0.92);
  const red = new THREE.MeshStandardMaterial({ map: wornRedTexture(), roughness: 0.86, metalness: 0.05 });

  // ---- The masonry ends ----
  // Up one side and down the other; `lift` raises the whole line.
  const line = (lift: number, end = 0): [number, number][] => {
    const half = PATI_PROFILE.map(([d, h]) => [d + end, h + lift] as [number, number]);
    return [...half.map(([d, h]) => [-d, h] as [number, number]), ...half.reverse()];
  };
  const band = (lo: number, hi: number) => [...line(lo), ...line(hi).reverse()];
  const foot = PATI_PROFILE[0][0];
  for (const [end, [z0, z1]] of LANE.entries()) {
    // Rubble up to the stairs, sunk a little under the steps.
    add(slab([[-foot, 0], ...line(-0.24).slice(1, -1), [foot, 0]], z0 - WALL, z1 + WALL, rubbleM, rubble.tileMeters));
    // Rendered parapets with a stone coping. The one by the tracks opens onto the span.
    for (const [w0, w1, open] of [[z0 - WALL, z0, end === 1], [z1, z1 + WALL, end === 0]] as const) {
      const parts = open
        ? [-1, 1].map((s) => {
          const mouth = B.x1 - CX, cut = (lift: number) => PATI_PROFILE.map(([d, h]) => [s * d, h + lift] as [number, number]).concat([[s * mouth, RISE + lift]]);
          return (lo: number, hi: number) => { const p = [...cut(lo), ...cut(hi).reverse()]; return s < 0 ? p : p.reverse(); };
        })
        : [band];
      for (const part of parts) {
        add(slab(part(-0.42, PARAPET), w0 - 0.03, w1 + 0.03, renderM, render.tileMeters));
        add(slab(part(PARAPET, PARAPET + 0.09), w0 - 0.08, w1 + 0.08, copingM, 1));
        add(slab(part(-0.5, -0.4), w0 - 0.06, w1 + 0.06, copingM, 1));
      }
      // Newels at the feet.
      for (const s of [-1, 1]) {
        add(box(0.42, PARAPET + 0.24, WALL + 0.2, renderM), CX + s * foot, Y + (PARAPET + 0.24) / 2, (w0 + w1) / 2);
        add(box(0.54, 0.1, WALL + 0.32, copingM), CX + s * foot, Y + PARAPET + 0.28, (w0 + w1) / 2);
      }
      const inner = open ? 1 : 0;
      const z = { z0: w0, z1: w1 }, top = B.y + 1.1;
      // Full-height sides: nobody walks onto a stair from the side.
      if (inner) {
        boxes.push({ x0: CX - foot - 0.2, x1: B.x0, ...z, top, kind: 'wall' }, { x0: B.x1, x1: CX + foot + 0.2, ...z, top, kind: 'wall' });
        boxes.push({ x0: B.x0, x1: B.x1, ...z, top: B.y - 1, kind: 'wall' });
      } else boxes.push({ x0: CX - foot - 0.2, x1: CX + foot + 0.2, ...z, top, kind: 'wall' });
    }
    // Steps, and the level parts between them.
    const zc = (z0 + z1) / 2, wide = z1 - z0;
    for (const s of [-1, 1]) {
      for (let k = 0; k + 1 < PATI_PROFILE.length; k++) {
        const [d0, h0] = PATI_PROFILE[k], [d1, h1] = PATI_PROFILE[k + 1];
        const n = h1 > h0 ? 14 : 1, run = (d0 - d1) / n;
        for (let i = 0; i < n; i++) {
          const h = n === 1 ? h1 : h0 + ((i + 0.5) / n) * (h1 - h0) + 0.05;
          add(box(run + 0.03, 0.34, wide, stepM), CX + s * (d0 - (i + 0.5) * run), Y + h - 0.17, zc);
        }
      }
    }
    add(box(PATI_PROFILE[3][0] * 2, 0.34, wide, stepM), CX, Y + RISE - 0.17, zc);
  }

  // ---- The tower on the street side, with the fountain ----
  {
    const back = LANE[0][0] - WALL, front = back - TOWER.out, { half, top, niche, spring } = TOWER;
    // The front, its shoulders rounded, with an arched opening.
    const outline: [number, number][] = [[-half, 0], [half, 0], [half, top - 0.35]];
    for (let i = 1; i < 6; i++) { const a = (i / 6) * (Math.PI / 2); outline.push([half - 0.35 + Math.cos(a) * 0.35, top - 0.35 + Math.sin(a) * 0.35]); }
    outline.push([half - 0.35, top], [-half + 0.35, top]);
    for (let i = 5; i > 0; i--) { const a = (i / 6) * (Math.PI / 2); outline.push([-half + 0.35 - Math.cos(a) * 0.35, top - 0.35 + Math.sin(a) * 0.35]); }
    outline.push([-half, top - 0.35]);
    const arch = new THREE.Path();
    arch.moveTo(-niche, 0.02).lineTo(-niche, spring).absarc(0, spring, niche, Math.PI, 0, true).lineTo(niche, 0.02).lineTo(-niche, 0.02);
    add(slab(outline, front, back, renderM, render.tileMeters, arch));
    add(box(niche * 2, spring + niche, 0.05, M(0x8e9083, 0.95)), CX, Y + (spring + niche) / 2, back - 0.02);
    add(box(half * 2 - 0.4, 0.1, TOWER.out + 0.16, copingM), CX, Y + top + 0.05, (front + back) / 2);
    for (const s of [-1, 1]) {
      // The string course at the arch's spring, and the plinth.
      add(box(half - niche + 0.06, 0.16, 0.12, copingM), CX + s * (half + niche) / 2, Y + spring, front - 0.03);
      add(box(half - niche + 0.04, 0.42, 0.1, renderM), CX + s * (half + niche) / 2, Y + 0.21, front - 0.03);
    }
    // The fountain: a stone back with the date in a ring, a mask for the spout, and a shell basin.
    const stone = M(0x8b8f86, 0.9), iron = M(0x39433f, 0.7, 0.2), fz = back - 0.1;
    add(slab([[-0.36, 0], [0.36, 0], [0.3, 1.05], [0.42, 1.2], [0.36, 1.5], [0.2, 1.68], [-0.2, 1.68], [-0.36, 1.5], [-0.42, 1.2], [-0.3, 1.05]], fz - 0.1, fz + 0.08, stone, 1));
    const date = paintTexture((g, w, h) => {
      g.fillStyle = '#a5a89c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#39433f'; g.font = `700 ${h * 0.4}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('1912', w / 2, h / 2);
    }, 128, 128);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20), new THREE.MeshStandardMaterial({ map: date, roughness: 0.9 }));
    disc.rotation.y = Math.PI;
    add(disc, CX, Y + 1.38, fz - 0.108);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 20), iron), CX, Y + 1.38, fz - 0.11);
    const mask = sphere(0.1, iron, 10, 8);
    mask.scale.set(0.8, 1.25, 0.6);
    add(mask, CX, Y + 1.0, fz - 0.12);
    const basin = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(0xd8d3c6, 0.7, 0, { side: THREE.DoubleSide }));
    basin.scale.set(1, 0.6, 0.72);
    add(basin, CX, Y + 0.62, fz - 0.16);
    add(cyl(0.07, 0.11, 0.46, stone, 10), CX, Y + 0.23, fz - 0.16);
    // The marble plaque over it.
    add(box(0.92, 0.5, 0.03, M(0xe6e3dc, 0.5)), CX, Y + 2.35, fz + 0.05);
    add(box(1.06, 0.09, 0.07, iron), CX, Y + 2.58, fz + 0.04);
    for (const s of [-1, 1]) boxes.push({ x0: CX + (s < 0 ? -half : niche), x1: CX + (s < 0 ? -niche : half), z0: front, z1: back, top: Y + top, kind: 'wall' });
    boxes.push({ x0: CX - 0.36, x1: CX + 0.36, z0: fz - 0.36, z1: back, top: Y + 1.6, kind: 'fountain' });
  }

  // ---- The span: two lattice girders, floor beams and a boarded walk ----
  const z0 = LANE[0][1] + 0.02, z1 = LANE[1][0] - 0.02, len = z1 - z0, zc = (z0 + z1) / 2;
  const lo = B.y - 0.16, hi = B.y + 1.5, panels = 7, panel = len / panels;
  const iron = (w: number, h: number, d: number) => metric(w, h, d, red, 2);
  add(box(B.x1 - B.x0 - 0.04, 0.08, len, M(0x77716a, 0.92)), CX, B.y - 0.04, zc);
  for (const s of [-1, 1]) {
    const x = CX + s * (B.x1 - B.x0) / 2;
    // Chords: a flat plate on an upright one, as the angles read from a distance.
    for (const [y, up] of [[lo, 1], [hi, -1]] as const) {
      add(iron(0.24, 0.05, len + 0.5), x, y, zc);
      add(iron(0.06, 0.2, len + 0.5), x, y + up * 0.11, zc);
    }
    for (let i = 0; i <= panels; i++) {
      const z = z0 + i * panel, ends = i === 0 || i === panels;
      add(iron(ends ? 0.2 : 0.14, hi - lo, ends ? 0.2 : 0.07), x, (lo + hi) / 2, z);
      // Gusset plates where the braces meet the chords.
      for (const y of [lo + 0.2, hi - 0.2]) add(iron(0.05, 0.24, ends ? 0.3 : 0.38), x, y, z + (i === 0 ? 0.12 : i === panels ? -0.12 : 0));
      if (i === panels) break;
      const a = lo + 0.12, b = hi - 0.12, brace = Math.hypot(panel, b - a), tilt = Math.atan2(b - a, panel);
      for (const d of [-1, 1]) {
        const bar = iron(0.035, 0.1, brace);
        bar.rotation.x = d * tilt;
        add(bar, x + d * 0.025, (a + b) / 2, z + panel / 2);
      }
    }
    // Handrails inside, so nobody leans through the lattice.
    for (const h of [0.55, 1.0]) add(rod(new THREE.Vector3(x - s * 0.1, B.y + h, z0), new THREE.Vector3(x - s * 0.1, B.y + h, z1), 0.022, red, 6));
  }
  for (let i = 0; i <= panels; i++) add(iron(B.x1 - B.x0, 0.14, 0.1), CX, B.y - 0.15, z0 + i * panel);
  // The girders keep walkers on the deck; they only act at deck height, so walkers below pass. Their
  // colliders stand just outside the deck, flush with the ends of the stairs' walls.
  for (const s of [-1, 1]) {
    const x = s < 0 ? B.x0 : B.x1;
    boxes.push({ x0: s < 0 ? x - 0.16 : x, x1: s < 0 ? x : x + 0.16, z0: LANE[0][1], z1: LANE[1][0], top: B.y + 1.1, minY: B.y - 1, kind: 'wall' });
  }
}
