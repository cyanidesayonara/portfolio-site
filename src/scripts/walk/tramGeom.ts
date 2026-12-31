/*
  The tram on Avinguda del Marquès de Mont-roig: its line comes in from Barcelona down the middle of the avenue
  and ends at the stop beside the roundabout, after what Santtu drew on the ICGC aerial
  (2026-12-27). One lane of cars passes on each side. Free of three.js, in the avenue's local frame like avenueGeom.ts.
*/
import { AVENUE_X1, CROSSINGS, ROAD } from './avenueGeom.ts';
import { RONDA_DX } from './marinaOffset.ts';

/** The strip between the two lanes: from the roundabout into the haze. */
export const TRAM_STRIP = { x0: -161.6, x1: AVENUE_X1 - RONDA_DX, z0: ROAD.z - 3.2, z1: ROAD.z + 3.2 } as const;
/**
  The track lies on the strip's seaward half. `x0..x1` is the range of the tram's middle, `halfLen` its
  half-length nose to nose; at x1 it is out in the haze.
*/
export const TRAM = { z: ROAD.z - 1.65, stopX: -150.4, x0: -150.4, x1: -66, halfLen: 8.9, bufferX: -160.1 } as const;
/** The platform, inland of the track, and the shelter on it (its back to the cars). */
export const TRAM_PLATFORM = { x0: -161.2, x1: -141.4, z0: TRAM.z + 1.45, z1: TRAM_STRIP.z1 - 0.2 } as const;
export const TRAM_SHELTER = { x0: -155, x1: -145.8, z0: TRAM_STRIP.z1 - 2.3, z1: TRAM_STRIP.z1 - 0.3 } as const;
/** The zebra people cross the tracks by, just past the end of the platform. */
export const TRAM_CROSSING = CROSSINGS[1];
export const TRAM_TOTEM = { x: -160, z: 142 } as const;
/** Poles for the overhead wire, on the strip's inland edge. */
export const TRAM_MASTS: readonly number[] = [-157.4, -140.6, -124.5, -108.5, -92.5, -76.5, -60.5];
