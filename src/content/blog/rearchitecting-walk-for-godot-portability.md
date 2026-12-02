---
title: "Rearchitecting a 3D town walk around a Godot-portable JSON schema"
description: "What the first /walk build taught us about corridor clamps, street scale, and local-frame offsets, and how v2 rebuilds the 17-district town on pure JSON data."
date: 2026-12-01
draft: true
tags: [threejs, godot, typescript, architecture]
project: path-of-leash-resistance
cover: /img/projects/leash-eixample.jpg
coverAlt: A walk through the Eixample in Path of Leash Resistance
---

The first version of `/walk` grew organically, district by district, until it covered a recognizable miniature of a Catalan coastal town from the beach to the hilltop church. Along the way, that prototype exposed four structural bottlenecks that were worth fixing cleanly before carrying the town into *Path of Leash Resistance* 2.0 in Godot.

## What v1 taught us

The original map worked well enough for a single-street prototype, but scaling it up revealed friction in four places:

- **Corridor clamps everywhere.** Each new neighborhood (`clampPepVentura`, `clampGorgNord`, `clampFabrica`, `clampCanSolei`) enforced its own axis-aligned walking bounds. You could walk down a street, not freely around a block.
- **Squeezed proportions.** Streets and sidewalks were compressed to fit inside early district boxes, and most buildings were single-sided facades rather than blocks you could circle on all four sides.
- **No continuous frontage behind the tracks.** The seafront strip sat right against the railway fence without a full-length street and sidewalks on both sides of the R1 line.
- **Local-frame offset shims.** Re-orienting the map to match the real town required shifting whole districts via `HILL_DX`, `MARINA_DX`, `GORG_DX`, and `RONDA_DZ` wrappers.

## Free city-wide walking on a 1.6x grid

In `/walk?v2`, we stretched the world to roughly `960 m x 740 m` across 17 tiled districts and retired every per-district corridor clamp. Millie and her human now walk freely anywhere on streets, sidewalks, plazas, parks, and beaches, bounded only by building and prop colliders in `ColliderGrid`, explicit linear barriers (railway fences, guardrails, canal walls), and deep water.

Two-lane streets get a `6.5 m` carriageway flanked by `2.5-3.0 m` sidewalks with a `0.14 m` curb step-up on both sides, including continuous streets and sidewalks on both the seaward (`Carrer d'Eduard Maristany`) and inland (`Avinguda de l'Estacio`) sides of the R1 railway, linked by underpasses and footbridges. Every urban parcel marked `walkAround: true` is checked at schema validation time (`validateTownMapV2()`) to guarantee at least `1.5 m` of clearance from neighboring parcels on all four sides.

## Zero Three.js imports in the schema

To make the layout reusable in Godot for *Path of Leash Resistance* 2.0, `TownMapV2` (`src/scripts/walk/v2/schema.ts`) is pure TypeScript and JSON with zero Three.js dependencies. A manifest (`map.json`) points to 17 per-district JSON files (`districts/<id>.json`), each composed of six portable primitives:

- `surfaces`: ground rectangles (`paving`, `asphalt`, `sidewalk`, `sand`, `grass`, `deck`, `water`) with optional elevation.
- `roads`: polylines with carriageway width, left/right sidewalk widths, curb height, and crosswalk positions.
- `parcels`: 4-sided building footprints with facade styles, floor counts, and made-up shopfront slots.
- `barriers`: linear fence and guardrail polylines converted into thin box colliders.
- `crossings`: grade-separated `underpass`, `footbridge`, `bridge`, `stairs`, and `ramp` spans with elevation profiles and AI waypoints.
- `anchors`: named `poi`, `pipica`, `metro`, `station`, `booth`, `home`, and `spawn` markers so gameplay hooks never hardcode coordinates.

## Parallel rollout behind `/walk?v2`

Rather than breaking the live `/walk` route mid-refactor, `game3d.ts` dynamically imports `./v2/runtime` only when `?v2` is in the URL. That kept v1 untouched while we built and verified the v2 engine across six staged PRs, with `tools/smoke-check.mjs` checking the 2D street, v1 `/walk`, and `/walk?v2` (~90 draw calls at spawn, 64-128 across districts) on every build.
