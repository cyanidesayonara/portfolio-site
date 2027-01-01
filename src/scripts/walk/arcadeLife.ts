/*
  Who is at the arcade, and what they play: a kid in a racer, another on the dance floor, two at
  air hockey, two at the futbolín, a couple of teens round the pool table, somebody at the claw
  machine and a clerk at the prizes. The games run as a function of the time, so nothing has to
  be kept: hands follow the puck, the bars and the wheel. Only played with the dog about.
*/
import * as THREE from 'three';
import { holdAt, makePerson, NPC_SKINS, type Hold, type PersonModel, type Pose, type Reach } from './models';
import { collapseRig } from './bake';
import { CLAW, HALL, PRIZES, fixture } from './arcadeGames';
import { FUTBOL, HOCKEY, makeCue, RACER } from './arcadeMachines';
import type { ArcadeParts } from './arcade';

/** From the middle of a striker to the cushion, and as far to the sides as the puck goes. */
const PUCK = { x: 0.97, z: 0.5 };
/** Seconds from one end to the other. */
const LEG = 0.85;
const mix = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
/** Where the puck is met on its `k`th trip, across the table. */
export const metAt = (k: number) => 0.3 * Math.sin(k * 2.4) + 0.08 * Math.sin(k * 5.1);
/** The puck at `t`: every trip ends at the other striker, and every third goes in off the cushion. */
export function puckAt(t: number) {
  const k = Math.floor(t / LEG), f = t / LEG - k, way = k % 2 ? -1 : 1, from = metAt(k), to = metAt(k + 1);
  const wall = k % 3 === 0 ? (k % 2 ? 1 : -1) : 0, aim = wall ? wall * 2 * PUCK.z - to : to;
  let z = mix(from, aim, f);
  if (wall && Math.abs(z) > PUCK.z) z = wall * 2 * PUCK.z - z;
  return { x: way * mix(-PUCK.x + 0.1, PUCK.x - 0.1, f), z, k, f };
}

interface Player { p: PersonModel; x: number; z: number; y: number; ry: number; k: number; pose: Pose; speed: number; reach?: Reach; play?: (t: number, me: Player) => void }

export function createArcadeLife(scene: THREE.Scene, hall: { x: number; z: number; y: number; parts: ArcadeParts }) {
  const { parts } = hall, players: Player[] = [];
  const at = new THREE.Vector3(), thumb = new THREE.Vector3(), held = holdAt(0, 0, 0, [1, 0, 0]);
  const pick = <T,>(a: readonly T[], i: number) => a[i % a.length];
  let n = 0;
  const KID_HAIRS = [0x2a1d14, 0x6b4026, 0x1a1a1a, 0xb08850, 0x7a3a1e, 0x3a2418];
  const add = (x: number, z: number, ry: number, look: Parameters<typeof makePerson>[0], pose: Pose, more: Partial<Player> = {}) => {
    const p = makePerson({ skin: pick(NPC_SKINS, n * 5 + 1), hair: pick(KID_HAIRS, n), prop: 'none', ...look });
    n++;
    const me: Player = { p, x, z, y: 0, ry, k: p.group.scale.y, pose, speed: 0, ...more };
    p.group.position.set(hall.x + x, hall.y + 0.02 + me.y, hall.z + z);
    p.group.rotation.y = ry;
    p.animate(0, { speed: me.speed, pose, reach: me.reach });
    scene.add(collapseRig(p.group));
    players.push(me);
    return me;
  };
  /** A hold at a point of the tent, for one player: turned into their own space and size. */
  const grip = (me: Player, x: number, y: number, z: number, tx: number, ty: number, tz: number, close: number, to: Hold = held) => {
    const c = Math.cos(me.ry), s = Math.sin(me.ry), dx = x - me.x, dz = z - me.z;
    at.set((dx * c - dz * s) / me.k, (y - me.y - 0.02) / me.k, (dx * s + dz * c) / me.k);
    thumb.set(tx * c - tz * s, ty, tx * s + tz * c).normalize();
    to.copy(at); to.thumb.copy(thumb); to.close = close;
    return to;
  };
  const own = () => holdAt(0, 0, 0, [1, 0, 0]);
  const AWAY = Math.PI / 2, kid = { height: 0.7, shorts: true } as const;

  // At the claw machine, one hand on the stick and the other over the button.
  {
    const me = add(CLAW.x + CLAW.player.x, HALL.line + CLAW.player.z, AWAY, { top: 0x8fb3c9, hairStyle: 'ponytail', build: 'f', casual: true, height: 0.97 }, 'stand');
    const spot = (o: { x: number; y: number; z: number }, up: number, th: [number, number, number], close: number) => grip(me, CLAW.x + o.x, o.y + up, HALL.line + o.z, ...th, close, own());
    me.reach = [spot(CLAW.button, 0.05, [1, 0, -0.3], 0.3), spot(CLAW.stick, 0, [-0.2, 1, -0.25], 0.9)];
  }
  // In the first racer, hands on the wheel.
  {
    const f = fixture('racer-1'), wheel = parts.racers[0].wheel, tilt = -0.45, me = add(f.x + RACER.seat.z + 0.02, f.z, Math.PI, { ...kid, top: 0xffb020, trousers: 0x2a3a5c, hairStyle: 'short' }, 'sit');
    me.y = RACER.seat.y - 0.46 * me.k;
    me.play = (t) => {
      const a = 0.5 * Math.sin(t * 1.3) + 0.25 * Math.sin(t * 2.9 + 1);
      wheel.rotation.z = a;
      for (const i of [0, 1] as const) {
        // On the wheel, in the machine's own space: x to its left as the driver sees it.
        const side = i ? 1 : -1, b = a + (side > 0 ? 0.25 : Math.PI - 0.25), ux = Math.cos(b) * RACER.wheel.r, uy = Math.sin(b) * RACER.wheel.r;
        const mx = ux, my = RACER.wheel.y + uy * Math.cos(tilt), mz = RACER.wheel.z + uy * Math.sin(tilt);
        const tx = -Math.sin(b) * side, ty = Math.cos(b) * side;
        // The machine faces +x: its z is the tent's x, and its x runs back along the tent's z.
        me.p.take(i, grip(me, f.x + mz, my, f.z - mx, ty * Math.sin(tilt), ty * Math.cos(tilt), -tx, 1));
      }
      me.p.torso.rotation.x += a * 0.12;
    };
  }
  // On the dance floor, in front of the arrows on the screen.
  {
    const f = fixture('dancer'), me = add(f.x - 0.6, f.z, Math.PI, { ...kid, height: 0.78, top: 0xe5487a, trousers: 0x3d73c7, hairStyle: 'ponytail', build: 'f' }, 'walk', { speed: 1.5, y: 0.1 });
    me.play = (t) => {
      const beat = t * 2.1, hop = Math.abs(Math.sin(beat * Math.PI)), on = Math.floor(beat);
      me.p.group.position.y = hall.y + 0.02 + me.y + hop * 0.06;
      me.p.group.rotation.y = me.ry + 0.4 * Math.sin(beat * Math.PI * 0.5);
      parts.pads.forEach((m, i) => m.color.setHex([0xff6f9f, 0x4fe3d2, 0xffc552, 0x9c8bff][i]).multiplyScalar((on * 7 + (on >> 2)) % 4 === i ? 1 : 0.35));
    };
  }
  // Air hockey: the near hand leans on the rim and the other plays.
  {
    const f = fixture('hockey'), { puck, strikers } = parts.hockey;
    for (const s of [-1, 1] as const) {
      const hit = s > 0 ? 1 : 0;
      const me = add(f.x + s * (HOCKEY.x + 0.24), f.z, s > 0 ? Math.PI : 0, { ...kid, height: s > 0 ? 0.74 : 0.68, top: s > 0 ? 0x1fc9b7 : 0xd9403a, trousers: s > 0 ? 0x2a2f3d : 0x6b7f52, hairStyle: s > 0 ? 'bun' : 'short', build: s > 0 ? 'f' : undefined }, 'stand');
      me.play = (t) => {
        const { k, f: go } = puckAt(t), mine = k % 2 === (hit ? 0 : 1), next = mine ? k + 1 : k, goal = metAt(next), last = metAt(mine ? k - 1 : k);
        // Over to where it will come, a quick push as it arrives, and back.
        const ease = mine ? THREE.MathUtils.smoothstep(go, 0.1, 0.8) : 1, push = mine ? clamp((go - 0.86) / 0.14, 0, 1) : clamp(1 - go / 0.3, 0, 1);
        const z = mine ? mix(metAt(k - 1), goal, ease) : last, x = s * (PUCK.x + 0.05 - push * 0.1 + 0.02);
        strikers[hit].position.x = x; strikers[hit].position.z = z;
        me.p.group.position.z = hall.z + f.z + z * 0.5;
        me.z = f.z + z * 0.5;
        me.p.torso.rotation.z -= 0.28; me.p.head.rotation.z += 0.05;
        me.p.take(1, grip(me, f.x + x, HOCKEY.y + 0.105, f.z + z, 0, 0.25, s, 0.75));
        // Over the table, with the other hand on the rim.
        me.p.take(0, grip(me, f.x + s * (HOCKEY.x + 0.01), HOCKEY.y + 0.085, me.z + s * 0.2, 0, 0, -s, 0.3));
      };
    }
    const first = players[players.length - 1].play!;
    players[players.length - 1].play = (t, me) => { const at = puckAt(t); puck.position.x = at.x; puck.position.z = at.z; first(t, me); };
  }
  // The futbolín: two hands on two bars each, turning their wrists.
  {
    const f = fixture('futbolin'), { rods, ball } = parts.futbolin;
    const bars = [[1, 3], [4, 6]];
    const spin = (t: number, r: number) => { const q = (t * 0.55 + r * 0.37) % 1; return 0.25 * Math.sin(t * 1.7 + r * 2.2) + (q < 0.16 ? Math.sin((q / 0.16) * Math.PI * 2) * 0.9 : 0); };
    const slide = (t: number, r: number) => 0.045 * Math.sin(t * 1.9 + r * 1.3);
    bars.forEach((mine, side) => {
      const s = side ? -1 : 1, mid = (mine[0] + mine[1]) / 2;
      const me = add(f.x + (mid - 3.5) * FUTBOL.gap, f.z + s * (FUTBOL.grip + 0.34), s > 0 ? AWAY : -AWAY, { ...kid, height: side ? 0.76 : 0.7, top: side ? 0xf4f1ea : 0x8bcb3c, trousers: side ? 0x3d73c7 : 0x4a3b32, hairStyle: side ? 'curly' : 'short' }, 'stand');
      me.play = (t) => {
        me.p.torso.rotation.z -= 0.14; me.p.head.rotation.z -= 0.1;
        for (const r of mine) { rods[r].rotation.z = spin(t, r); rods[r].position.z = slide(t, r); }
        for (const i of [0, 1] as const) {
          // Facing the table, the left hand has the bar on their left.
          const r = s > 0 ? mine[i] : mine[1 - i], turn = spin(t, r) * 0.35;
          me.p.take(i, grip(me, f.x + (r - 3.5) * FUTBOL.gap, FUTBOL.rodY, f.z + s * (FUTBOL.grip + 0.02) + slide(t, r), (i ? -1 : 1) * s * Math.cos(turn) * 0.45, 0.25, -s, 1));
        }
        if (!side) { const k = t * 0.9; ball.position.set(0.52 * Math.sin(k * 1.3) * Math.cos(k * 0.31), 0.717, 0.26 * Math.sin(k * 1.9 + 1)); ball.rotation.set(t * 9, 0, t * 7); }
      };
    });
  }
  // Two teens at the pool table: one waits with a cue, the other looks at the table.
  {
    const f = fixture('pool'), cue = makeCue(), teen = add(f.x + 0.55, f.z + 1.05, AWAY + 0.25, { height: 0.9, top: 0x2b334c, trousers: 0x6b7f9c, hairStyle: 'curly', casual: true }, 'stand');
    cue.position.set(teen.x - 0.28, 0.02, teen.z - 0.16);
    const all = new THREE.Group(); all.add(cue); all.position.set(hall.x, hall.y, hall.z); scene.add(all);
    teen.reach = [grip(teen, teen.x - 0.28, 1.12, teen.z - 0.16, 0, 1, 0, 1, own()), null];
    add(f.x - 0.75, f.z + 1.12, AWAY - 0.35, { height: 0.88, top: 0x8f7bff, trousers: 0x2a2f3d, hairStyle: 'long', build: 'f', prop: 'phone', casual: true }, 'phone');
  }
  // Somebody to hand out the prizes.
  add(PRIZES.clerk.x, PRIZES.clerk.z, Math.PI, { height: 0.98, top: 0xc9553f, trousers: 0x232c46, hairStyle: 'bun', build: 'f', casual: true }, 'stand');

  const near = { x: hall.x, z: hall.z - HALL.d / 2 };
  return {
    people: players.map((q) => q.p),
    update(time: number, dog: { x: number; z: number }) {
      const d = Math.hypot(near.x - dog.x, near.z - dog.z), seen = d < 80;
      for (const q of players) {
        q.p.group.visible = seen;
        if (d > 45) continue;
        q.p.animate(time, { speed: q.speed, pose: q.pose, reach: q.reach, busy: !!q.play });
        q.play?.(time, q);
      }
      if (d < 45) parts.moles.forEach((m, i) => { const u = (time * 0.5 + i * 0.37) % 1; m.position.y = 0.66 + 0.13 * THREE.MathUtils.smoothstep(Math.sin(u * Math.PI * 2), 0.1, 0.8); });
    },
  };
}
