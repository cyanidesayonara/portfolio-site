/*
  Where the port sits along the coast. The marina district, its runtime, the kids'
  kickabout and the Llevant swell are written in the marina's own local frame; the world
  position is that frame shifted by MARINA_DX along x. Like the real port southwest of
  the old pier, the breakwater's root meets the end of the beach (local x -214, world
  x 438), the canal runs inland right beside it, and the boatyard end is the far +x side.

  Kept free of Three.js imports so node --test can use it.
*/
export { shiftX, shiftXZ } from './hillOffset.ts';

/** World x = marina-local x + MARINA_DX. */
export const MARINA_DX = 652;

/**
 * Canal i Galeria and Palau i Parc share the port's frame: Gorg's canal runs straight inland
 * from the port's canal, as the real one does, and Ronda sits north of Gorg.
 */
export const GORG_DX = MARINA_DX;
export const RONDA_DX = MARINA_DX;
/** The avenue, its roundabout and the tram (avenueGeom.ts, tramGeom.ts): world z = local z + AVENUE_DZ. */
export const AVENUE_DZ = 88;
/**
 * Palau i Parc sits further inland still: world z = local z + RONDA_DZ. Between it and the avenue are
 * Plaça del President Tarradellas and Avinguda d'Alfons XIII (tarradellasGeom.ts).
 */
export const RONDA_DZ = 141;
