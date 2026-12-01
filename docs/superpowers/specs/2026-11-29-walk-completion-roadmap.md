# /walk completion roadmap

Date: 2026-11-29. Status: proposal, for Santtu's review.

Santtu's feedback after the re-orientation went live (2026-11-28) asked for two things. The first is a round of fixes. The second is the goal of finishing `/walk` as a "complete" miniature of the real town, then carrying the lessons into PoLR 2. This document covers what is left after the fix batch (`fix/walk-feedback-batch1`), in a proposed order.

Sources: OSM queries (node and way ids are kept in the research notes), Catalan Wikipedia, and local press, all checked by a second reader. Anything a source did not confirm is marked "unverified".

## Naming

Santtu now allows real place names "like where they appear in real life". That loosens AGENTS.md rule 6 ("keep the town unnamed on screen"). The same PR that first puts a real name on screen should also update these, so they agree:

- AGENTS.md rule 6
- the 2026-11-28 re-orientation design (lines 78 and 118)
- the `metro.ts` header

The privacy rule does not change: the hilltop Home stays a generic door, and nothing identifies Santtu's street or house.

**Businesses get made-up names (Santtu, 2026-11-29).** Landmarks and public place names can be real (the "Port Badalona" letters, the Pont del Petroli, streets and squares), but real businesses and brands stay out of the game. Shops, restaurants, hotels and products get parody names, the way GTA does: the anise distillery is "Fàbrica del Mono", the port hotel is "Hotel Marinada", the seafood place on the port is "La Barca Torta". The real business names below are research references for what kind of place stands where; each gets an invented name in the game.

## Done in the fix batch (for reference)

These items from the feedback are fixed on `fix/walk-feedback-batch1`:

- signs mirrored from behind
- gangways sloping the wrong way
- speech bubble overflow
- the metro well visible through the paving
- the Plaça del Mercat station showing as a bare hole (the streamer hid it)
- the tram running through the canal railings
- missing ground at the Pavelló
- church and cornice z-fighting
- people gliding
- music order (Summer Trip, then Makes Shift Salvation)
- walk-through pier boulders
- the leash middle vanishing in close cameras
- the yank, which is now an eased pull with a pose for the human and the dog

## Phase A: the old pier and the monkey (Pont del Petroli)

Status: done on `feat/walk-pier-port` (pier at x 176 with the apron, gate, bents and ring, the monkey on his block, the "Port Badalona" square and sign, Hotel Marina Badalona, Trafalgar del Mar, and the distillery's "Anís del Mono" sign).

What the real pier is like:

- Built in 1965 for oil tankers.
- Straight, about 240 m long and 3.20 m wide, with a timber deck and stainless railings.
- Concrete twin beams on crossbeams, with steel pile pairs every 15 m.
- Closed since storm Gloria (January 2020).
- The 2026 rebuild adds a ring ("donut") platform at the end, about 132 m2. Reopening was targeted for late 2026 but is not confirmed as of 2026-11-29.
- At its root, a funnel-shaped apron leads from the promenade to a gate.
- No source mentions boulders. They are a game invention.

The bronze monkey (Susana Ruiz Blanch, 2012):

- sits on a concrete block on the apron, about 8 m before the gate, on the Montgat side
- holds an anise bottle in its left hand and looks at it
- has a human, Darwin-like face

Its height, block size and facing are unverified.

Proposal:

1. **Move the pier.** The game pier is about 9 game m too far toward Montgat. Anchor it to the distillery instead (pier axis about x 176).
2. **Replace the boulders** with the real gate and a short fence, plus the apron.
3. **Rebuild the deck** with the real structure: timber, stainless rails, bents every 15 m, no tall lamps (OSM tags it unlit).
4. **End platform:** the ring if it has reopened, or a works fence if Santtu prefers the closed state.
5. **Rebuild the statue** on its block, with the bottle. Use one bronze mesh (one draw call).
6. **Fix the goal wording.** The `pier` goal becomes "Reach the monkey at the pier gate" if closed, or "Reach the ring" if open.

**Decided (Santtu, 2026-11-29):** show the pier open, with the rebuilt ring platform. The real pier is under maintenance, but the platform will open once the work is done.

## Phase B: the seafront toward Barcelona (seaward of the tracks)

Status: done on `feat/walk-seafront-strip` with option A (buildings back onto the rail fence, z -6..3.6, shopfronts on the promenade). From x 100 toward the port: Club de Rem, the L'Esplèndid bar, a row of three restaurants (Mona Beach, El Pescaire, La Terrasseta), two basketball courts, the distillery, an apartment block with El Mico Feliç below, a taller block with Aroma de Sal, Dolcetta and Pizzeria Vesuvi, a third block, a tower with Tapes i Més, and the old concrete factory ("Antiga Fàbrica", future comics museum) beside Hotel Marinada. Three beach bars stand on the sand (Xiringuito Candela, Sol and La Ona). All business names are made up. The masts moved to the promenade's seaward edge and the pedestrian path to the boardwalk along this stretch.

Real cross-section, from the tracks seaward: the railway, Carrer d'Eduard Maristany, a 40-70 m strip of buildings, the Passeig Marítim, then the beach. Today the game has no street and no building strip there.

Placements, from OSM and converted with the scale rule:

| Game x | What goes there |
| --- | --- |
| 93..128 | Low clubs and bars: Club de Rem Badalona (97), L'Estupendu (105), a promenade row of restaurants. Mi Candé on the sand (about 122). |
| 129..137 | Two basketball courts. |
| 138..162 | The distillery, named "Fàbrica del Mono" in the game: gate on the street side, chimney toward the promenade, brick pilasters, tiled roofs. Chiringuito INTI on the sand (about 158). |
| about 176 | The pier root and the monkey (Phase A). |
| 174..228 | Apartment blocks with ground-floor restaurants (The Good Monkey about 178, Aroma de Mar about 199) and a beach bar at about 228. |
| 238..256 | Two 13-14 floor towers (scaled down), the old CACI concrete factory (1899) between them, ground-floor restaurants. |
| about 259..273 | The real Hotel Marina Badalona (15 floors; "Hotel Marinada" in the game) at the root of the port, as a slim tower on the marina's land edge. |

Two options for room:

- **A:** buildings back onto the rail fence.
- **B (preferred):** move the promenade onto the deck band past x 96, so there is room for a service lane named Carrer d'Eduard Maristany.

Lamp masts, benches and cycle glyphs move out of the way. Recheck draw calls at spawn, the pier root and the port junction.

The "BADALONA" sign: the research could not confirm where the big letters stand or exactly what they say. The only lead is a 3D sign at the port (Plaça de la Marina).

**Decided (Santtu, 2026-11-29, with photos):** the sign reads **"Port Badalona"**.
- Big blue 3D letters, "Port" stacked above "Badalona", on a long low white plinth.
- It stands on the paved, sand-colored square in front of Hotel Marina Badalona, at the port's northeast corner, by the beach end.
- Behind it are rows of palm trees in round white planters, and the marina's masts are beyond.
- Santtu says the new pier starts there too, to the left of the sign.

The hotel, from the developer's render, is a tall white tower with blue window bands on a low white pavilion. The pavilion has a planted roof with palms.

On the map:
- Mercadona is just northeast of the hotel, and La Mar de Tapes is beyond it.
- The Trafalgar del Mar restaurant is just southwest of the hotel.
- The square sits at the root of the marina's long east breakwater.

Build the square, the sign and the hotel together at the marina's land edge (game x about 258..275), clear of El Mico's arena (now the kickabout's quay).

## Phase C: metro stations, each in its own square

Status: Pep Ventura done on `feat/walk-metro-pep-ventura`. Carrer de la República Argentina (x 209..217) runs from the Rambla through the blocks to Plaça dels Països Catalans (x 198..228, z 156..186), where the metro well now sits at z 166.8..169.2, in line with Pompeu Fabra. The square has plane trees, benches, a newsstand, a churro stand, a small playground and lamps (`pepVentura.ts`, walkable shapes in `pepVenturaGeom.ts`). The picker uses the real station names. Pompeu Fabra done on `feat/walk-metro-pompeu-fabra`: Plaça de Pompeu Fabra now runs from Carrer Major back to z 200 (x 14..48), with the blocks around it trimmed, a new block closing its east side, plane trees, benches, a drinking fountain, a playground, the Bar El Racó kiosk with tables, and lamps. Gorg done on `feat/walk-ronda-inland-gorg-square`: Ronda i Parc moved 88 m inland (`RONDA_DZ`, z 196..284) and the freed band became Rambla del Gorg, a tree-lined rambla from Gorg's north fence up to the Gorg metro square (x 284..332, z 152..190) and on to Ronda; the shopping center stand-in moved beyond Ronda (z 300) and the map grew to z 316. All three stations now sit on one inland line, each in its own square. Phase C is complete.

Mapping:

| Game id | Real station | Square |
| --- | --- | --- |
| `plaza` | Badalona Pompeu Fabra | Plaça de Pompeu Fabra |
| `progres` | Pep Ventura | Plaça dels Països Catalans |
| `gorg` | Gorg | Square name to be confirmed |

All three real stations are about 530-690 m inland, so they belong on one inland row with today's Plaça del Mercat well (game z about 167). The plan is to put each in its own square at about z 156-196:

- **Pompeu Fabra** (well unchanged at x 35-41): grow the square to about x 14-62. Trim the plaza block and the hill filler blocks that crowd it.
- **Pep Ventura** (well at about x 211-217): new square at about x 198-228, z 158-186. Carrer de la República Argentina leads to it from the Rambla. This replaces today's seafront-side well at z 40.
- **Gorg** (well at about x 288-294): square at about x 272-306, z 156-188. This first needs Ronda moved inland by about 90 (a new `RONDA_DZ`), because today's C-31 trench crosses that spot. The band Ronda frees becomes a new district along Rambla del Gorg.

Picker labels become the real station names. Keep `plaza` first in `metros`, because it is the 2D-street link and the `?at=` default.

A fourth station later: La Salut (L10 Nord), or Sant Roc (L2) just past the +x map edge, as a destination in the picker only. The station named Santa Coloma is on L1 and far inland.

Order: Pep Ventura first (self-contained), then Pompeu Fabra, then the Ronda shift together with Gorg.

## Phase D: hill to the bottom, Màgic, and the western side

Status: step 2 (the hill move) done on `feat/walk-hill-move`. `HILL_DX` -48 became -62: Dalt de la Vila sits 14 m further toward Montgat, Carrer Major runs on to the foot of the climb (x -65..-59) past its old end, the town's blocks east of the hill reach west to meet it, and an excavated corner of Roman Baetulo (fenced dig, house walls, mosaic, columns) opens on Carrer Major's north side. Step 3 done on `feat/walk-c31-mall`: the C-31 runs in a sunken trench behind the hill and Pep Ventura (`c31`, z 256..290) with traffic, railings, lamp masts and tunnel portals, with a row of distant blocks beyond it, and Màgica (the made-up name for the real Màgic) stands beyond Ronda i Parc at the bottom right (`magica`), replacing the old stand-in box (`c31.ts`). Step 7 (the Montgat-side fill) done on `feat/walk-montgat-side`: Carrer de Sant Pau runs on north through a passage in Sant Pau i Prim's top block to Avinguda del President Companys, and across it Parc de Can Solei i Ca l'Arnús (`cansolei`, walkable) has lawns, paths, a pond, the Ca l'Arnús villa, the Can Solei farmhouse, trees, palms, benches and a playground; the C-31 runs on west behind it to the map edge, and plain blocks beyond the edge make a skyline (`canSolei.ts`). Steps 4-6 (inland fills around Gorg, Pep Ventura and Coll i Pujol) and step 8 (Sant Roc, horizon scenery) remain optional.

The big map shows the sea at the top, so these are world directions:

- "bottom" is +z (inland)
- "bottom right" is +x, +z (toward Barcelona, inland)
- the screen's left edge is the Montgat side

The real C-31 runs right behind Dalt de la Vila, and Màgic sits beyond it on the Barcelona side.

Proposal:

1. Grow the map inland to the C-31 line (`mapBounds.z1` from 256 to about 410) and lower the minimap scale.
2. Move the hill to its true position: `HILL_DX` from -48 to about -65, keeping z. Add the Roman remains on its slopes (Baetulo, Torre Vella, Casa dels Dofins).
   - An alternative is to also push it inland by about +45 so it sits against the C-31. That puts it off-scale by about 50 m, and the current hill local frame shifts only x, so z support would be needed.
3. Add the C-31 band, the Palau Olímpic, and Màgic with its real name at about x 260..310, z 345..395. Remove the stand-in mall box.
4. Fill in, district by district, each with new ids and goals (never reuse old ones):
   - Gorg inland (see Phase C)
   - Pep Ventura and the Raval
   - Coll i Pujol and the Rambla de Sant Joan
   - the Montgat side inland (Parc de Can Solei i Ca l'Arnús, Avinguda del President Companys)

**Decided (Santtu, 2026-11-29):** the side to fill is the screen's left, the Montgat side. Step 7 below is the main fill, not an afterthought.

## Phase E: quests that feel real

Every quest was rated for realism. The ones that feel off, with grounded replacements that reuse the same mechanics:

| Today | Replace with |
| --- | --- |
| Runaway recycling bins (La Fàbrica) | A rubbish truck reversing with its beeper while a worker rolls a container across, or a double-parked delivery van with a hand truck of crates. |
| Runaway butane bottles (Sant Pau) | Storm runoff down both gutters: keep to the middle of the street or get splashed. Badalona streets flooded in December 2025. |
| Runaway shopping carts (Gorg) | A worker pushing a trolley train back across the esplanade, or kids chasing a football. |
| Delivery scooters (Ronda) | Keep, but put riders on them (reuse the promenade riders). |
| El Mico boss (port) | Retire the boss monkey (the real monkey is the pier statue) and put a port kickabout in its slot: block or catch the kids' shots. |
| Mosaic Guardian (hill) | A school trip at the Museu de Badalona over the Roman remains, or keep the guardian but remodel it (Phase F). |
| Boat wake | A Llevant swell over the breakwater. |
| Castellers | Keep, but relabel: stay quiet while the tower rises, bark on the enxaneta's wave. |
| Senglars | Keep and tune: dusk, a sow and young coming down from the Serralada de Marina, and "give them a wide berth" instead of outrunning them. |

Goal ids stay the same so saved progress keeps working; only labels and content change.

**Deferred (Santtu, 2026-11-29):** leave the quest changes for last, after the other phases.

Status: the four lane chases are reskinned on `feat/walk-realistic-chases` (same mechanics and goal ids): La Fàbrica's runaway bins became the morning delivery rush (workers running hand trucks of crates), Sant Pau's butane bottles became storm runoff surging down the gutters, Gorg's shopping carts became a worker pushing a trolley train, and Ronda's delivery scooters got their riders. El Mico's boss became the port kickabout on `feat/walk-port-kickabout`: three kids shoot at a goal of two backpacks by the canal end of Moll de Llevant, and Millie stops their shots (six shots; ground shots, lobs that drop late and feints that switch corners; three saves win, four goals lose). The boat wake became the Llevant swell on `feat/walk-llevant-swell`: sets break over the breakwater's parapet behind Millie on her way back from the lighthouse, each breaker telegraphed on the walkway, and she and her human must get down the ramp to the quay first. The Guardian became a school trip on `feat/walk-school-trip` (Santtu chose the trip): the museum guide talks beside the marble legionary, kept as a static exhibit, while kids drift toward the terrace edges, and Millie heads them off and barks to send them back. On `feat/walk-castellers-senglars` the castellers became a castell you keep quiet for and cheer on the aleta, and the senglars became a sow and her young coming down the climb that you give a wide berth. Phase E is complete.

## Phase F: leash and character polish

Status: steps 1-2 done (#48). Steps 3-4 done on `feat/walk-character-shapes`: people have a shaped torso (waist and shoulders), tapered limbs with knees and elbows, mitten hands with thumbs, shoes with soles, and a nose, ears and brows, the hair tipped back; every person's parts merge per joint (`collapseRig` inside `makePerson`). The Roman guardian is now a weathered marble legionary statue (muscle cuirass, belt and strip skirt, cape, crested bronze helmet over a carved face, curved shield, pilum) with its weak point as a mosaic roundel flush in the chest, and calmer animation. Steps 5-6 done on `feat/walk-character-polish-2`: clearly metallic parts (metalness 0.6 and up) bake onto a shiny vertex-colored material instead of the matte one; the senglars have a barrel body with a shoulder hump, a wedge head, a bristly mane and thin legs on hooves; Millie and the other dogs have a tapered snout, legs that bend at the elbow or hock, and oval paws; El Dimoni has a pear-shaped body, curved horns, a toothy grin, clawed hands gripping the fork, a tail, and sways instead of hopping. The castellers are unchanged.

The leash fix batch already did the following:

- The rope stays solid.
- The rope is one tube mesh.
- The rope starts at the collar.
- The sag eases.
- The yank is a pull.

Leash work still open:

- simulate rope height, so it drapes over curbs and steps
- collide the rope with the human and dog bodies
- cap visible stretch

Characters, in order of visual return for the effort, all inside the 770-call spawn budget:

1. **Free budget first.** Merge the Dimoni rig, and add a no-chunk bake for small rigs.
2. **Humans: cheap wins.**
   - Damp all poses.
   - Give people without a dog a natural arm swing.
   - Add idle life: weight shift and breathing.
   - Make nearby people glance at Millie.
3. **Humans: shape.**
   - Shaped torsos with a waist and shoulders.
   - Tapered limbs.
   - Mitten hands and soled shoes.
   - Nose, ears and brow.
   - Hair and clothing variants.
   - Children.
4. **The Roman guardian.** Turn it from a mech into a weathered marble legionary:
   - a muscle cuirass
   - a helmet with a crest
   - a curved shield
   - two-segment limbs
   - no glowing sphere or visor
   - calmer animation
5. **Restore roughness and metalness** in baked materials, so bronze and gold read as metal.
6. **Other characters.** Senglars, the Dimoni, castellers, the dog's legs and snout.

## Notes from Santtu's walk-through (2026-11-29)

- **Port Badalona square:** the letters should stand behind the rows of potted palms, at the back of the square. Rearrange alongside the kickabout's quay. Done (#64): two rows of palms on the promenade side, the letters at the back.
- **Behind the strip:** there should be a street and a footpath between the strip's buildings (restaurants, cafés, hotel) and the railway. Done (#65): Carrer d'Eduard Maristany, two lanes and a footpath; the strip moved 4 m seaward and its shops face the boardwalk (Santtu: keep areas wide open).
- **Plaça del Pati de Vela:** around or after the unmarked block between the pizzeria and Tapes i Més, a square with a grassy incline and the bronze statue on a tall plinth, plus a small red footbridge over the tracks. Done on `feat/walk-pati-de-vela`: the square replaces the unmarked block, with the lawn, an unnamed bronze figure on a 3.2 m plinth, and a walkable red footbridge with a stair on each side of the tracks.
- **More room:** stretch the map so each area has more space. You should be able to walk around buildings on all sides, with streets and sidewalks on the far side of the tracks too. Today it feels squeezed.
- **A later rework:** take the lessons from this version and re-architect the whole map to work better and look more realistic. This is a big update for after the current roadmap, and it may be where PoLR 2's map starts.

## Proposed order

1. Fix batch (merged as #45).
2. Phase A (pier and monkey, open with the ring) together with the La Fàbrica relabel, the "Port Badalona" square and sign, and Hotel Marina Badalona at the port's root.
3. Phase F steps 1-2 (cheap character wins).
4. Phase B (seafront strip).
5. Phase C (metro squares).
6. Phase D (hill, C-31, Màgic), then the Montgat-side fill, district by district.
7. Phase F steps 3-6 as time allows.
8. Phase E (quest replacements), last, as Santtu asked.

After that the town counts as "complete", and the lessons feed PoLR 2.
