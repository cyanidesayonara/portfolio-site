/*
  What a street district puts on its pavements, each with its collider: lamps, plane trees and small street
  trees, benches. World coordinates; `y` is over the group's own ground. Used by cotonifici.ts and tarradellas.ts.
*/
import * as THREE from 'three';
import { addTreeCurb, put } from './civicKit';
import type { BoxCollider, CircleCollider } from './level';
import { makeBench, makePlaneTree } from './models';
import { makeCoastalTree, makeLanternPost } from './props';
import type { ColliderGrid } from './world';

type Spots = readonly (readonly [number, number])[];
export type StreetKit = ReturnType<typeof streetKit>;

export function streetKit(grid: ColliderGrid, Y: number, lampGlass: THREE.Material, district: string) {
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, district });
  const addCircle = (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const c: CircleCollider = { x, z, r, top, kind, canPee, canWhirl, marked: false, district };
    if (canWhirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
    else if (['bench', 'fountain'].includes(kind)) c.obstacle = { x, z, r, kind: 'furniture' };
    grid.addCircle(c);
  };
  return {
    groundY: Y, addBox, addCircle,
    *lamps(g: THREE.Object3D, spots: Spots) {
      for (const [x, z] of spots) {
        const lamp = makeLanternPost();
        lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = lampGlass; });
        put(g, lamp.group, x, 0, z);
        addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
        addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
        yield;
      }
    },
    *planes(g: THREE.Object3D, spots: Spots, seed: number, curb = false) {
      for (const [i, [x, z]] of spots.entries()) {
        if (curb) addTreeCurb(g, x, z);
        const t = makePlaneTree(seed + i);
        put(g, t.group, x, 0, z, (seed + i) * 1.7);
        addCircle(x, z, t.radius, Y + 5, 'tree', true, false);
        yield;
      }
    },
    *streetTrees(g: THREE.Object3D, spots: Spots, seed: number) {
      for (const [i, [x, z]] of spots.entries()) {
        put(g, makeCoastalTree(seed + i).group, x, 0, z);
        addCircle(x, z, 0.5, Y + 4.6, 'tree', true, false);
        yield;
      }
    },
    bench(g: THREE.Object3D, x: number, z: number, ry: number) {
      put(g, makeBench(), x, 0, z, ry);
      const side = Math.abs(Math.sin(ry)) > 0.5, a = side ? 0.35 : 0.95, b = side ? 0.95 : 0.35;
      addBox({ x0: x - a, x1: x + a, z0: z - b, z1: z + b, top: Y + 0.5, kind: 'bench' });
    },
  };
}
