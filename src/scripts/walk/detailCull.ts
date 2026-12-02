/*
  Screen-size culling for small, far things. Wide views (down Carrer del Mar to the sea,
  over the town from the hill) put a few hundred small meshes on screen that cover only a
  handful of pixels each: rails, bollards, café chairs, palm crowns and people a couple of
  hundred meters off. Each is still a draw call. Every few frames this moves any mesh that
  would cover fewer than DETAIL_MIN_PX on screen to a layer the camera does not draw, and
  back once it grows again. It uses layers rather than `.visible`, which the game's own
  logic owns (districts streaming, people hiding beyond their range, quests).

  People are culled whole, by their figure's size, so nobody loses a limb before the rest.
  Before that, once a person is under PERSON_SNAPSHOT_PX tall, they are drawn as one merged
  snapshot of their pose (bakeRigSnapshot) instead of their dozen animated parts; it rides
  along as a child of the person, so they still walk and turn, only their limbs hold still.
*/
import * as THREE from 'three';
import { isTrackedPerson } from './personShadows.ts';
import { bakeRigSnapshot } from './bake.ts';

/** Smallest on-screen size (CSS px across) still drawn. */
export const DETAIL_MIN_PX = 4;
/** People shorter than this on screen (CSS px) are drawn as one merged snapshot of their pose. */
export const PERSON_SNAPSHOT_PX = 40;
const snapshots = new WeakMap<THREE.Object3D, THREE.Group>();
/** A person's figure, for culling them whole. */
const PERSON_R = 0.95;
const HIDDEN_LAYER = 30;

const sphere = new THREE.Sphere();
const camPos = new THREE.Vector3();
const tmp = new THREE.Vector3();

/** Whether something of radius r at distance d covers at least minPx on a viewport `heightPx` tall. */
export function bigEnough(r: number, d: number, fovDeg: number, heightPx: number, minPx = DETAIL_MIN_PX): boolean {
  if (d <= r) return true;
  const pxPerRad = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
  return (2 * r / d) * pxPerRad >= minPx;
}

function setDrawn(o: THREE.Object3D, drawn: boolean) {
  if (drawn) o.layers.enable(0);
  else { o.layers.disable(0); o.layers.enable(HIDDEN_LAYER); }
}

/** Re-sort the scene into drawn and too-small-to-draw. Returns how many meshes are culled. */
export function updateDetailCull(scene: THREE.Scene, camera: THREE.PerspectiveCamera, heightPx: number): number {
  camera.getWorldPosition(camPos);
  let culled = 0;
  const visit = (o: THREE.Object3D) => {
    if (!o.visible) return; // hidden by the game anyway; leave its layers alone
    if (isTrackedPerson(o)) {
      o.getWorldPosition(tmp);
      tmp.y += 0.9;
      const d = tmp.distanceTo(camPos);
      const drawn = bigEnough(PERSON_R, d, camera.fov, heightPx);
      // Small on screen: one merged, posed snapshot instead of the dozen-part rig.
      const far = drawn && !bigEnough(PERSON_R, d, camera.fov, heightPx, PERSON_SNAPSHOT_PX);
      let snap = snapshots.get(o);
      if (far && !snap) {
        snap = bakeRigSnapshot(o);
        o.add(snap);
        snapshots.set(o, snap);
      }
      o.traverse((c) => {
        if (!(c as THREE.Mesh).isMesh) return;
        const inSnap = !!snap && c.parent === snap;
        setDrawn(c, drawn && (inSnap ? far : !far));
      });
      if (!drawn) culled++;
      return;
    }
    const m = o as THREE.Mesh;
    if (m.isMesh && m.frustumCulled !== false && !m.userData.noCull) {
      const geo = m.geometry;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      sphere.copy(geo.boundingSphere!).applyMatrix4(m.matrixWorld);
      const drawn = bigEnough(sphere.radius, sphere.center.distanceTo(camPos), camera.fov, heightPx);
      setDrawn(m, drawn);
      if (!drawn) culled++;
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  return culled;
}
