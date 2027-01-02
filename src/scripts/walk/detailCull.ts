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

  Anything standing wholly behind an apartment block goes to the same layer (occlusion.ts),
  unless it is where it could still throw a shadow into view: the shadow pass skips that layer.

  Many small things in one mesh are as big as the ground they are spread over. Such a geometry names the
  distance (m) past which it is not worth drawing, in `userData.reach`.
*/
import * as THREE from 'three';
import { isTrackedPerson } from './personShadows.ts';
import type { Occlusion } from './occlusion.ts';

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

const bounds = new THREE.Box3(), corners = new Float32Array(27);
/** Room for what moves between two sorts: a swaying crown, a gull, the shadow box itself (m). */
const SLACK = 0.5, SHADOW_SLACK = 2;

/** Whether the box (in the space of `m`) stands behind a block and out of the shadow pass. */
function hidden(box: THREE.Box3, m: THREE.Matrix4, casts: boolean, occ: Occlusion, shadow: THREE.Frustum | null): boolean {
  bounds.copy(box).applyMatrix4(m).expandByScalar(SLACK);
  bounds.getCenter(tmp);
  corners[0] = tmp.x; corners[1] = tmp.y; corners[2] = tmp.z;
  for (let i = 0; i < 8; i++) {
    corners[3 + i * 3] = i & 1 ? bounds.max.x : bounds.min.x;
    corners[4 + i * 3] = i & 2 ? bounds.max.y : bounds.min.y;
    corners[5 + i * 3] = i & 4 ? bounds.max.z : bounds.min.z;
  }
  if (!occ.hides(corners)) return false;
  return !casts || !shadow || !shadow.intersectsBox(bounds.expandByScalar(SHADOW_SLACK));
}
const PERSON_BOX = new THREE.Box3(new THREE.Vector3(-0.8, 0, -0.8), new THREE.Vector3(0.8, 2.2, 0.8));
const camFrustum = new THREE.Frustum();
const projScreen = new THREE.Matrix4();

/** Re-sort the scene into drawn and too-small-to-draw. Returns how many meshes are culled. */
export function updateDetailCull(scene: THREE.Scene, camera: THREE.PerspectiveCamera, heightPx: number, occ?: Occlusion, shadow: THREE.Frustum | null = null): number {
  camera.getWorldPosition(camPos);
  const pxPerRad = heightPx / (2 * Math.tan((camera.fov * Math.PI) / 360));
  if (occ) {
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    camFrustum.setFromProjectionMatrix(projScreen);
  }
  let culled = 0;
  const visit = (o: THREE.Object3D) => {
    if (!o.visible) return; // hidden by the game anyway; leave its layers alone
    if (o.userData.noCull) return; // always drawn, with everything on it
    if (isTrackedPerson(o)) {
      o.getWorldPosition(tmp);
      tmp.y += 0.9;
      const d = tmp.distanceTo(camPos);
      const px = (PERSON_R * 2 / Math.max(d, 0.01)) * pxPerRad;
      let drawn = px >= DETAIL_MIN_PX;
      if (drawn && occ) {
        sphere.center.copy(tmp);
        sphere.radius = PERSON_R + SLACK;
        // Meshes outside the camera frustum are already skipped by three's frustum culling.
        if (camFrustum.intersectsSphere(sphere) && hidden(PERSON_BOX, o.matrixWorld, true, occ, shadow)) drawn = false;
      }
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
      let drawn = dist <= sphere.radius || (2 * sphere.radius / dist) * pxPerRad >= DETAIL_MIN_PX;
      const reach = geo.userData.reach as number | undefined;
      if (drawn && reach !== undefined) {
        const holder = im.isInstancedMesh ? im : geo;
        if (!holder.boundingBox) holder.computeBoundingBox();
        drawn = bounds.copy(holder.boundingBox!).applyMatrix4(m.matrixWorld).distanceToPoint(camPos) < reach;
      }
      // Not skinned meshes (their box is the rest pose) or instances that move (their box is out of date).
      if (drawn && occ && !(m as THREE.SkinnedMesh).isSkinnedMesh && !(im.isInstancedMesh && im.instanceMatrix.version > 1)) {
        const testSphere = im.isInstancedMesh ? group : sphere;
        if (camFrustum.intersectsSphere(testSphere)) {
          const holder = im.isInstancedMesh ? im : geo;
          if (!holder.boundingBox) holder.computeBoundingBox();
          drawn = !hidden(holder.boundingBox!, m.matrixWorld, m.castShadow, occ, shadow);
        }
      }
      setDrawn(m, drawn);
      if (!drawn) culled++;
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  return culled;
}
