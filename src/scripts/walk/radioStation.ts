/*
  The dopepod radio station on La Rambla: a small street-front broadcast booth with a wide
  studio window looking in on the desk, mixing console, boom mics, studio monitors and the
  live dopepod wall screen. Built round (0, floor, front): +z faces La Rambla, -z runs back
  toward the railway tracks.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, sphere, shadowed } from './models';
import { RADIO_STATION } from './radioStationGeom';

export { RADIO_STATION };

/** Paint a crisp studio signboard on canvas (deep navy ground, clean cream/magenta type). */
function stationSign(w: number, h: number, title: string, sub: string) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 140);
  c.height = Math.round(h * 140);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const paint = () => {
    const g = c.getContext('2d')!, W = c.width, H = c.height;
    g.fillStyle = '#14203d';
    g.fillRect(0, 0, W, H);
    // Crisp magenta accent rule along the bottom edge.
    g.fillStyle = '#d94ca6';
    g.fillRect(0, H - 10, W, 10);
    // Broadcast wave emblem on the left.
    const cx = H * 0.52, cy = H * 0.48;
    g.fillStyle = '#d94ca6';
    g.beginPath();
    g.arc(cx, cy, H * 0.14, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#f4f1ea';
    g.lineWidth = 4;
    for (const r of [H * 0.24, H * 0.34]) {
      g.beginPath();
      g.arc(cx, cy, r, -0.65, 0.65);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r, Math.PI - 0.65, Math.PI + 0.65);
      g.stroke();
    }
    // Title and subtitle.
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#f4f1ea';
    g.font = `800 ${Math.round(H * 0.48)}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif`;
    g.fillText(title, H * 1.05, H * 0.42);
    g.fillStyle = '#b9c6e4';
    g.font = `700 ${Math.round(H * 0.2)}px 'Inter', system-ui, sans-serif`;
    g.fillText(sub, H * 1.07, H * 0.76);
    t.needsUpdate = true;
  };
  paint();
  document.fonts?.load("800 40px 'Bricolage Grotesque Variable'").then(paint).catch(() => {});
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

/** Illuminated ON AIR box face; returned material updates live when a podcast plays. */
function onAirFace(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 84;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e53958';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff7f2';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 48px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif`;
  g.fillText('ON AIR', c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xff3b5c,
    emissiveMap: tex,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.userData.dynamic = true;
  return { mesh, mat };
}

/** Street-side programme plaque next to the studio door. */
function schedulePlaque(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 240;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#14203d';
  g.fillRect(0, 0, c.width, 46);
  g.fillStyle = '#d94ca6';
  g.fillRect(0, 42, c.width, 4);
  g.fillStyle = '#f4f1ea';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 20px system-ui, sans-serif`;
  g.fillText('FM · 24H', c.width / 2, 22);
  g.fillStyle = '#253252';
  for (let i = 0; i < 6; i++) {
    const y = 68 + i * 26;
    g.fillStyle = i % 2 === 0 ? '#d94ca6' : '#1fc9b7';
    g.fillRect(16, y, 10, 10);
    g.fillStyle = '#253252';
    g.fillRect(34, y + 1, 84 + ((i * 19) % 28), 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
}

export interface BuiltRadioStation {
  group: THREE.Group;
  onAirMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  screen: THREE.Mesh;
}

export function makeRadioStation(liveScreen?: THREE.Texture): BuiltRadioStation {
  const g = new THREE.Group();
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    g.add(o);
    return o;
  };

  const { width: W, depth: D, height: H, canopy: CAN, windowX: WX, screen: SCR } = RADIO_STATION;
  const wallT = 0.22;
  const studioBackZ = -2.74;

  // Shared palette materials (cream masonry, deep navy frames, warm oak interior, magenta accents).
  const cream = M(0xf2eadc, 0.85);
  const plinth = M(0x9a9488, 0.9);
  const navy = M(0x18234a, 0.55, 0.25);
  const darkMetal = M(0x1f283e, 0.42, 0.55);
  const steel = M(0xb4bcc8, 0.32, 0.75);
  const magenta = M(0xd94ca6, 0.5);
  const oak = M(0xa97d54, 0.72);
  const warmFloor = M(0x8e6745, 0.76);
  const acoustic = M(0x212c4b, 0.92);
  const soffitM = M(0xb89068, 0.84);
  const sillM = M(0xd8cfc0, 0.8);
  const copingM = M(0x7e8590, 0.45, 0.55);
  const studioGlass = new THREE.MeshStandardMaterial({
    color: 0xdaf0ff,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  // ---- Plinth & studio floor ----
  put(box(W + 0.14, 0.22, D + 0.14, plinth), 0, 0.11, -D / 2);
  put(box(W - 0.36, 0.04, D - 0.36, warmFloor), 0, 0.24, -D / 2);

  // ---- Back exterior wall & recessed acoustic studio back wall ----
  put(box(W, H, wallT, cream), 0, H / 2, -D + wallT / 2);
  // Rear equipment room ceiling/wall enclosure behind the studio partition.
  put(box(W - 0.44, H - 0.26, 0.14, acoustic), 0, (H + 0.22) / 2, studioBackZ);
  // Warm oak acoustic slats flanking the broadcast wall monitor.
  for (let i = 0; i < 6; i++) {
    put(box(0.08, 2.55, 0.05, oak), -3.22 + i * 0.15, 1.62, studioBackZ + 0.1);
    put(box(0.08, 2.55, 0.05, oak), 0.72 + i * 0.15, 1.62, studioBackZ + 0.1);
  }
  // Right-side acoustic tiles inside the booth by the entrance.
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      put(box(0.36, 0.36, 0.05, (row + col) % 2 ? navy : acoustic), 2.02 + col * 0.44, 1.15 + row * 0.44, studioBackZ + 0.1);
    }
  }

  // ---- Side walls (-X and +X) with tall side viewing windows ----
  for (const s of [-1, 1]) {
    const sx = s * (W / 2 - wallT / 2);
    // Solid knee wall under the side window.
    put(box(wallT, 0.66, D, cream), sx, 0.22 + 0.33, -D / 2);
    // Solid upper wall above the side window.
    put(box(wallT, H - 2.94, D, cream), sx, 2.94 + (H - 2.94) / 2, -D / 2);
    // Back pier behind the studio partition.
    put(box(wallT, 2.06, D - 2.48, cream), sx, 0.88 + 1.03, -(D + 2.48) / 2);
    // Front corner pier.
    put(box(wallT, 2.06, 0.44, cream), sx, 0.88 + 1.03, -0.22);
    // Side window frame (z from -2.48 to -0.44, y from 0.88 to 2.94).
    const swMid = -1.46, swLen = 2.04;
    put(box(0.1, 0.07, swLen, navy), sx, 0.915, swMid);
    put(box(0.1, 0.07, swLen, navy), sx, 2.905, swMid);
    put(box(0.1, 2.02, 0.07, navy), sx, 1.91, -2.45);
    put(box(0.1, 2.02, 0.07, navy), sx, 1.91, -0.47);
    put(box(0.06, 2.02, 0.06, navy), sx, 1.91, swMid);
    put(box(0.03, 1.96, swLen - 0.1, studioGlass), sx, 1.91, swMid);
    // Exterior side window sill.
    put(box(0.28, 0.06, swLen + 0.08, sillM), sx + s * 0.05, 0.86, swMid);
  }

  // ---- Front wall (z = -wallT..0) with wide studio window and entrance door ----
  const fz = -wallT / 2;
  // Left corner pier (-3.6..-3.25) and right corner pier (3.15..3.6).
  put(box(0.35, H - 0.22, wallT, cream), -3.425, 0.22 + (H - 0.22) / 2, fz);
  put(box(0.45, H - 0.22, wallT, cream), 3.375, 0.22 + (H - 0.22) / 2, fz);
  // Middle pier between studio window and door (1.45..1.95).
  put(box(0.5, H - 0.22, wallT, cream), 1.7, 0.22 + (H - 0.22) / 2, fz);
  // Knee wall beneath the 4.7 m studio window (-3.25..1.45).
  put(box(4.7, 0.6, wallT, cream), WX, 0.22 + 0.3, fz);
  // Upper lintel spanning window and door (-3.25..3.15).
  put(box(6.4, H - 2.96, wallT, cream), -0.05, 2.96 + (H - 2.96) / 2, fz);
  // Recessed exterior stone sill under the studio window.
  put(box(4.82, 0.08, 0.34, sillM), WX, 0.84, -0.04);

  // Navy studio window frame, mullions and clear glazing.
  const winW = 4.7, winH = 2.14, winY = 0.82 + winH / 2;
  put(box(winW, 0.08, 0.12, navy), WX, 0.86, -0.08);
  put(box(winW, 0.08, 0.12, navy), WX, 2.92, -0.08);
  for (const mx of [-3.21, -2.22, 0.42, 1.41]) {
    put(box(0.08, winH, 0.12, navy), mx, winY, -0.08);
  }
  put(box(winW - 0.12, winH - 0.12, 0.03, studioGlass), WX, winY, -0.06);

  // Entrance door on the right (x = 1.95..3.15, center 2.55).
  const doorX = 2.55;
  put(box(1.2, 0.08, 0.14, navy), doorX, 2.92, -0.09);
  for (const dx of [1.99, 3.11]) put(box(0.08, 2.74, 0.14, navy), dx, 1.59, -0.09);
  put(box(1.04, 2.66, 0.07, navy), doorX, 1.55, -0.14);
  put(box(0.96, 0.56, 0.02, magenta), doorX, 0.56, -0.095);
  put(box(0.36, 1.65, 0.03, studioGlass), doorX - 0.14, 1.88, -0.095);
  // Door vertical pull handle + welcome mat.
  put(cyl(0.018, 0.018, 0.52, steel, 8), doorX + 0.34, 1.24, -0.05);
  put(box(1.25, 0.018, 0.72, M(0x222c4a, 0.92)), doorX, 0.018, 0.44);

  // Street-side programme plaque on the middle pier.
  put(box(0.4, 0.58, 0.04, navy), 1.7, 1.64, 0.02);
  put(schedulePlaque(0.34, 0.52), 1.7, 1.64, 0.045);

  // ---- Roof, canopy overhang, magenta fascia & sign ----
  put(box(W + 0.44, 0.24, D + CAN + 0.2, cream), 0, H + 0.12, (-D + CAN) / 2);
  put(box(W + 0.5, 0.07, D + CAN + 0.26, copingM), 0, H + 0.275, (-D + CAN) / 2);
  put(box(W + 0.36, 0.03, CAN + 0.04, soffitM), 0, H - 0.015, CAN / 2);
  // Clean magenta fascia ribbon across the canopy front.
  put(box(W + 0.46, 0.22, 0.06, magenta), 0, H + 0.06, CAN + 0.09);
  // Two slender front canopy posts (matching the circle colliders in level.ts).
  for (const sx of [-(W / 2 - 0.14), W / 2 - 0.14]) {
    put(cyl(0.055, 0.055, H, navy, 10), sx, H / 2, CAN - 0.14);
  }

  // Station roof header sign (dopepod · FM · PODCASTS).
  const signW = 5.1, signH = 0.82;
  put(box(signW + 0.14, signH + 0.14, 0.12, navy), -0.45, H + 0.76, CAN - 0.28);
  put(stationSign(signW, signH, 'dopepod', 'RADIO · PODCASTS'), -0.45, H + 0.76, CAN - 0.21);
  for (const dx of [-2.4, 1.5]) put(cyl(0.035, 0.035, 0.42, darkMetal, 8), dx, H + 0.36, CAN - 0.28);

  // Exterior ON AIR lightbox under the canopy above the studio window.
  put(box(1.06, 0.32, 0.16, darkMetal), WX, 3.24, 0.24);
  const { mesh: onAirMesh, mat: onAirMat } = onAirFace(0.96, 0.24);
  put(onAirMesh, WX, 3.24, 0.325);

  // Rooftop FM broadcast mast (back-left corner, crossed dipoles + red beacon tip).
  const mastX = -2.65, mastZ = -3.2;
  put(box(0.46, 0.14, 0.46, darkMetal), mastX, H + 0.32, mastZ);
  put(cyl(0.025, 0.055, 2.75, steel, 10), mastX, H + 1.72, mastZ);
  for (const dy of [1.8, 2.25, 2.65]) {
    const bar = cyl(0.012, 0.012, dy > 2.4 ? 0.8 : 1.15, steel, 6);
    bar.rotation.z = Math.PI / 2;
    put(bar, mastX, H + dy, mastZ, dy > 2.0 ? Math.PI / 4 : -Math.PI / 4);
  }
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xe53958,
    emissive: 0xff3b5c,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  const beacon = sphere(0.06, beaconMat, 10, 8);
  beacon.userData.dynamic = true;
  put(beacon, mastX, H + 3.12, mastZ);

  // ---- Studio interior: ceiling wash lights, live wall monitor, broadcast desk & gear ----
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xfff0d4 });
  put(box(3.8, 0.05, 0.14, stripMat), WX, H - 0.14, -1.15);
  put(box(3.8, 0.05, 0.14, stripMat), WX, H - 0.14, -2.25);

  // Live dopepod studio wall monitor (mounted on the acoustic partition, visible through the glass).
  put(box(SCR.w + 0.16, SCR.h + 0.16, 0.06, darkMetal), SCR.x, SCR.y, SCR.z - 0.04);
  const screenMat = liveScreen
    ? new THREE.MeshBasicMaterial({ map: liveScreen })
    : new THREE.MeshBasicMaterial({ color: 0x14203d });
  const screen = put(new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), screenMat), SCR.x, SCR.y, SCR.z);
  screen.name = 'booth-dopepod';

  // Broadcast desk centered in the window (-2.45 .. +0.65, z = -1.3).
  const deskZ = -1.32, deskY = 0.96;
  put(box(3.0, 0.08, 1.05, oak), WX, deskY, deskZ);
  for (const lx of [-2.22, 0.42]) put(box(0.14, 0.72, 0.88, navy), lx, 0.24 + 0.36, deskZ);
  put(box(2.55, 0.56, 0.06, navy), WX, 0.58, deskZ + 0.42);
  // Subtle magenta kick-stripe along the desk front facing the window.
  put(box(2.55, 0.06, 0.02, magenta), WX, 0.86, deskZ + 0.46);

  // Mixing console in the center of the desk (sloped control surface, faders & glowing VU bars).
  put(box(1.08, 0.14, 0.56, darkMetal), WX, deskY + 0.1, deskZ + 0.04);
  const deck = box(1.02, 0.04, 0.5, M(0x28324c, 0.45, 0.35));
  deck.rotation.x = 0.18;
  put(deck, WX, deskY + 0.17, deskZ + 0.04);
  // Fader rows + colored channel pads (saffron, turquoise, magenta).
  const padCols = [0xffb020, 0x1fc9b7, 0xd94ca6, 0x8bcb3c];
  for (let i = 0; i < 8; i++) {
    const fx = WX - 0.4 + i * 0.114;
    put(box(0.032, 0.035, 0.055, M(padCols[i % 4], 0.35)), fx, deskY + 0.19, deskZ + 0.14 - ((i * 3) % 4) * 0.035);
    put(box(0.04, 0.02, 0.04, M(0xe8edf5, 0.3)), fx, deskY + 0.21, deskZ - 0.1);
  }
  // Twin glowing VU meter bars on the console back edge.
  put(box(0.36, 0.09, 0.03, new THREE.MeshBasicMaterial({ color: 0x5eea8c })), WX - 0.24, deskY + 0.22, deskZ - 0.2);
  put(box(0.36, 0.09, 0.03, new THREE.MeshBasicMaterial({ color: 0xffb020 })), WX + 0.24, deskY + 0.22, deskZ - 0.2);

  // Two articulated scissor-arm broadcast mics clamped to the desk.
  for (const [mx, dir] of [[-1.72, 1], [-0.08, -1]] as const) {
    const clampZ = deskZ - 0.36;
    put(box(0.08, 0.1, 0.08, darkMetal), mx, deskY + 0.06, clampZ);
    const p0 = new THREE.Vector3(mx, deskY + 0.1, clampZ);
    const p1 = new THREE.Vector3(mx + dir * 0.18, deskY + 0.56, clampZ + 0.12);
    const p2 = new THREE.Vector3(mx + dir * 0.34, deskY + 0.44, clampZ + 0.38);
    g.add(rod(p0, p1, 0.015, darkMetal, 6));
    g.add(rod(p1, p2, 0.013, darkMetal, 6));
    const mic = cyl(0.038, 0.034, 0.15, M(0x2a3142, 0.4, 0.5), 10);
    mic.rotation.x = Math.PI / 2.6;
    put(mic, p2.x, p2.y - 0.04, p2.z + 0.04);
    const foam = sphere(0.046, magenta, 10, 8);
    put(foam, p2.x, p2.y - 0.08, p2.z + 0.1);
  }

  // Flanking studio monitor speakers on angled desk risers (with magenta woofer cones).
  for (const sx of [-2.12, 0.32]) {
    put(box(0.32, 0.46, 0.28, darkMetal), sx, deskY + 0.27, deskZ - 0.14);
    const woofer = cyl(0.095, 0.095, 0.025, magenta, 14);
    woofer.rotation.x = Math.PI / 2;
    put(woofer, sx, deskY + 0.2, deskZ + 0.01);
    const tweeter = cyl(0.042, 0.042, 0.02, steel, 10);
    tweeter.rotation.x = Math.PI / 2;
    put(tweeter, sx, deskY + 0.38, deskZ + 0.01);
  }

  // Headphones and mug resting on the desk.
  const cupM = M(0x1fc9b7, 0.35);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 6, 14, Math.PI), darkMetal);
  band.rotation.x = Math.PI / 2;
  put(band, -1.66, deskY + 0.055, deskZ + 0.22, 0.4);
  put(cyl(0.045, 0.045, 0.04, cupM, 10), -1.75, deskY + 0.06, deskZ + 0.25);
  put(cyl(0.045, 0.045, 0.04, cupM, 10), -1.56, deskY + 0.06, deskZ + 0.21);
  put(cyl(0.042, 0.036, 0.1, M(0xf4f1ea, 0.45), 10), -0.18, deskY + 0.09, deskZ + 0.25);

  // Swivel studio chair behind the desk.
  const chairZ = -1.98;
  put(cyl(0.26, 0.26, 0.04, darkMetal, 10), WX, 0.28, chairZ);
  put(cyl(0.035, 0.04, 0.44, steel, 8), WX, 0.5, chairZ);
  put(box(0.5, 0.09, 0.48, navy), WX, 0.74, chairZ);
  put(box(0.48, 0.62, 0.08, navy), WX, 1.08, chairZ - 0.22);

  shadowed(g);
  return { group: g, onAirMat, beaconMat, screen };
}
