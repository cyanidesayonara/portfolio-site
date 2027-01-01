/*
  The games at the arcade and where each stands in it. No three.js here, so the tests can read it.
  A new game is one more entry in GAMES.
*/

export interface ArcadeGame {
  id: string;
  /** On the marquee; | breaks the line and / starts a small subtitle. */
  title: string;
  label: string;
  kind: string;
  href: string;
  color: string;
  /** Center of the cabinet, from the middle of the arcade. */
  x: number;
  /** A picture for the screen; without one the screen is a live one (booths.ts). */
  image?: string;
  /** A wide floor-standing tablet instead of an upright cabinet, for a player with paws. */
  wide?: boolean;
  /** What the player holds, if not the usual stick and buttons. */
  deck?: 'levers' | 'mixer' | 'party' | 'map' | 'console';
  /** What is painted on the sides and stands on top. */
  art?: 'paw' | 'lamp' | 'ball' | 'cap' | 'lights' | 'peak' | 'tennis';
}

/**
  The tent: its floor from the middle of the front (x to both sides, z back to -d), where the
  cabinets' fronts line up along the back, and how high the cloth is at the edge and at the top.
  The sides are closed up to `open` from the front.
*/
export const HALL = { w: 22, d: 14.6, line: -13.55, eave: 3.8, peak: 7.9, open: 1.4, posts: [-11, -3.7, 3.7, 11] };

/** The cat game's screen: where it stands (z from the cabinets' line), and its size. */
export const CAT_SCREEN = { x: -8.95, z: -0.05, y: 1.36, w: 2.9, h: 2.9 / 1.6 };

/**
  How wide an upright cabinet is, and where the seven along the back stand. The gap between two
  (0.85) is wide enough to see each machine's painted side. An eighth fits if they close up to 0.6.
*/
export const CABINET = 1.65;
const PLACE = (i: number) => -5.57 + i * 2.5;

export const GAMES: ArcadeGame[] = [
  { id: 'eat-prey-nap', title: 'EAT PREY NAP', label: 'Eat Prey Nap', kind: 'Cat game · X', href: '/projects/eat-prey-nap', color: '#f0c44d', x: CAT_SCREEN.x, wide: true },
  { id: 'leash', title: 'PATH OF LEASH|RESISTANCE', label: 'Path of Leash Resistance', kind: 'Game', href: '/projects/path-of-leash-resistance', color: '#ffb020', x: PLACE(0), art: 'paw' },
  { id: 'polr-2', title: 'PATH OF LEASH|RESISTANCE 2', label: 'Path of Leash Resistance 2', kind: 'Coming next', href: '/projects/path-of-leash-resistance-2', color: '#1fc9b7', x: PLACE(1), image: '/img/arcade/polr-2.webp', art: 'lamp' },
  { id: 'leash-party', title: 'LEASH|FIESTA', label: 'Leash Fiesta', kind: 'A Path of Leash Resistance game', href: '/projects/leash-fiesta', color: '#bd4733', x: PLACE(2), image: '/img/arcade/leash-fiesta.webp', deck: 'party', art: 'ball' },
  { id: 'check-1-2', title: 'CHECK 1, 2', label: 'Check 1, 2', kind: 'Comedy game', href: '/projects/check-1-2', color: '#7d45b8', x: PLACE(3), image: '/img/arcade/check-1-2.webp', deck: 'mixer', art: 'lights' },
  { id: 'glorious-intersection', title: 'GLORIOUS|INTERSECTION', label: 'Glorious Intersection', kind: 'Comedy game', href: '/projects/glorious-intersection', color: '#5f7390', x: PLACE(4), image: '/img/arcade/glorious-intersection.webp', deck: 'levers', art: 'cap' },
  { id: 'hill-to-die-on', title: 'HILL|TO DIE ON', label: 'Hill to Die On', kind: 'Strategy game', href: '/projects/hill-to-die-on', color: '#5f8a3a', x: PLACE(5), image: '/img/arcade/hill-to-die-on.webp', deck: 'map', art: 'peak' },
  { id: 'eschaton', title: 'ESCHATON/INTERDEPENDENCE DAY', label: 'Eschaton: Interdependence Day', kind: 'Strategy game · fan tribute', href: '/projects/eschaton', color: '#2f5fae', x: PLACE(6), image: '/img/arcade/eschaton.webp', deck: 'console', art: 'tennis' },
];

/** The row of machines that sell toys in balls: the crank of the nearest one, from the middle of its front. */
export const CAPSULES = { crank: { x: -0.4, y: 0.98, z: 0.05 } };

/** The one claw machine: its stick, its button and whoever is playing, from the middle of its front. */
export const CLAW = { stick: { x: 0.3, y: 1.05, z: 0.02 }, button: { x: 0, y: 0.99, z: 0.03 }, player: { x: 0.15, z: 0.43 } };

export type FixtureKind = 'claw' | 'racer' | 'dancer' | 'moles' | 'photo' | 'capsules' | 'hoops' | 'pinball' | 'change' | 'counter' | 'hockey' | 'futbolin' | 'pool';
/** What else stands in the tent: the middle of its front (of the whole table, for a table), which way it faces, and how much floor it takes. */
export interface Fixture { id: string; kind: FixtureKind; x: number; z: number; ry: number; w: number; d: number; top: number; table?: boolean; /** How far what one holds sticks out in front; of a table, on both sides. */ lip?: number }
const LEFT = Math.PI / 2, RIGHT = -Math.PI / 2;
export const FIXTURES: Fixture[] = [
  { id: 'racer-1', kind: 'racer', x: -8.9, z: -10.65, ry: LEFT, w: 0.92, d: 2, top: 2.1 },
  { id: 'racer-2', kind: 'racer', x: -8.9, z: -9.4, ry: LEFT, w: 0.92, d: 2, top: 2.1 },
  { id: 'dancer', kind: 'dancer', x: -9.15, z: -7.7, ry: LEFT, w: 1.7, d: 1.75, top: 2.2 },
  { id: 'moles', kind: 'moles', x: -9.95, z: -5.85, ry: LEFT, w: 1.16, d: 0.93, top: 1.7 },
  { id: 'photo', kind: 'photo', x: -9.9, z: -4.0, ry: LEFT, w: 1.7, d: 0.95, top: 2.3 },
  { id: 'change', kind: 'change', x: -10.25, z: -2.35, ry: LEFT, w: 0.8, d: 0.6, top: 1.7 },
  { id: 'hoops', kind: 'hoops', x: 8.65, z: -8.35, ry: RIGHT, w: 1.12, d: 2.25, top: 2.8 },
  { id: 'pinball-1', kind: 'pinball', x: 9.6, z: -10.75, ry: RIGHT, w: 0.72, d: 1.3, top: 1.8 },
  { id: 'pinball-2', kind: 'pinball', x: 9.6, z: -9.65, ry: RIGHT, w: 0.72, d: 1.3, top: 1.8 },
  { id: 'claw', kind: 'claw', x: 9.8, z: -6.7, ry: RIGHT, w: 1.3, d: 1.1, top: 2.85, lip: 0.24 },
  { id: 'capsules', kind: 'capsules', x: 10.3, z: -4.95, ry: RIGHT, w: 1.3, d: 0.5, top: 1.7, lip: 0.08 },
  { id: 'counter', kind: 'counter', x: 9.05, z: -2.75, ry: RIGHT, w: 2.1, d: 0.5, top: 1.05 },
  { id: 'hockey', kind: 'hockey', x: -4.3, z: -6.2, ry: 0, w: 2.4, d: 1.28, top: 1.0, table: true },
  { id: 'futbolin', kind: 'futbolin', x: 4.2, z: -8.5, ry: 0, w: 1.46, d: 1.1, top: 1.0, table: true, lip: 0.24 },
  { id: 'pool', kind: 'pool', x: 4.1, z: -4.3, ry: 0, w: 2.4, d: 1.36, top: 0.9, table: true },
];
export const fixture = (id: string): Fixture => FIXTURES.find((f) => f.id === id)!;
/** The floor a fixture covers, from the middle of the tent's front. */
export function footprint(f: Fixture) {
  const side = Math.abs(Math.sin(f.ry)) > 0.5, lip = f.lip ?? 0, deep = f.d + lip * (f.table ? 2 : 1), back = f.table ? 0 : deep / 2 - lip;
  const cx = f.x - Math.sin(f.ry) * back, cz = f.z - Math.cos(f.ry) * back, w = side ? deep : f.w, d = side ? f.w : deep;
  return { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 };
}
/** Shelves of prizes behind the counter, and whoever hands them out. */
export const PRIZES = { x0: 10.45, x1: 10.93, z0: -3.9, z1: -1.6, clerk: { x: 9.95, z: -2.75 } };
