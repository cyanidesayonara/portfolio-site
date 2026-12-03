/*
  Shadow LOD for people. A person is about a dozen meshes (the rig's limbs stay separate
  so they can animate), and every one that casts a shadow is drawn again in the shadow
  pass. The sun's shadow box reaches about 34 m around Millie, so on a busy street the
  townsfolk's shadows alone cost a few hundred draw calls (368 of 916 at the top of Carrer
  del Mar). Only people near Millie keep their shadows; farther out they are small enough
  that nobody misses them.

  makePerson() registers every person; the game calls updatePersonShadows() once a frame.
  A person is only touched when they cross the radius, so steady frames cost a distance
  check each.
*/
import type * as THREE from 'three';

/** People closer than this to Millie (m, on the ground plane) cast shadows; farther ones get a blob (personBlobs.ts). */
export const PERSON_SHADOW_R = 14;
const HYST = 1.5;

interface Tracked {
  group: THREE.Object3D;
  /** Meshes that cast when the person is near; found on the first switch (after collapseRig). */
  casters: THREE.Mesh[] | null;
  near: boolean;
}

const tracked: Tracked[] = [];
const exempt = new WeakSet<THREE.Object3D>();
const pos = { x: 0, y: 0, z: 0 };

const people = new WeakSet<THREE.Object3D>();

export function trackPersonShadows(group: THREE.Object3D): void {
  tracked.push({ group, casters: null, near: true });
  people.add(group);
}

/** Whether this object is a person's root group (detailCull.ts culls people whole). */
export function isTrackedPerson(o: THREE.Object3D): boolean {
  return people.has(o);
}

/** Keep this person's shadows on whatever the distance (Millie's human). */
export function exemptPersonShadows(group: THREE.Object3D): void {
  exempt.add(group);
}

function worldXZ(o: THREE.Object3D) {
  const e = o.matrixWorld.elements;
  pos.x = e[12];
  pos.z = e[14];
  return pos;
}

/** Switch people's shadows on near (x, z) and off beyond PERSON_SHADOW_R. Returns how many cast. */
export function updatePersonShadows(x: number, z: number, r = PERSON_SHADOW_R): number {
  let casting = 0;
  for (let i = tracked.length - 1; i >= 0; i--) {
    const t = tracked[i];
    if (exempt.has(t.group)) continue;
    // Not in the scene right now (its district is unloaded): skip it until it is back.
    let root: THREE.Object3D = t.group;
    while (root.parent) root = root.parent;
    if (!(root as THREE.Scene).isScene) continue;
    const p = worldXZ(t.group);
    const d = Math.hypot(p.x - x, p.z - z);
    const near = t.near ? d < r + HYST : d < r - HYST;
    if (near !== t.near) {
      if (!t.casters) {
        t.casters = [];
        t.group.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.castShadow) t.casters!.push(m);
        });
      }
      for (const m of t.casters) m.castShadow = near;
      t.near = near;
    }
    if (near) casting++;
  }
  return casting;
}

/** People currently past the shadow radius and in the scene (for their blob shadows). */
export function* shadowlessPeople(): Generator<THREE.Object3D> {
  for (const t of tracked) {
    if (t.near || exempt.has(t.group)) continue;
    let root: THREE.Object3D = t.group;
    let shown = true;
    while (root.parent) { if (!root.visible) shown = false; root = root.parent; }
    if (shown && t.group.visible && (root as THREE.Scene).isScene) yield t.group;
  }
}

/** For tests: forget everything registered. */
export function resetPersonShadows(): void {
  tracked.length = 0;
}
