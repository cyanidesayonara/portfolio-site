/*
  Pure layout for the /walk?v2 pipicàs (fenced, off-leash dog parks), as in v1:
  a low fence round the grass with one gate, and a bench outside the gate where the
  human waits while Millie runs free. Driven by each `pipica` anchor's meta:
    area: the id of the surface the park covers (defaults to the anchor id)
    gate: which side the gate is on ('x0' | 'x1' | 'z0' | 'z1')
    gateAt: optional position of the gate's center along that side (defaults to the middle)
  Zero Three.js imports so node --test and a Godot exporter can read it directly.
*/
import type { BoundsV2, TownMapV2 } from './schema';

export type PipicaSide = 'x0' | 'x1' | 'z0' | 'z1';

/** A straight fence run from (ax, az) to (bx, bz). */
export type FenceSegV2 = [number, number, number, number];

export interface PipicaV2 {
  id: string;
  district: string;
  rect: BoundsV2;
  side: PipicaSide;
  /** The gap in the fence. */
  gate: { x: number; z: number; halfW: number };
  /** Just outside the gate: where Millie comes out and the leash clips back on. */
  outside: { x: number; z: number };
  /** The human's bench beside the gate, facing the park. Heading is atan2(dz, dx). */
  bench: { x: number; z: number; heading: number };
  fence: FenceSegV2[];
}

export const PIPICA_GATE_HALF_W = 1.3;
/** Visible rails stop at 1.2 m; the collider stands a little taller so a jump can't clear it. */
export const PIPICA_FENCE_H = 1.2;
export const PIPICA_FENCE_COLLIDER_H = 1.65;
const BENCH_OUT = 2.2;
const BENCH_ALONG = 3.0;

const SIDES: readonly PipicaSide[] = ['x0', 'x1', 'z0', 'z1'];

export function pipicasV2(map: TownMapV2): PipicaV2[] {
  const out: PipicaV2[] = [];
  for (const d of map.districts) {
    for (const a of d.anchors) {
      if (a.kind !== 'pipica') continue;
      const areaId = String(a.meta?.area ?? a.id);
      const s = d.surfaces.find((q) => q.id === areaId);
      if (!s) continue;
      const side = (SIDES as readonly string[]).includes(String(a.meta?.gate)) ? (a.meta!.gate as PipicaSide) : 'z1';
      const rect: BoundsV2 = { x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1 };
      const alongX = side === 'z0' || side === 'z1';
      const lo = alongX ? rect.x0 : rect.z0;
      const hi = alongX ? rect.x1 : rect.z1;
      const halfW = PIPICA_GATE_HALF_W;
      const at = Math.max(lo + halfW + 0.5, Math.min(hi - halfW - 0.5, Number(a.meta?.gateAt ?? (lo + hi) / 2)));
      const edge = rect[side];
      // Outward normal of the gate side.
      const nx = side === 'x0' ? -1 : side === 'x1' ? 1 : 0;
      const nz = side === 'z0' ? -1 : side === 'z1' ? 1 : 0;
      const gate = alongX ? { x: at, z: edge, halfW } : { x: edge, z: at, halfW };
      const outside = { x: gate.x + nx * 1.2, z: gate.z + nz * 1.2 };
      // The bench sits beside the gate on the side with more room along the fence.
      const dir = at - lo > hi - at ? -1 : 1;
      const bx = alongX ? at + dir * BENCH_ALONG : edge + nx * BENCH_OUT;
      const bz = alongX ? edge + nz * BENCH_OUT : at + dir * BENCH_ALONG;
      const bench = { x: bx, z: bz, heading: Math.atan2(-nz, -nx) };

      const fence: FenceSegV2[] = [];
      const run = (s0: PipicaSide, a0: number, a1: number) => {
        if (a1 - a0 < 0.05) return;
        if (s0 === 'z0' || s0 === 'z1') fence.push([a0, rect[s0], a1, rect[s0]]);
        else fence.push([rect[s0], a0, rect[s0], a1]);
      };
      for (const sd of SIDES) {
        const along = sd === 'z0' || sd === 'z1';
        const l = along ? rect.x0 : rect.z0;
        const h = along ? rect.x1 : rect.z1;
        if (sd === side) {
          run(sd, l, at - halfW);
          run(sd, at + halfW, h);
        } else {
          run(sd, l, h);
        }
      }
      out.push({ id: a.id, district: d.id, rect, side, gate, outside, bench, fence });
    }
  }
  return out;
}

/** Index of the pipicà containing (x, z), or -1. */
export function pipicaAtV2(list: readonly PipicaV2[], x: number, z: number): number {
  for (let i = 0; i < list.length; i++) {
    const r = list[i].rect;
    if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return i;
  }
  return -1;
}
