/*
  A streamable district built only from its layout data: paving along its streets and
  procedural blocks (layout.ts). Used for town fabric that has no quests of its own yet,
  like the streets between La Fàbrica and Canal i Galeria. A district can also carve
  holes in its paving for metro stairwells, which the resident level builds.
*/
import { layAvenue } from './avenue';
import { AVENUE_HALF } from './avenueGeom';
import { ownRng } from './textures';
import { AVENUE_BACK_MOUTHS, AVENUE_MOUTHS, AVENUE_ZEBRAS } from './townRoadsGeom';
import { freeTree } from './world';
import * as THREE from 'three';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps } from './bake';
import { buildDistrictBlocksSteps, type DistrictData, type InstanceSink, type MetroDef } from './layout';
import { groundAroundMetro } from './metro';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, Surface } from './level';

export interface BlocksEnv {
  groundY: number;
  grid: ColliderGrid;
  layout: DistrictData;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;
  newInstancer: () => InstanceSink & { build(assign: (x: number, z: number) => THREE.Object3D): void };
  mats: {
    panot: THREE.Material; panotTile: number;
    wall: THREE.MeshStandardMaterial;
    litWindow: THREE.Material;
    darkWindow: THREE.Material;
    iron: THREE.Material;
  };
  /** Metro stairwells inside this district's paving. */
  metros?: MetroDef[];
  /** Ground surface (paving unless given, e.g. sand in a pipicà). */
  surface?: (x: number, z: number) => Surface;
  /** Extra build steps after the paving and blocks (squares, props, pipicàs), in world coordinates. */
  extra?: (root: THREE.Group, builder: DirectBuilder, inst: InstanceSink) => Generator<void, void, void>;
  /** Where the bake's 36 m rows start (the middle of the district unless given), to avoid thin slivers. */
  bakeZ?: number;
}

/** Axis-aligned paving rectangles along a district's streets (two-point, axis-aligned streets only). */
function streetRects(d: DistrictData): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const s of d.streets) {
    const [[ax, az], [bx, bz]] = s.points as [number, number][];
    const h = s.width / 2;
    if (az === bz && s.road) for (const [z0, z1] of [[az - h, az - AVENUE_HALF], [az + AVENUE_HALF, az + h]]) out.push([Math.min(ax, bx), Math.max(ax, bx), z0, z1]);
    else if (az === bz) out.push([Math.min(ax, bx), Math.max(ax, bx), az - h, az + h]);
    else {
      // A street that the avenue cuts across is paved up to its pavements on both sides.
      let z = Math.min(az, bz);
      const end = Math.max(az, bz);
      for (const r of d.streets) if (r.road) { const m = r.points[0][1], w = r.width / 2; if (m - w > z && m + w < end) { out.push([ax - h, ax + h, z, m - w]); z = m + w; } }
      out.push([ax - h, ax + h, z, end]);
    }
  }
  return out;
}

export function makeBlocksDistrict(env: BlocksEnv): District {
  const L = env.layout;
  const d: District = {
    id: L.id,
    label: L.label,
    bounds: L.bounds,
    root: new THREE.Group(),
    floor: () => env.groundY,
    surface: (x, z) => env.surface?.(x, z) ?? 'paving',
    built: false,
    baked: false,
    state: 'standin',
    build: () => build(),
    bake: () => bakeSteps(d.root, env.bakeZ ?? (L.bounds.z0 + L.bounds.z1) / 2),
    unload: () => {
      freeTree(d.root);
      d.root.clear();
    },
  };
  d.root.name = L.id;

  function* build(): Generator<void, void, void> {
    const { groundY: Y, grid, mats } = env, r = ownRng(L.id);
    for (const [x0, x1, z0, z1] of streetRects(L)) {
      const holes = (env.metros ?? []).filter((m) => m.x0 > x0 && m.x1 < x1 && m.z0 > z0 && m.z1 < z1);
      const pieces = holes.length ? groundAroundMetro(x0, x1, z0, z1, holes[0]) : [[x0, x1, z0, z1] as [number, number, number, number]];
      for (const [gx0, gx1, gz0, gz1] of pieces) d.root.add(env.ground(gx0, gx1, gz0, gz1, Y + 0.002, mats.panot, mats.panotTile));
    }
    for (const s of L.streets) if (s.road) layAvenue(d.root, env.ground, Y, Math.min(s.points[0][0], s.points[1][0]), Math.max(s.points[0][0], s.points[1][0]), s.points[0][1], AVENUE_ZEBRAS.map((c) => [c.x0, c.x1] as const), AVENUE_MOUTHS, undefined, AVENUE_BACK_MOUTHS);
    yield;
    const builder = new DirectBuilder((L.bounds.z0 + L.bounds.z1) / 2);
    const inst = env.newInstancer();
    const boxes: BoxCollider[] = [];
    const blocks = buildDistrictBlocksSteps(L, {
      groundY: Y, builder, wallMat: mats.wall, inst, boxes,
      litWindowMat: mats.litWindow, darkWindowMat: mats.darkWindow, ironMat: mats.iron, r,
    });
    while (!blocks.next().done) yield;
    for (const b of boxes) grid.addBox(b);
    if (env.extra) yield* env.extra(d.root, builder, inst);
    const flush = builder.flushSteps(d.root);
    while (!flush.next().done) yield;
    inst.build(() => d.root);
  }
  return d;
}
