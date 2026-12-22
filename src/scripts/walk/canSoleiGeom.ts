/*
  Pure geometry for the Montgat side behind Sant Pau i Prim (district `cansolei`, roadmap
  Phase D): the passage that carries Carrer de Sant Pau on north through the last block,
  Avinguda del President Companys, and Parc de Can Solei i Ca l'Arnús beyond it. Free of
  Three.js so node --test can exercise it.
*/

/** Carrer de Sant Pau's continuation through the top block of Sant Pau i Prim. */
export const CS_PASSAGE = { x0: -126, x1: -118, z0: 126, z1: 172 } as const;
/** Avinguda del President Companys (road and sidewalks). */
export const CS_AVENUE = { x0: -228, x1: -110, z0: 172, z1: 182 } as const;
/** The park, from the avenue's far sidewalk back to the C-31's verge. */
export const CS_PARK = { x0: -228, x1: -110, z0: 182, z1: 254 } as const;
/** The pond. */
export const CS_POND = { x0: -196, x1: -174, z0: 192, z1: 208 } as const;

const M = 0.4;

/** In the passage or brushing its walls. */
const nearPassage = (x: number) => x > CS_PASSAGE.x0 - 1 && x < CS_PASSAGE.x1 + 1;

/**
  In the avenue or the park (the walkable area north of Sant Pau i Prim)? A step over the
  avenue's near edge still counts, so it is undone there and not by the old streets' limits.
*/
export const inCanSolei = (x: number, z: number) => x < CS_PARK.x1 && x > CS_PARK.x0 - 2 && z < CS_PARK.z1 + 2
  && z > CS_AVENUE.z0 - (nearPassage(x) ? M : 2);

/** Keep a walker in the avenue or the park. */
export function clampCanSolei(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(CS_PARK.x0 + M, Math.min(CS_PARK.x1 - M, x)),
    z: Math.max(CS_AVENUE.z0 - M, Math.min(CS_PARK.z1 - M, z)),
  };
}

/** Within Carrer de Sant Pau's line, where a walker may go on north past the old street end. */
export const inSantPauPassage = (x: number) => x > CS_PASSAGE.x0 + M && x < CS_PASSAGE.x1 - M;

/**
  Keep a walker in the old streets of Sant Pau i Prim, whose streets end at `endZ`, or in the
  passage that runs on from there. A step into the passage's wall is undone sideways.
*/
export function clampSantPau(x: number, z: number, minX: number, endZ: number): { x: number; z: number } {
  if (z > endZ + 0.4 && nearPassage(x)) return { x: Math.max(CS_PASSAGE.x0 + M, Math.min(CS_PASSAGE.x1 - M, x)), z: Math.min(z, CS_PASSAGE.z1) };
  return { x: Math.max(minX, x), z: Math.min(z, inSantPauPassage(x) ? CS_PASSAGE.z1 : endZ) };
}
