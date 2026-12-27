/*
  The memorial to Frederic Xifré i Masferrer at the Barcelona end of Plaça de Pompeu Fabra: a mayor's
  carved armchair cast in bronze, empty, with six bullet holes through its back. Built from a photo.
  The words on the sign are the ones on the real one. Nothing in the game plays with it.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';

/** Faces +z, on its base; the seat's middle is at the origin. */
export function makeArmchair() {
  const g = new THREE.Group(), bronze = M(0x2b2623, 0.38, 0.55), seat = M(0x4a3524, 0.32, 0.5), green = M(0x4d5a4c, 0.75, 0.3), Y = 0.24;
  const at = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  at(box(1.1, Y, 1.1, green), 0, Y / 2, 0);
  at(box(0.52, 0.13, 0.02, M(0x39332c, 0.5, 0.4)), 0, Y / 2, 0.555);
  // Turned legs, the seat's rail and its cushion.
  for (const x of [-0.31, 0.31]) for (const z of [-0.28, 0.3]) {
    at(cyl(0.035, 0.028, 0.4, bronze, 8), x, Y + 0.2, z);
    for (const y of [0.05, 0.2, 0.33]) at(cyl(0.05, 0.05, 0.05, bronze, 8), x, Y + y, z);
  }
  at(box(0.74, 0.1, 0.7, bronze), 0, Y + 0.44, 0.01);
  const cushion = sphere(0.5, seat, 14, 8); cushion.scale.set(0.64, 0.2, 0.62); at(cushion, 0, Y + 0.48, 0.01);
  g.add(rod(new THREE.Vector3(-0.31, Y + 0.24, 0), new THREE.Vector3(0.31, Y + 0.24, 0), 0.022, bronze, 6));
  for (const x of [-0.31, 0.31]) g.add(rod(new THREE.Vector3(x, Y + 0.24, -0.28), new THREE.Vector3(x, Y + 0.24, 0.3), 0.022, bronze, 6));
  // The back: a plate you can see through where the bullets went.
  const back = new THREE.Shape([new THREE.Vector2(-0.27, 0), new THREE.Vector2(0.27, 0), new THREE.Vector2(0.27, 0.66), new THREE.Vector2(-0.27, 0.66)]);
  for (const [x, y] of [[0.17, 0.52], [0.09, 0.46], [0.02, 0.4], [-0.08, 0.39], [0.1, 0.34], [0, 0.27]]) back.holes.push(new THREE.Path().absarc(x, y, 0.019, 0, Math.PI * 2, true));
  at(new THREE.Mesh(new THREE.ExtrudeGeometry(back, { depth: 0.05, bevelEnabled: false, curveSegments: 4 }), bronze), 0, Y + 0.56, -0.31);
  for (const s of [-1, 1]) {
    at(box(0.09, 0.98, 0.09, bronze), s * 0.31, Y + 0.9, -0.29);
    at(cyl(0.02, 0.035, 0.07, bronze, 8), s * 0.33, Y + 1.47, -0.29);
    at(sphere(0.05, bronze, 8, 6), s * 0.33, Y + 1.53, -0.29);
    // Arms that end in a scroll, each on a turned post.
    at(box(0.08, 0.07, 0.56, bronze), s * 0.33, Y + 0.82, -0.01);
    const scroll = cyl(0.075, 0.075, 0.1, bronze, 12); scroll.rotation.z = Math.PI / 2; at(scroll, s * 0.33, Y + 0.8, 0.29);
    at(cyl(0.035, 0.045, 0.3, bronze, 8), s * 0.33, Y + 0.62, 0.29);
  }
  at(box(0.72, 0.13, 0.08, bronze), 0, Y + 1.29, -0.29);
  at(box(0.8, 0.05, 0.13, bronze), 0, Y + 1.38, -0.29);
  for (let i = 0; i < 8; i++) at(sphere(0.022, bronze, 6, 4), -0.245 + i * 0.07, Y + 1.29, -0.25);
  const gable = new THREE.Shape([new THREE.Vector2(-0.27, 0), new THREE.Vector2(0.27, 0), new THREE.Vector2(0, 0.24)]);
  at(new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.08, bevelEnabled: false }), bronze), 0, Y + 1.4, -0.33);
  return shadowed(g, true, true);
}

/** The sign: a folded sheet of rusted steel with a sloping plate on top. */
export function makeArmchairSign() {
  const g = new THREE.Group(), rust = M(0x6f4433, 0.85, 0.1);
  const body = box(0.54, 0.86, 0.1, rust); body.position.y = 0.43; g.add(body);
  const top = box(0.58, 0.03, 0.4, rust); top.position.set(0, 0.95, 0.03); top.rotation.x = 0.75; g.add(top);
  shadowed(g, true, true);
  const c = document.createElement('canvas'); c.width = 512; c.height = 352;
  const x = c.getContext('2d')!;
  x.fillStyle = '#6d4335'; x.fillRect(0, 0, 512, 352);
  x.fillStyle = '#efe4da'; x.textAlign = 'center';
  x.font = "700 36px system-ui, sans-serif"; x.fillText('FREDERIC XIFRÉ I MASFERRER', 256, 84, 470);
  x.font = "400 25px system-ui, sans-serif"; x.fillText('Alcalde de Badalona del 1936 al 1937', 256, 158, 470);
  x.fillText('Víctima de la repressió franquista,', 256, 226, 470); x.fillText('va morir afusellat al Camp de la Bota', 256, 260, 470);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.385), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
  plate.rotation.x = -Math.PI / 2 + 0.75; plate.position.set(0, 0.95 + 0.017 * Math.cos(0.75), 0.03 + 0.017 * Math.sin(0.75)); plate.receiveShadow = true;
  g.add(plate);
  return g;
}
