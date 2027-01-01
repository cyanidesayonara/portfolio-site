/*
  The games at the arcade and where each stands in it. No three.js here, so the tests can read it.
  A new game is one more entry in GAMES.
*/

export interface ArcadeGame {
  id: string;
  /** On the marquee; | breaks the line. */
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
  deck?: 'levers' | 'mixer' | 'party';
  /** What is painted on the sides and stands on top. */
  art?: 'paw' | 'lamp' | 'ball' | 'cap' | 'lights';
}

/** The cat game's screen, in a nook of its own: where it stands, and its size. */
export const CAT_SCREEN = { x: -6.4, z: -1.25, y: 1.36, w: 2.9, h: 2.9 / 1.6 };

export const GAMES: ArcadeGame[] = [
  { id: 'eat-prey-nap', title: 'EAT PREY NAP', label: 'Eat Prey Nap', kind: 'Cat game · X', href: '/projects/eat-prey-nap', color: '#f0c44d', x: CAT_SCREEN.x, wide: true },
  { id: 'leash', title: 'PATH OF LEASH|RESISTANCE', label: 'Path of Leash Resistance', kind: 'Game', href: '/projects/path-of-leash-resistance', color: '#ffb020', x: -3.7, art: 'paw' },
  { id: 'polr-2', title: 'PATH OF LEASH|RESISTANCE 2', label: 'Path of Leash Resistance 2', kind: 'Coming next', href: '/projects/path-of-leash-resistance-2', color: '#1fc9b7', x: -1.6, image: '/img/arcade/polr-2.webp', art: 'lamp' },
  { id: 'leash-party', title: 'LEASH|FIESTA', label: 'Leash Fiesta', kind: 'A Path of Leash Resistance game', href: '/projects/leash-fiesta', color: '#bd4733', x: 0.5, image: '/img/arcade/leash-fiesta.webp', deck: 'party', art: 'ball' },
  { id: 'check-1-2', title: 'CHECK 1, 2', label: 'Check 1, 2', kind: 'Comedy game', href: '/projects/check-1-2', color: '#7d45b8', x: 2.6, image: '/img/arcade/check-1-2.webp', deck: 'mixer', art: 'lights' },
  { id: 'glorious-intersection', title: 'GLORIOUS|INTERSECTION', label: 'Glorious Intersection', kind: 'Comedy game', href: '/projects/glorious-intersection', color: '#5f7390', x: 4.7, image: '/img/arcade/glorious-intersection.webp', deck: 'levers', art: 'cap' },
];

/** The claw machine, and where whoever is playing it stands. */
export const CLAW = { x: 6.45, stick: { x: 0.3, y: 1.05, z: 0.02 }, button: { x: 0, y: 0.99, z: 0.03 }, player: { x: 0.15, z: 0.43 } };
