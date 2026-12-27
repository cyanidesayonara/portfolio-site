/*
  Hotel Marinada at the root of Port Badalona (made-up name per AGENTS.md rule 6; inspired by
  the real waterfront hotel seen in ICGC's 2025 aerial ortho and architectural facade photos):
  - A 3-story bright-white podium wrapped around an open central courtyard on the northeast (-x)
    side, with recessed ground-floor lobby glazing behind white structural piers, warm horizontal
    timber louvers across the upper podium facade, and planted green roof terraces.
  - A recessed dark-glass shadow-gap floor separating the podium from the tower.
  - A tall 14-story-scale crisp white tower rising on the harbor (+x) side with wide blue-tinted
    curtain-wall bays, alternating angled "yacht-sail" white facade fins, a stepped white parapet
    crown, and a bright turquoise-blue rooftop infinity pool on its seaward-harbor corner.
*/
import * as THREE from 'three';
import { M, box, shadowed } from './models';
import { makeShrub } from './foliage';
import { signTexture } from './textures';
import { HOTEL_BOUNDS } from './hotelGeom';
import type { BoxCollider } from './level';

export { HOTEL_BOUNDS };

/**
 * Builds an angled trapezoidal white fin (wider at top or bottom, like a yacht sail) between
 * two floor slabs. Vertices are returned as flat positions/normals so all fins merge into one
 * single BufferGeometry (zero extra draw calls).
 */
function pushQuad(
  pos: number[],
  nor: number[],
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  d: [number, number, number],
) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < 6; i++) nor.push(nx, ny, nz);
}

/** Adds an axis-aligned-in-Z trapezoidal prism fin on a ±Z facade face. */
function pushSailFinZ(
  pos: number[],
  nor: number[],
  xBot0: number,
  xBot1: number,
  xTop0: number,
  xTop1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
) {
  const b00: [number, number, number] = [xBot0, y0, z0];
  const b10: [number, number, number] = [xBot1, y0, z0];
  const b11: [number, number, number] = [xBot1, y0, z1];
  const b01: [number, number, number] = [xBot0, y0, z1];
  const t00: [number, number, number] = [xTop0, y1, z0];
  const t10: [number, number, number] = [xTop1, y1, z0];
  const t11: [number, number, number] = [xTop1, y1, z1];
  const t01: [number, number, number] = [xTop0, y1, z1];
  // -Z face
  pushQuad(pos, nor, b10, b00, t00, t10);
  // +Z face
  pushQuad(pos, nor, b01, b11, t11, t01);
  // -X face
  pushQuad(pos, nor, b00, b01, t01, t00);
  // +X face
  pushQuad(pos, nor, b11, b10, t10, t11);
}

export interface HotelOpts {
  groundY: number;
  grassMat: THREE.Material;
  deckMat: THREE.Material;
}

export function buildHotelMarinada(root: THREE.Object3D, boxes: BoxCollider[], opts: HotelOpts) {
  const Y = opts.groundY;
  const H = HOTEL_BOUNDS;
  const g = new THREE.Group();
  g.name = 'hotel-marinada';

  // Smooth architectural traffic-white composite panels (merges into the shared vertex-colored
  // bucket during bakeSteps for zero extra draw calls).
  const whitePanel = M(0xf4f3ef, 0.58, 0.06);
  const trimWhite = M(0xebe9e3, 0.55, 0.08);
  const darkFrame = M(0x28303b, 0.42, 0.55);
  const lobbyGlass = M(0x1b344a, 0.14, 0.42);
  const towerGlass = M(0x3a76b0, 0.16, 0.36);
  const timberSlat = M(0xb48458, 0.82, 0.04);
  const courtFloorM = M(0xd8ccb6, 0.88);
  const poolWaterM = M(0x22c2e2, 0.1, 0.18);
  const glassRailM = M(0x9bd2ef, 0.15, 0.25);

  const addBox = (
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    mat: THREE.Material,
    cast = true,
  ) => {
    const m = box(x1 - x0, y1 - y0, z1 - z0, mat);
    m.position.set((x0 + x1) / 2, Y + (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  // ---- 1. Ground floor: recessed glazed lobby & terrace behind slim white structural piers ----
  const GF_H = 3.2;
  const INSET = 0.42;
  // Recessed dark-glass core of the ground floor (set back under the upper podium overhang).
  addBox(H.x0 + INSET, 0, H.z0 + INSET, H.x1 - INSET, GF_H, H.z1 - INSET, lobbyGlass);
  // Subtle interior lobby backing behind the main doors so the entrance reads as deep.
  addBox(H.x0 + 2.6, 0.1, H.z0 + INSET - 0.03, H.x0 + 5.8, 2.55, H.z0 + INSET + 0.02, M(0x2a455e, 0.2, 0.3), false);
  addBox(H.x0 + 2.6, 0.1, H.z1 - INSET - 0.02, H.x0 + 5.8, 2.55, H.z1 - INSET + 0.03, M(0x2a455e, 0.2, 0.3), false);
  // Structural white colonnade piers around the perimeter of the ground floor.
  const pierXs = [H.x0 + 0.18, H.x0 + 2.25, H.x0 + 4.35, H.x0 + 6.45, H.x1 - 0.18];
  for (const px of pierXs) {
    addBox(px - 0.16, 0, H.z0, px + 0.16, GF_H, H.z0 + 0.34, whitePanel);
    addBox(px - 0.16, 0, H.z1 - 0.34, px + 0.16, GF_H, H.z1, whitePanel);
  }
  for (const pz of [H.z0 + 2.1, H.z0 + 4.1, H.z0 + 6.1]) {
    addBox(H.x0, 0, pz - 0.16, H.x0 + 0.34, GF_H, pz + 0.16, whitePanel);
    addBox(H.x1 - 0.34, 0, pz - 0.16, H.x1, GF_H, pz + 0.16, whitePanel);
  }
  // Dark-steel door mullions and welcoming entrance canopies on both promenade (-z) and street (+z).
  for (const dx of [2.5, 4.2, 5.9]) {
    addBox(H.x0 + dx - 0.04, 0, H.z0 + INSET - 0.04, H.x0 + dx + 0.04, GF_H, H.z0 + INSET + 0.04, darkFrame, false);
    addBox(H.x0 + dx - 0.04, 0, H.z1 - INSET - 0.04, H.x0 + dx + 0.04, GF_H, H.z1 - INSET + 0.04, darkFrame, false);
  }
  // Promenade canopy (-z) and street drop-off canopy (+z).
  addBox(H.x0 + 1.4, 2.95, H.z0 - 0.85, H.x1 - 1.2, 3.12, H.z0 + 0.05, darkFrame);
  addBox(H.x0 + 2.2, 2.9, H.z1 - 0.05, H.x1 - 1.8, 3.06, H.z1 + 0.8, darkFrame);

  // ---- 2. Courtyard podium (floors 2-3, y = 3.2..8.6 m) ----
  // Four wings framing a real open central courtyard on the northeast (-x) half.
  const CY_X0 = H.x0 + 1.15;
  const CY_X1 = H.x0 + 3.95;
  const CY_Z0 = H.z0 + 1.35;
  const CY_Z1 = H.z1 - 1.35;
  // Courtyard floor slab & planted inner garden visible from above.
  addBox(CY_X0 - 0.1, GF_H, CY_Z0 - 0.1, CY_X1 + 0.1, GF_H + 0.25, CY_Z1 + 0.1, courtFloorM, false);
  for (const [sx, sz, seed] of [
    [CY_X0 + 0.75, CY_Z0 + 1.35, 31],
    [CY_X1 - 0.75, CY_Z1 - 1.35, 37],
  ] as const) {
    addBox(sx - 0.45, GF_H + 0.25, sz - 0.45, sx + 0.45, GF_H + 0.62, sz + 0.45, trimWhite, false);
    const sh = makeShrub(seed, 0.52, 0.42, 'cypress');
    sh.position.set(sx, Y + GF_H + 0.88, sz);
    g.add(sh);
  }
  // Four enclosing white podium wings around the courtyard + solid base under the harbor tower.
  addBox(H.x0, GF_H, H.z0, CY_X0, H.podiumH, H.z1, whitePanel); // -x wing
  addBox(CY_X0, GF_H, H.z0, CY_X1, H.podiumH, CY_Z0, whitePanel); // -z wing
  addBox(CY_X0, GF_H, CY_Z1, CY_X1, H.podiumH, H.z1, whitePanel); // +z wing
  addBox(CY_X1, GF_H, H.z0, H.x1, H.podiumH, H.z1, whitePanel); // +x wing (supports the tower)

  // Podium glazing bands and signature warm horizontal timber louvers (brise-soleil), wrapping
  // three faces; the harbor end is the tower's white wall.
  for (const yBand of [3.75, 6.05]) {
    const bandH = 1.65;
    addBox(H.x0 + 0.45, yBand, H.z0 - 0.03, H.x1 - 0.45, yBand + bandH, H.z0 + 0.03, lobbyGlass, false);
    addBox(H.x0 + 0.45, yBand, H.z1 - 0.03, H.x1 - 0.45, yBand + bandH, H.z1 + 0.03, lobbyGlass, false);
    addBox(H.x0 - 0.03, yBand, H.z0 + 0.45, H.x0 + 0.03, yBand + bandH, H.z1 - 0.45, lobbyGlass, false);
    for (let sy = yBand + 0.22; sy < yBand + bandH - 0.1; sy += 0.26) {
      addBox(H.x0 + 0.55, sy, H.z0 - 0.09, H.x1 - 0.55, sy + 0.07, H.z0 - 0.02, timberSlat, false);
      addBox(H.x0 + 0.55, sy, H.z1 + 0.02, H.x1 - 0.55, sy + 0.07, H.z1 + 0.09, timberSlat, false);
      addBox(H.x0 - 0.09, sy, H.z0 + 0.55, H.x0 - 0.02, sy + 0.07, H.z1 - 0.55, timberSlat, false);
    }
    // Inner courtyard glazed galleries.
    addBox(CY_X0 - 0.02, yBand, CY_Z0 + 0.3, CY_X0 + 0.03, yBand + bandH, CY_Z1 - 0.3, lobbyGlass, false);
    addBox(CY_X1 - 0.03, yBand, CY_Z0 + 0.3, CY_X1 + 0.02, yBand + bandH, CY_Z1 - 0.3, lobbyGlass, false);
  }
  // Crisp white podium cornice & low parapet around the courtyard roof.
  addBox(H.x0 - 0.1, H.podiumH - 0.22, H.z0 - 0.1, H.x1 + 0.1, H.podiumH + 0.06, H.z1 + 0.1, trimWhite);
  // Green planted terrace strips along the courtyard podium roof (visible in the aerial photo & harbor shot).
  addBox(H.x0 + 0.12, H.podiumH + 0.05, H.z0 + 0.12, CY_X0 - 0.08, H.podiumH + 0.22, H.z1 - 0.12, opts.grassMat, false);
  addBox(CY_X0, H.podiumH + 0.05, H.z0 + 0.12, CY_X1, H.podiumH + 0.22, CY_Z0 - 0.08, opts.grassMat, false);
  addBox(CY_X0, H.podiumH + 0.05, CY_Z1 + 0.08, CY_X1, H.podiumH + 0.22, H.z1 - 0.12, opts.grassMat, false);
  for (let i = 0; i < 4; i++) {
    const sh = makeShrub(51 + i, 0.38, 0.3, 'cypress');
    sh.position.set(H.x0 + 0.56, Y + H.podiumH + 0.42, H.z0 + 1.0 + i * 2.0);
    g.add(sh);
  }

  // ---- 3. Recessed "floating" shadow-gap floor under the tower (y = 8.6..10.6 m) ----
  const TX0 = H.x0 + 3.95; // 353.35
  const TX1 = H.x1;        // 357.8 (4.45 m along coast)
  const TZ0 = H.z0 + 0.15; // -11.05
  const TZ1 = H.z1 - 0.15; // -3.15 (7.90 m deep)
  addBox(TX0 + 0.36, H.podiumH, TZ0 + 0.36, TX1 - 0.36, H.gapH, TZ1 - 0.36, lobbyGlass);
  // Slim white columns around the recessed shadow-gap terrace.
  for (const cx of [TX0 + 0.22, (TX0 + TX1) / 2, TX1 - 0.22]) {
    for (const cz of [TZ0 + 0.22, (TZ0 + TZ1) / 2, TZ1 - 0.22]) {
      if (cx > TX0 + 0.5 && cx < TX1 - 0.5 && cz > TZ0 + 0.5 && cz < TZ1 - 0.5) continue;
      addBox(cx - 0.12, H.podiumH, cz - 0.12, cx + 0.12, H.gapH, cz + 0.12, whitePanel);
    }
  }

  // ---- 4. Iconic 14-story-scale white tower on the harbor (+x) side (y = 10.6..30.8 m) ----
  const FLOORS = 9;
  const FLOOR_H = (H.towerTop - H.gapH) / FLOORS;
  // Slightly inset dark-blue reflective glass core (reveals crisp shadow depth behind white frame & fins).
  addBox(TX0 + 0.12, H.gapH, TZ0 + 0.12, TX1 - 0.12, H.towerTop, TZ1 - 0.12, towerGlass);

  // Thick bright-white corner blades rising past the roofline to form the stepped sculptural crown.
  const BLADE = 0.52;
  addBox(TX0, H.gapH, TZ0, TX0 + BLADE, H.crownTop, TZ0 + BLADE, whitePanel);
  addBox(TX1 - BLADE, H.gapH, TZ0, TX1, H.crownTop, TZ0 + BLADE, whitePanel);
  addBox(TX0, H.gapH, TZ1 - BLADE, TX0 + BLADE, H.crownTop, TZ1, whitePanel);
  addBox(TX1 - BLADE, H.gapH, TZ1 - BLADE, TX1, H.crownTop - 0.55, TZ1, whitePanel);
  // Subtle proud wing on the inland-harbor corner (+x, +z) echoing the V-fold of the real tower.
  addBox(TX1 - 0.16, H.gapH, TZ1 - 2.4, TX1 + 0.14, H.crownTop - 0.55, TZ1, whitePanel);

  // Horizontal white floor spandrel bands wrapping all four faces.
  for (let f = 0; f <= FLOORS; f++) {
    const fy = H.gapH + f * FLOOR_H;
    const bandH = f === 0 || f === FLOORS ? 0.44 : 0.34;
    addBox(TX0 - 0.04, fy - bandH / 2, TZ0 - 0.04, TX1 + 0.04, fy + bandH / 2, TZ0 + 0.18, whitePanel);
    addBox(TX0 - 0.04, fy - bandH / 2, TZ1 - 0.18, TX1 + 0.04, fy + bandH / 2, TZ1 + 0.04, whitePanel);
    addBox(TX0 - 0.04, fy - bandH / 2, TZ0, TX0 + 0.18, fy + bandH / 2, TZ1, whitePanel);
    addBox(TX1 - 0.18, fy - bandH / 2, TZ0, TX1 + 0.04, fy + bandH / 2, TZ1, whitePanel);
  }

  // Harbor (+x) face, after photos of the real one: a plain white wall from the lobby to the roof with
  // rows of small windows, wider at the top and the bottom in turn, and a strip of blue glass on the inland side.
  const WALL = TX1 + 0.12, STRIP = TZ1 - 1.45;
  addBox(TX1 - 0.3, GF_H, TZ0 - 0.04, WALL, H.towerTop + 0.1, STRIP, whitePanel);
  addBox(TX1 - 0.3, GF_H, STRIP, TX1 + 0.05, H.towerTop, TZ1 - 0.16, towerGlass, false);
  for (let y = GF_H + 1.1; y < H.towerTop; y += 1.1) addBox(TX1, y, STRIP, TX1 + 0.08, y + 0.06, TZ1 - 0.16, trimWhite, false);
  {
    const pos: number[] = [], nor: number[] = [], rows = Math.floor((H.towerTop - GF_H - 1.2) / 1.08), cols = 9, step = (STRIP - TZ0 - 0.7) / cols;
    for (let row = 0; row < rows; row++) for (let c = 0; c < cols; c++) {
      const z = TZ0 + 0.35 + step * (c + 0.5), y = Y + GF_H + 0.8 + row * 1.08, up = (row + c) % 2 === 0, a = up ? 0.12 : 0.2, b = up ? 0.2 : 0.12, x = WALL + 0.012, q = up ? 0.05 : -0.05;
      for (const [dz, dy] of [[-a, 0], [b + q, 0.74], [a, 0], [-a, 0], [-b + q, 0.74], [b + q, 0.74]]) { pos.push(x, y + dy, z + dz); nor.push(1, 0, 0); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.add(new THREE.Mesh(geo, M(0x33506b, 0.25, 0.3)));
  }
  // Courtyard (-x) face: vertical white piers framing stacked balcony bays.
  for (const mz of [TZ0 + 2.6, TZ0 + 5.2]) {
    addBox(TX0 - 0.04, H.gapH, mz - 0.16, TX0 + 0.18, H.towerTop + 0.1, mz + 0.16, whitePanel);
  }

  // Signature angled "yacht-sail" white fins across the seaward (-z) and inland (+z) tower faces,
  // merged into a single BufferGeometry so all 72 fins bake straight into the vertex-colored batch.
  const finPos: number[] = [];
  const finNor: number[] = [];
  const BAYS = 4;
  const innerW = TX1 - TX0 - BLADE * 2;
  for (let f = 0; f < FLOORS; f++) {
    const y0 = Y + H.gapH + f * FLOOR_H + 0.16;
    const y1 = Y + H.gapH + (f + 1) * FLOOR_H - 0.16;
    const flip = f % 2 === 0 ? 1 : -1;
    for (let k = 1; k < BAYS; k++) {
      const cx = TX0 + BLADE + (innerW * k) / BAYS;
      const lean = 0.16 * flip;
      const hwBot = flip > 0 ? 0.14 : 0.07;
      const hwTop = flip > 0 ? 0.07 : 0.14;
      pushSailFinZ(finPos, finNor, cx - hwBot, cx + hwBot, cx + lean - hwTop, cx + lean + hwTop, y0, y1, TZ0 - 0.06, TZ0 + 0.16);
      pushSailFinZ(finPos, finNor, cx - hwBot, cx + hwBot, cx - lean - hwTop, cx - lean + hwTop, y0, y1, TZ1 - 0.16, TZ1 + 0.06);
    }
  }
  const finGeo = new THREE.BufferGeometry();
  finGeo.setAttribute('position', new THREE.Float32BufferAttribute(finPos, 3));
  finGeo.setAttribute('normal', new THREE.Float32BufferAttribute(finNor, 3));
  const finMesh = new THREE.Mesh(finGeo, trimWhite);
  finMesh.castShadow = true;
  finMesh.receiveShadow = true;
  g.add(finMesh);

  // ---- 5. Sculptural white roof crown, rooftop sky terrace & blue infinity pool ----
  addBox(TX0, H.towerTop, TZ0, TX0 + 0.34, H.crownTop, TZ1, whitePanel); // -x parapet
  addBox(TX0, H.towerTop, TZ1 - 0.34, TX1, H.crownTop - 0.55, TZ1, whitePanel); // +z parapet
  addBox(TX0, H.towerTop, TZ0, TX1 - 2.6, H.crownTop - 0.2, TZ0 + 0.34, whitePanel); // -z parapet west
  // Timber sun deck across the rooftop terrace.
  addBox(TX0 + 0.34, H.towerTop - 0.05, TZ0 + 0.34, TX1 - 0.25, H.towerTop + 0.1, TZ1 - 0.34, opts.deckMat, false);
  // Bright blue rooftop infinity pool tucked into the seaward-harbor corner (visible in the aerial photo).
  const PX0 = TX0 + 1.55, PX1 = TX1 - 0.24, PZ0 = TZ0 + 0.24, PZ1 = TZ0 + 3.6;
  addBox(PX0 - 0.18, H.towerTop, PZ0 - 0.12, PX1 + 0.14, H.towerTop + 0.55, PZ1 + 0.18, trimWhite, false);
  addBox(PX0, H.towerTop + 0.42, PZ0, PX1, H.towerTop + 0.59, PZ1, poolWaterM, false);
  // Slim pale-blue balustrade framing the infinity pool edge (merges into vertex-colored batch).
  addBox(PX0 - 0.1, H.towerTop + 0.56, TZ0 + 0.06, TX1 - 0.06, H.towerTop + 1.25, TZ0 + 0.13, glassRailM, false);
  addBox(TX1 - 0.13, H.towerTop + 0.56, TZ0 + 0.13, TX1 - 0.06, H.towerTop + 1.25, PZ1 + 0.4, glassRailM, false);
  // White rooftop bar / mechanical core on the inland side of the tower roof.
  addBox(TX0 + 0.65, H.towerTop + 0.1, TZ1 - 2.6, TX1 - 0.65, H.towerTop + 1.65, TZ1 - 0.55, whitePanel);
  // Rooftop greenery beside the sky terrace.
  for (const [rx, rz, seed] of [[TX0 + 0.85, TZ0 + 1.2, 61], [TX0 + 0.85, TZ0 + 3.1, 67]] as const) {
    const sh = makeShrub(seed, 0.34, 0.28, 'cypress');
    sh.position.set(rx, Y + H.towerTop + 0.36, rz);
    g.add(sh);
  }

  // ---- 6. Hotel Marinada sign (made-up name) ----
  const hotelSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.64, 0.08),
    new THREE.MeshStandardMaterial({
      map: signTexture('Hotel Marinada', 'Port · Platja', '#2f5f9e', { aspect: 5.6 / 0.64 }),
      roughness: 0.55,
    }),
  );
  hotelSign.position.set((H.x0 + H.x1) / 2, Y + 3.38, H.z0 - 0.08);
  g.add(hotelSign);

  shadowed(g);
  root.add(g);

  // Single solid collider matching the ground footprint.
  boxes.push({
    x0: H.x0,
    x1: H.x1,
    z0: H.z0,
    z1: H.z1,
    top: Y + H.crownTop + 0.5,
    kind: 'building',
  });
}
