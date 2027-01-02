/*
  Defers creating distant districts' runtime actors (people, dogs, boats, cats)
  until Millie walks near them, so startup only builds what is around spawn.
*/

export interface LazyLife<T> {
  /** The built instance, or null while Millie is still far away. */
  readonly live: T | null;
  /** Build immediately if not yet built (for walktest hooks or waking on approach). */
  ensure(): T;
  /** Build and return the instance once (x, z) is within `wakeR` of the district anchor. */
  wake(x: number, z: number): T | null;
  /** Record saved progress keys; applied immediately if live, or on wake. */
  restore(keys: Set<string>): void;
}

export function createLazyLife<T extends { restore?: (keys: Set<string>) => void }>(
  anchor: { x: number; z: number },
  wakeR: number,
  build: () => T,
  onWake?: (inst: T) => void,
): LazyLife<T> {
  let inst: T | null = null;
  let pendingDone: Set<string> | null = null;
  const wakeR2 = wakeR * wakeR;

  const ensure = (): T => {
    if (!inst) {
      inst = build();
      if (pendingDone) {
        inst.restore?.(pendingDone);
        pendingDone = null;
      }
      onWake?.(inst);
    }
    return inst;
  };

  return {
    get live() { return inst; },
    ensure,
    wake(x: number, z: number) {
      if (inst) return inst;
      const dx = x - anchor.x, dz = z - anchor.z;
      return dx * dx + dz * dz < wakeR2 ? ensure() : null;
    },
    restore(keys: Set<string>) {
      if (inst) inst.restore?.(keys);
      else pendingDone = new Set(keys);
    },
  };
}
