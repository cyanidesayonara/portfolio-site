/*
  The boat yard between the rise and the pier (ICGC aerial): a gray concrete yard a level below everything
  around it, with boats laid up on trestles along the rise's wall, cars on the pier's side and at the sea end, a low
  wall on its open sides and rocks outside that. A tunnel under the pier leads out to the harbor's street. In the marina's local
  frame, built and unloaded with it.
*/
import * as THREE from 'three';
import { put } from './civicKit';
import { makeMooredBoat } from './boats';
import { M, box } from './models';
import type { DirectBuilder } from './meshbuilder';
import type { BoxCollider } from './level';
import { MARINA_GROUND_Y as Y, YARD, YARD_BOATS, YARD_CARS } from './marinaGeom';
import { makeCar } from './vehicles';

export function buildBoatYard(root: THREE.Object3D, env: {
  floor: THREE.Mesh; builder: DirectBuilder; botY: number; quay: number; coping: number;
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
}) {
  const { builder, botY, quay, coping, addBox } = env, { x0, x1, z0, z1, y } = YARD;
  env.floor.userData.baked = true;
  root.add(env.floor);
  builder.addBox(x0, botY, z0, x1, y - 0.01, z1, quay, { skipBottom: true });
  // The quay's face on the land side, with its coping, and the low wall toward the sea and the rocks.
  builder.addBox(x0 - 0.3, botY, z1 - 0.1, x1, Y - 0.12, z1 + 0.2, 0xcfc8ba, { skipBottom: true });
  builder.addBox(x0 - 0.3, Y - 0.12, z1 - 0.18, x1, Y + 0.02, z1 + 0.2, coping);
  const wall = (ax: number, az: number, bx: number, bz: number) => {
    builder.addBox(ax, botY, az, bx, Y - 0.1, bz, 0xcfc8ba, { skipBottom: true });
    builder.addBox(ax - 0.05, Y - 0.1, az - 0.05, bx + 0.05, Y + 0.02, bz + 0.05, coping);
    addBox({ x0: ax, x1: bx, z0: az, z1: bz, top: Y + 1.6, kind: 'wall' });
  };
  wall(x0 - 0.35, z0 - 0.35, x1, z0);
  wall(x0 - 0.35, z0, x0, -45.7);
  addBox({ x0: x0 - 0.35, x1: x0, z0: -45.7, z1, top: Y + 1.6, kind: 'wall' });
  // Painted bays, along the pier's wall and at the sea end.
  const paint = (ax: number, az: number, bx: number, bz: number) => builder.addBox(ax, y + 0.004, az, bx, y + 0.014, bz, 0xe3e0d6, { cast: false });
  paint(x1 - 2.3, -48.05, x1 - 2.2, -27.95);
  for (let z = -28; z > -49; z -= 5) paint(x1 - 2.3, z - 0.05, x1 - 0.2, z + 0.05);
  for (let x = x0 + 1; x < x1 - 4; x += 2.6) paint(x - 0.05, z0 + 0.2, x + 0.05, z0 + 5);
  const wood = M(0x8a6844, 0.9);
  for (const [x, z, ry, color, kind] of YARD_BOATS) {
    const b = makeMooredBoat(color, kind);
    put(root, b, x, y + 0.78, z, ry);
    // Trestles across the keel.
    for (const s of [-1.35, 0.95]) {
      const at = x + Math.sin(ry) * s;
      put(root, box(0.2, 0.42, 1.5, wood), at, y + 0.21, z);
      for (const e of [-1, 1]) put(root, box(0.12, 0.85, 0.12, wood), at, y + 0.42, z + e * 0.72);
    }
    addBox({ x0: x - 3.4, x1: x + 3.2, z0: z - 1.1, z1: z + 1.1, top: y + 2.4, kind: 'boat' });
  }
  for (const [x, z, paint, ry] of YARD_CARS) {
    put(root, makeCar('car', paint, false), x, y, z, ry);
    addBox({ x0: x - 0.86, x1: x + 0.86, z0: z - 2.05, z1: z + 2.05, top: y + 1.4, kind: 'car' });
  }
}
