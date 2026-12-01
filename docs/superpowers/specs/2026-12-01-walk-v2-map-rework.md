# /walk v2 Map Rework Design

Date: 2026-12-01. Status: approved plan (Stage 0).

## 1. Goals and Lessons from v1

The first 3D walk (`/walk`) grew district by district over `data/seafront.json`. That taught us what works (streamed districts, `DirectBuilder` merged meshes, `ColliderGrid`, 120 Hz leash physics, and the follow camera) and what needs a clean rebuild:

1. **Free city-wide walking (no corridor clamps):**
   - Retire all per-district corridor clamps (`clampPepVentura`, `clampGorgNord`, `clampFabrica`, `clampCanSolei`, `MARINA_CLAMP`, etc.).
   - Millie and her human walk freely anywhere on streets, sidewalks, plazas, parks, and beaches, bounded only by building/furniture colliders in `ColliderGrid`, explicit linear barriers (railway fences, guardrails, canal walls, outer map perimeter), and deep water.
2. **Walk-around buildings on all four sides:**
   - Every urban parcel sits on a sidewalk-ringed block with at least `1.5 m` clearance from neighboring parcels so walkers can circle buildings on all four sides instead of hitting dead-end party walls.
3. **Realistic street widths at ~1.6x scale (~960 m x 740 m):**
   - Two-lane streets: `6.5 m` carriageway + `2.5-3.0 m` sidewalks on both sides (`11.5-12.5 m` total corridor, with `0.14 m` curb step-up).
   - Pedestrian streets (Carrer del Mar, Carrer Major, side alleys): `8-10 m` wide.
   - Ramblas (La Rambla, Rambla del Gorg, Rambla de Sant Joan): `24-28 m` wide.
   - Passeig Marítim + boardwalk: `14 m` promenade + `12 m` boardwalk.
4. **Full coastal-to-inland cross-section (streets and sidewalks on both sides of the tracks):**
   - `Sea -> Beach -> Boardwalk (project booths) -> Passeig Marítim -> Walk-around seafront strip -> Full-length Carrer d'Eduard Maristany (sidewalk + 2 lanes + sidewalk) -> Fenced R1 railway -> Inland railway-frontage street + sidewalks -> La Rambla / town grid -> Inland neighborhoods -> C-31 -> Màgica`.
   - Grade-separated railway crossings: central underpass, Plaça del Pati de Vela footbridge, Montgat-side underpass (Sant Pau), and port/canal crossing.
5. **Single world coordinate system:**
   - Author every district directly in world meters (`+Y` up, sea toward `-Z`, southwest/Barcelona `+X`, northeast/Montgat `-X`), eliminating all `*_DX`/`*_DZ` local-frame offset shims.
6. **Godot-portable `TownMapV2` JSON schema:**
   - Pure JSON (`map.json` manifest + per-district `districts/<id>.json`), zero Three.js-specific fields, so both Three.js `/walk?v2` and a future Godot PoLR 2 importer consume the exact same layout data.
7. **Naming and privacy rules (`AGENTS.md` rule 6):**
   - Public place names and landmarks use their real names where they appear in real life.
   - Shops, restaurants, hotels, and brands use made-up parody names only.
   - The hilltop Home remains a generic wooden door; nothing identifies Santtu's actual street or house.

## 2. Coordinate Bands (~1.6x Scale)

World bounds: `x: -360 .. +600` (~960 m), `z: -200 .. +540` (~740 m).

- **Along `X` (Montgat `-X` to Barcelona `+X`):**
  - `-360 .. -160`: Montgat side, Parc de Can Solei i Ca l'Arnús, Sant Pau i Prim.
  - `-160 .. +150`: Casagemes, Old Town / Dalt de la Vila, Carrer del Mar, Plaça del Mercat, Plaça de Pompeu Fabra.
  - `+150 .. +290`: La Fàbrica, El Raval, Coll i Pujol, Rambla de Sant Joan, Pont del Petroli & Fàbrica del Mono on the seafront.
  - `+290 .. +410`: Pep Ventura (Carrer de la República Argentina, Plaça dels Països Catalans, Pep Ventura Nord).
  - `+410 .. +600`: El Port, Canal i Galeria, Rambla del Gorg, Ronda i Parc, Màgica (with Sant Roc and Barcelona on the `+X` horizon).

- **Along `Z` (Sea `-Z` to Inland `+Z`):**
  - `-200 .. -85`: Open sea and Pont del Petroli.
  - `-85 .. -34`: Beach and shoreline.
  - `-34 .. -22`: Wooden boardwalk with project pavilions.
  - `-22 .. -8`: Passeig Marítim.
  - `-8 .. +6`: Seafront walk-around blocks.
  - `+6 .. +18`: Carrer d'Eduard Maristany (sidewalk + 2-lane carriageway + sidewalk).
  - `+18 .. +30`: Fenced R1 railway corridor.
  - `+30 .. +42`: Inland railway-frontage street + sidewalks.
  - `+42 .. +70`: La Rambla.
  - `+70 .. +340`: Town grid, Plaça del Mercat, metro squares (Pompeu Fabra, Pep Ventura, Gorg), Canal i Galeria, La Fàbrica, Sant Pau i Prim.
  - `+280 .. +460`: Dalt de la Vila, Parc de Can Solei, Coll i Pujol, Pep Ventura Nord, Ronda i Parc.
  - `+460 .. +500`: C-31 sunken motorway trench.
  - `+490 .. +540`: Màgica shopping center.

## 3. Godot-Portable Schema (`TownMapV2`)

Defined in `src/scripts/walk/v2/schema.ts` with zero Three.js imports:

- **`MapManifestV2`:** `version: 2`, `units: "meters"`, `worldBounds`, `seaLevel`, `groundY`, `tracks`, and `districtRefs` (ordered list of district manifest entries).
- **`DistrictV2`:** `id`, `label`, `bounds`, optional `resident`, `surfaces`, `roads`, `parcels`, `barriers`, `crossings`, `anchors`, and optional `heightfield`.
- **Primitives:**
  - `surfaces`: walkable ground rectangles (`paving`, `asphalt`, `sidewalk`, `sand`, `grass`, `deck`, `water`) with optional `elevation`.
  - `roads`: polylines with `carriagewayWidth`, `sidewalkLeft`, `sidewalkRight`, `curbHeight`, and optional `crosswalks` / `oneWay`; builders generate asphalt, curbs, crosswalks, and both sidewalks automatically.
  - `parcels`: building footprints (`x0`, `x1`, `z0`, `z1`, `floors`, `facadeStyle`, `faces`, optional `shopfronts`, `walkAround`) that generate 4-sided facades and automatic box colliders.
  - `barriers`: polylines (`rail_fence`, `guardrail`, `canal_wall`, `retaining_wall`, `perimeter`) that generate meshes and linear colliders.
  - `crossings`: grade-separated `underpass`, `footbridge`, `bridge`, `stairs`, and `ramp` definitions with `deckY`, `approachY`, `axis`, and `waypoints` for human AI routing.
  - `anchors`: named `poi`, `pipica`, `metro`, `station`, `booth`, `quest`, `spawn`, `fountain`, and `home` markers decoupling gameplay logic from hardcoded coordinates.

## 4. Staged Rollout (`/walk?v2`)

The rework rolls out in parallel behind `/walk?v2`, one PR per stage, leaving v1 untouched until Stage 5:

0. **Stage 0 (`docs/walk-v2-spec`):** Design spec, `v2/schema.ts`, and `validateTownMapV2()` unit tests.
1. **Stage 1 (`feat/walk-v2-core`):** Wire `?v2` in `game3d.ts`, build the `v2` level loader (`roads`, `parcels`, `barriers`, `crossings`, `surfaces`), collider-bounded free-walk physics with curb step-up, and schema-driven minimap.
2. **Stage 2 (`feat/walk-v2-seafront`):** Seafront, beach, boardwalk + booths, Passeig Marítim, walk-around seafront blocks, Carrer d'Eduard Maristany, R1 tracks, inland frontage street + sidewalks, crossings, Pont del Petroli, Fàbrica del Mono, Hotel Marinada.
3. **Stage 3 (`feat/walk-v2-town`):** La Rambla, Carrer del Mar, Plaça del Mercat, Plaça de Pompeu Fabra, La Fàbrica, Sant Pau i Prim, Parc de Can Solei.
4. **Stage 4 (`feat/walk-v2-districts`):** Dalt de la Vila, El Port, Canal i Galeria, Pep Ventura, Rambla del Gorg, Coll i Pujol / El Raval, Ronda i Parc, C-31, Màgica, Sant Roc horizon.
5. **Stage 5 (`feat/walk-v2-swap`):** Port quests, bosses, chases, NPCs, metro transit, and `walk3d-progress-v1` goals to v2 `anchors`; verify spawn draw calls (`<= 770`) and follow camera; promote v2 to default `/walk`.
