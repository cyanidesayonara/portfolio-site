/*
  Who works in the booths, and what moves there: a guitarist and a drummer in the music shop, a
  barista, a news vendor, a builder at the bench and the two hosts on the radio. Each booth is only
  kept going with the dog about.
*/
import * as THREE from 'three';
import { box, cyl, M, type PersonModel } from './models';
import { castOf } from './cast';
import { BOOTH, makeGuitar, type BoothParts } from './boothHouses';
import { RADIO_STATION } from './radioStationGeom';

/** Somebody at the front of a booth looks out at the promenade. */
const OUT = -Math.PI / 2;
const NEAR = 38, FAR = 65;

interface Ctx {
  booths: { id: string; x: number; y: number; z: number }[];
  parts: BoothParts;
  radio: { x: number; z: number; needle: THREE.Object3D; waves: THREE.MeshBasicMaterial[] };
}

/** Big headphones, on somebody's ears. */
function headphones(p: PersonModel, color: number) {
  const g = new THREE.Group(), pad = M(color, 0.5), band = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 6, 20, Math.PI), M(0x1b1b1f, 0.5));
  band.rotation.y = Math.PI / 2; band.position.y = 0.01;
  g.add(band);
  for (const s of [-1, 1]) { const cup = cyl(0.045, 0.045, 0.045, pad, 16); cup.rotation.x = Math.PI / 2; cup.position.set(0, 0, s * 0.1); g.add(cup); }
  g.position.set(0.0, 0.075, 0);
  p.head.add(g);
}

export function createBoothLife(scene: THREE.Scene, { booths, parts, radio }: Ctx) {
  const at = (id: string) => booths.find((b) => b.id === id)!, F = BOOTH.floor + 0.02;
  const places = booths.map((b) => ({ id: b.id, x: b.x, z: b.z, cast: castOf(scene, { ...b, y: b.y + F }) }));
  const cast = (id: string) => places.find((q) => q.id === id)!.cast;

  // ---- The music shop: one tries a guitar, the other sits at the drums.
  {
    const { add, grip, own } = cast('stemma'), strum = own(), fret = own();
    const neck = new THREE.Vector3(), plectrum = new THREE.Vector3();
    const me = add(0.5, -1.6, OUT + 0.25, { height: 0.97, top: 0x2b334c, trousers: 0x4a5f86, hairStyle: 'curly', casual: true }, 'stand', {}, (p) => {
      // Held across the body: the neck up to their left.
      const guitar = makeGuitar(0xffb020, 1.0);
      guitar.rotation.set(0, Math.PI / 2, 0);
      const sling = new THREE.Group(); sling.add(guitar); sling.rotation.x = -1.12; sling.position.set(0.2, 1.04, 0.07);
      sling.updateMatrix();
      neck.set(0.045, 0.52, 0).applyMatrix4(sling.matrix); plectrum.set(0.075, -0.02, 0).applyMatrix4(sling.matrix);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 5, 30, Math.PI * 1.2), M(0x8a2f2c, 0.8)); strap.scale.set(0.62, 1.25, 1); strap.rotation.set(0.75, Math.PI / 2, 0); strap.position.set(0.02, 1.27, 0.0);
      p.group.add(sling);
    });
    me.play = (t) => {
      const beat = t * 1.9, down = Math.sin(beat * Math.PI * 2), slide = 0.05 * Math.sin(Math.floor(beat / 4) * 2.3);
      fret.copy(neck); fret.z += slide * 0.9; fret.y -= slide * 0.4; fret.thumb.set(0.25, 0.9, 0.3).normalize(); fret.close = 0.75;
      strum.copy(plectrum); strum.x += 0.035; strum.y += 0.03 + down * 0.06; strum.thumb.set(0.35, 0.35, -0.85).normalize(); strum.close = 0.55;
      me.p.take(0, fret); me.p.take(1, strum);
      me.p.head.rotation.z -= 0.08 + 0.05 * Math.abs(Math.sin(beat * Math.PI));
      me.p.torso.rotation.x += 0.03 * Math.sin(beat * Math.PI);
    };
    // The kit stands at (1.65, -1.15), turned 0.3 to the left; the stool is behind it.
    const kit = { x: 1.65, z: -1.15, ry: -0.3 }, turn = (x: number, z: number): [number, number] => [kit.x + x * Math.cos(kit.ry) + z * Math.sin(kit.ry), kit.z - x * Math.sin(kit.ry) + z * Math.cos(kit.ry)];
    const [sx, sz] = turn(0.02, -0.76);
    const drummer = add(sx, sz, OUT + kit.ry, { height: 0.94, top: 0x8bcb3c, trousers: 0x2a2f3d, hairStyle: 'ponytail', build: 'f', casual: true }, 'sit', { y: 0.11 }, (p) => {
      p.palms.forEach((palm, i) => { const stick = cyl(0.007, 0.009, 0.4, M(0xd8b47c, 0.6), 6), holder = new THREE.Group(); stick.rotation.z = Math.PI / 2; stick.position.x = 0.13; holder.add(stick); holder.rotation.z = -0.8; palm.add(holder); p.closed[i] = 1; });
    });
    const hits: [number, number, number][] = [[-0.3, 0.9, -0.3], [0.25, 0.98, -0.26]];
    drummer.play = (t, q) => {
      for (const i of [0, 1] as const) {
        // Left and right are as the drummer has them, who faces the street.
        const up = Math.abs(Math.sin(Math.PI * (t * (i ? 3.8 : 1.9) + (i ? 0 : 0.25)))), [hx, hy, hz] = hits[i ? 0 : 1], [x, z] = turn(hx, hz - 0.14);
        const dx = Math.sin(kit.ry), dz = Math.cos(kit.ry);
        q.p.take(i, grip(q, x, hy - 0.04 + up * 0.1, z, dx * 0.5, 0.1 + up * 0.7, dz, 1));
      }
      q.p.head.rotation.z -= 0.1 * Math.abs(Math.sin(t * 1.9 * Math.PI));
    };
  }

  // ---- The café: at the hatch, wiping the counter.
  {
    const { add, grip, own } = cast('about'), rest = own();
    const me = add(0.55, -0.62, OUT, { height: 0.98, top: 0xf4f1ea, trousers: 0x3a4a3a, hairStyle: 'bun', build: 'f', casual: true }, 'stand', {}, (p) => {
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.56, 18, 1, true, Math.PI / 2 - 1.15, 2.3), new THREE.MeshStandardMaterial({ color: 0x5f9c33, roughness: 0.9, side: THREE.DoubleSide })); apron.position.set(0.012, 0.93 - p.hips.position.y, 0); p.hips.add(apron);
    });
    const cloth = box(0.16, 0.02, 0.12, M(0xe5487a, 0.95)); cloth.userData.dynamic = true; cloth.position.y = 1.18; scene.add(cloth);
    const b = at('about');
    me.play = (t) => {
      const x = 1.0 + 0.16 * Math.sin(t * 2.2) - 0.45, z = -0.08 + 0.07 * Math.cos(t * 4.4);
      cloth.position.set(b.x + x - 0.2, b.y + 1.175, b.z + z);
      me.p.torso.rotation.z -= 0.1;
      me.p.take(1, grip(me, x - 0.2, 1.215 - F, z, 1, 0, 0.2, 0.1));
      me.p.take(0, grip(me, 1.0, 1.2 - F, -0.16, -1, 0, 0.4, 0.1, rest));
    };
  }

  // ---- The newsstand.
  {
    const { add, grip, own } = cast('blog'), me = add(1.75, -0.72, OUT, { height: 1, top: 0x3d73c7, trousers: 0x4a3b32, hair: 0xcfcac2, hairStyle: 'short', casual: true }, 'stand');
    me.reach = [grip(me, 2.06, 1.14 - F, -0.16, -1, 0, 0.35, 0.1, own()), grip(me, 1.5, 1.14 - F, -0.16, 1, 0, 0.35, 0.1, own())];
  }

  // ---- The workshop: at the trolley, putting the last houses right.
  {
    const { add, grip } = cast('how'), me = add(0.45, -2.02, OUT, { height: 0.96, top: 0xffb020, trousers: 0x2a3a5c, hairStyle: 'short', casual: true }, 'stand', {}, (p) => {
      const hat = new THREE.Group(), white = M(0xf4f1ea, 0.4), shell = new THREE.Mesh(new THREE.SphereGeometry(0.122, 20, 10, 0, Math.PI * 2, 0, 1.5), white), brim = cyl(0.14, 0.14, 0.012, white, 24); brim.position.set(0.025, 0.012, 0); shell.scale.set(1.12, 1, 1); hat.add(shell, brim, box(0.16, 0.02, 0.03, white).translateY(0.118)); hat.position.set(-0.005, 0.135, 0); p.head.add(hat);
    });
    me.play = (t) => {
      me.p.torso.rotation.z -= 0.2; me.p.head.rotation.z -= 0.12;
      const w = Math.sin(t * 1.4) * 0.02;
      me.p.take(0, grip(me, 0.74 + w, 1.16, -1.6, 0.2, 0.9, 0.4, 0.5));
      me.p.take(1, grip(me, 0.3 - w, 1.36 + Math.max(0, Math.sin(t * 0.7)) * 0.06, -1.62, -0.2, 0.9, 0.4, 0.5));
    };
  }

  // ---- On the radio: two hosts in headphones.
  const studio = castOf(scene, { x: radio.x, y: booths[0].y + 0.3, z: radio.z });
  RADIO_STATION.hosts.forEach((h, i) => {
    const me = studio.add(h.x, h.z, OUT + h.turn, i ? { height: 0.96, top: 0xffb020, trousers: 0x2a2f3d, hair: 0x1a1a1a, hairStyle: 'short', casual: true } : { height: 0.95, top: 0x1fc9b7, trousers: 0x3d4f6c, hair: 0x7a3a1e, hairStyle: 'long', build: 'f', casual: true }, 'sit', {}, (p) => headphones(p, i ? 0x1fc9b7 : 0xd94ca6));
    me.play = (t) => {
      // They take turns, and whoever talks uses their hands.
      const talks = Math.floor(t / 4.5) % 2 === i, g = talks ? Math.sin(t * 3.1) * 0.05 : 0, s = Math.sin(me.ry), c = Math.cos(me.ry);
      const reach = (side: number, out: number, y: number): [number, number, number] => [me.x + c * out + s * side, y, me.z - s * out + c * side];
      const [lx, ly, lz] = reach(-0.14, 0.33, 0.76 + Math.max(0, g)), [rx, ry, rz] = reach(0.15, 0.34, 0.76 + (talks ? 0.1 + g : 0));
      me.p.take(0, studio.grip(me, lx, ly, lz, s, 0.1, c, 0.2)); me.p.take(1, studio.grip(me, rx, ry, rz, -s, talks ? 0.6 : 0.1, -c, 0.2));
      if (talking && talks && Math.floor(t * 2) !== Math.floor((t - 0.02) * 2)) me.p.talk(0.7);
    };
  });
  let talking = false;
  const pink = new THREE.Color(0xff7cc4), faint = new THREE.Color(0x6a3a5c);
  const needle0 = radio.needle.position.x;

  return {
    update(time: number, dog: { x: number; z: number }, on: { music: boolean; podcast: boolean }) {
      talking = on.podcast;
      for (const q of places) q.cast.update(time, Math.hypot(q.x - dog.x, q.z - dog.z), NEAR, FAR);
      const far = Math.hypot(radio.x - dog.x, radio.z - dog.z);
      studio.update(time, far, NEAR, FAR);
      // The needle looks for a station, and stays when one is on; the waves run out from the mast.
      radio.needle.position.x += ((on.podcast ? 0.62 : 1.45 * Math.sin(time * 0.22)) + needle0 - radio.needle.position.x) * 0.04;
      radio.waves.forEach((m, i) => m.color.copy(faint).lerp(pink, on.podcast ? Math.max(0.1, Math.sin(time * 5 - i * 1.1)) : 0.35 + 0.15 * Math.sin(time * 1.2 - i)));
      if (parts.record) parts.record.rotation.z = -time * (on.music ? 3.2 : 0.5);
      parts.aurora?.forEach((m, i) => { m.offset.x = (time * (0.012 + i * 0.005) * (i % 2 ? -1 : 1)) % 1; });
      parts.steam?.forEach((m, i) => { const u = (time * 0.35 + i * 0.37) % 1; m.scale.set(1 + 0.25 * Math.sin(time * 1.1 + i), 0.75 + 0.45 * u, 1); ((m as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.6 * Math.sin(Math.PI * u); });
      if (parts.jib) parts.jib.rotation.y = 0.35 + 0.5 * Math.sin(time * 0.13);
      if (parts.arm) { const [base, upper, lower] = parts.arm, a = Math.sin(time * 0.6); base.rotation.y = 0.5 + a * 0.55; upper.rotation.z = 0.45 + 0.16 * Math.sin(time * 1.2); lower.rotation.z = 1.5 + 0.2 * Math.sin(time * 1.2 + 1); }
    },
  };
}
