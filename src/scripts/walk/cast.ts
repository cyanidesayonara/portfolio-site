/*
  A few people who stay in one place and do something with their hands: who is at the arcade
  (arcadeLife.ts) and in the booths (boothLife.ts). Places are in meters from a corner of theirs.
*/
import * as THREE from 'three';
import { holdAt, makePerson, NPC_SKINS, type Hold, type PersonModel, type Pose, type Reach } from './models';
import { collapseRig } from './bake';
import { inView } from './inView';

export interface Player {
  p: PersonModel;
  x: number; z: number; y: number; ry: number;
  /** Their size. */
  k: number;
  pose: Pose; speed: number; reach?: Reach;
  play?: (t: number, me: Player) => void;
}
type Look = Parameters<typeof makePerson>[0];
const HAIRS = [0x2a1d14, 0x6b4026, 0x1a1a1a, 0xb08850, 0x7a3a1e, 0x3a2418];

export function castOf(scene: THREE.Scene, from: { x: number; y: number; z: number }) {
  const players: Player[] = [], at = new THREE.Vector3(), held = holdAt(0, 0, 0, [1, 0, 0]);
  let frame = 0;
  return {
    players,
    /** `dress`: hang things on them before their parts are joined. */
    add(x: number, z: number, ry: number, look: Look, pose: Pose, more: Partial<Player> = {}, dress?: (p: PersonModel) => void) {
      const n = players.length, p = makePerson({ skin: NPC_SKINS[(n * 5 + 1) % NPC_SKINS.length], hair: HAIRS[n % HAIRS.length], prop: 'none', ...look });
      const me: Player = { p, x, z, y: 0, ry, k: p.group.scale.y, pose, speed: 0, ...more };
      p.group.position.set(from.x + x, from.y + me.y, from.z + z);
      p.group.rotation.y = ry;
      dress?.(p);
      p.animate(0, { speed: me.speed, pose, reach: me.reach });
      scene.add(collapseRig(p.group));
      players.push(me);
      return me;
    },
    /** A hold at a point of the place, turned into somebody's own space and size. It is the same one every time unless `to` is given. */
    grip(me: Player, x: number, y: number, z: number, tx: number, ty: number, tz: number, close: number, to: Hold = held) {
      const c = Math.cos(me.ry), s = Math.sin(me.ry), dx = x - me.x, dz = z - me.z;
      to.copy(at.set((dx * c - dz * s) / me.k, (y - me.y) / me.k, (dx * s + dz * c) / me.k));
      to.thumb.set(tx * c - tz * s, ty, tx * s + tz * c).normalize();
      to.close = close;
      return to;
    },
    own: () => holdAt(0, 0, 0, [1, 0, 0]),
    /** Shown from `far` and moving from `near`, by how far off the dog is. Farther than 12 m each of them only moves on every second or third frame, in turn. */
    update(time: number, d: number, near: number, far: number) {
      frame++;
      const every = d < 12 ? 1 : d < 24 ? 2 : 3;
      players.forEach((q, i) => {
        q.p.group.visible = d < far;
        if (d > near || (frame + i) % every || !inView(q.p.group)) return;
        q.p.animate(time, { speed: q.speed, pose: q.pose, reach: q.reach, busy: !!q.play });
        q.play?.(time, q);
      });
    },
  };
}
