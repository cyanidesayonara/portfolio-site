/*
  Screen-size culling for small, far things. Wide views (down Carrer del Mar to the sea,
  over the town from the hill) put a few hundred small meshes on screen that cover only a
  handful of pixels each: rails, bollards, café chairs, palm crowns and people a couple of
  hundred meters off. Each is still a draw call. Every few frames this moves any mesh that
  would cover fewer than DETAIL_MIN_PX on screen to a layer the camera does not draw, and
  back once it grows again. It uses layers rather than `.visible`, which the game's own
  logic owns (districts streaming, people hiding beyond their range, quests).

  People are culled whole, by their figure's size, so nobody loses a limb before the rest;
  their size on screen also picks how finely their body is drawn (makePerson's `detail`).
*/
import * as THREE from 'three';
import { isTrackedPerson } from './personShadows.ts';

/** Smallest on-screen size (CSS px across) still drawn. */
export const DETAIL_MIN_PX = 4;
/** A person's figure, for culling them whole. */
const PERSON_R = 0.95;
const HIDDEN_LAYER = 30;

const sphere = new THREE.Sphere(), group = new THREE.Sphere();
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
    if (o.userData.noCull) return; // always drawn, with everything on it
    if (isTrackedPerson(o)) {
      o.getWorldPosition(tmp);
      tmp.y += 0.9;
      const d = tmp.distanceTo(camPos);
      const px = (PERSON_R * 2 / Math.max(d, 0.01)) * (heightPx / (2 * Math.tan((camera.fov * Math.PI) / 360)));
      const drawn = px >= DETAIL_MIN_PX;
      // The body swaps to a coarser shape as it shrinks, and small things held or worn drop out.
      const detail = (o.userData.detail as ((px: number) => boolean) | undefined)?.(px) ?? true;
      o.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) setDrawn(c, drawn && (detail || (c as THREE.SkinnedMesh).isSkinnedMesh === true));
      });
      if (!drawn) culled++;
      return;
    }
    const m = o as THREE.Mesh;
    if (m.isMesh && m.frustumCulled !== false) {
      const geo = m.geometry;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      sphere.copy(geo.boundingSphere!).applyMatrix4(m.matrixWorld);
      let dist = sphere.center.distanceTo(camPos);
      // Instances: one item's size, at the distance of the nearest the group could have.
      const im = o as THREE.InstancedMesh;
      if (im.isInstancedMesh) {
        if (!im.boundingSphere) im.computeBoundingSphere();
        group.copy(im.boundingSphere!).applyMatrix4(im.matrixWorld);
        dist = Math.max(0, group.center.distanceTo(camPos) - group.radius);
      }
      const drawn = bigEnough(sphere.radius, dist, camera.fov, heightPx);
      setDrawn(m, drawn);
      if (!drawn) culled++;
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  return culled;
}
