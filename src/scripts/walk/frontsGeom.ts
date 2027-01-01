/*
  What people leave out in front of the houses, and how much room each thing takes. Pure, for the tests and
  tools/front-spots.mjs; fronts.ts builds them.
*/
import type { Trade } from './shopTrades.ts';

export const FRONTS = ['fruit', 'water', 'flowers', 'bar', 'books', 'clothes', 'hardware', 'fish', 'pets', 'chairs', 'pots', 'bike', 'junk'] as const;
export type FrontKind = (typeof FRONTS)[number];

/** Half the length along the wall, half the depth, and the height. */
export const FRONT_SIZE: Record<FrontKind, readonly [number, number, number]> = {
  fruit: [0.82, 0.4, 0.95], water: [0.5, 0.3, 0.8], flowers: [0.66, 0.34, 0.85], bar: [0.72, 0.32, 1.2], books: [0.6, 0.3, 1.0],
  clothes: [0.72, 0.28, 1.5], hardware: [0.6, 0.32, 1.9], fish: [0.5, 0.32, 0.8], pets: [0.56, 0.26, 0.6], chairs: [0.66, 0.34, 0.9],
  pots: [0.62, 0.25, 0.9], bike: [0.9, 0.28, 1.1], junk: [0.95, 0.38, 1.8],
};

/** What each trade puts out; the ones left out keep their pavement clear. */
export const TRADE_FRONT: Partial<Record<Trade, FrontKind>> = {
  fruit: 'fruit', grocery: 'water', flowers: 'flowers', bar: 'bar', books: 'books', clothes: 'clothes', hardware: 'hardware', fish: 'fish', pets: 'pets', hair: 'chairs', bakery: 'pots',
};

/** kind (a place in FRONTS), x, z, turn about y (out of the wall), district that builds it. */
export type FrontSpot = [number, number, number, number, string];
