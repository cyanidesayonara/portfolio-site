# `/walk`: one scale for the whole town

Decided with Santtu on 2026-12-27: **distances are a third of the real ones everywhere, and streets, lanes, pavements and squares are close to their real width.** This replaces the scale section of `2026-11-28-walk-reorientation-design.md` (a quarter along the coast, an eighth past 700 m from the station).

Why: houses, people and cars are life size. With distances squeezed to a quarter or an eighth, streets that were narrowed as well felt cramped.

## The rule

- `x = 62 + (along + s * inland) / 3`, `z = 17 + inland / 3`. "Along" is meters along the coast from the station (positive toward Barcelona), "inland" is meters away from the sea.
- `s` straightens the center's streets, which lean about 16 degrees away from square to the coast: 0.289 up to the station's side of town, falling to 0 at 1,200 m along, where the streets are square to it.
- The rule gives where a place goes. How wide it is comes from the real place: a car lane is 3 m, a two-lane street 6 m plus pavements of 2 m or more.
- Things may be nudged so that they stand in the right order and do not overlap. The order along a street outranks the exact meter.

## Where things are and where they go

Positions are middles, rounded. "Now" is before any of this moved.

| Place | Along (m) | Inland (m) | Now x, z | At a third x, z |
| --- | ---: | ---: | --- | --- |
| Station | -7 | 26 | 47, 17 | 62, 26 |
| Market hall | -155 | 288 | 30, 116 | 38, 113 |
| Plaça de la Vila | -299 | 390 | 0, 143 | -0, 147 |
| Museu | -504 | 526 | -51, 167 | -55, 192 |
| Torre Vella | -485 | 606 | -38, 203 | -41, 219 |
| Santa Maria | -472 | 659 | -62, 239 | -32, 237 |
| Pompeu Fabra | -23 | 587 | 107, 182 | 111, 213 |
| La Llauna | 457 | 100 | 152, 46 | 220, 50 |
| Distillery | 420 | -39 | 150, -6 | 199, 4 |
| Pont del Petroli | 511 | -194 | 176, -66 | 222, -48 |
| Pont Vermell | 819 | -31 | 236, 9 | 334, 7 |
| Pep Ventura | 722 | 612 | 222, 190 | 326, 221 |
| Mercat Torner | 483 | 461 | 189, 138 | 249, 171 |
| Gorg metro | 1285 | 650 | 299, 183 | 490, 234 |
| Palau | 1154 | 913 | 271, 265 | 450, 321 |
| Port | 1315 | -260 | 310, -60 | 500, -70 |
| Canal | 1210 | 120 | 302, 55 | 465, 57 |
| Roca i Pi | -420 | 18 | -46, 26 | -76, 23 |
| Sant Pau | -650 | 300 | -122, 80 | -126, 117 |
| Can Solei clock tower | -1203 | 474 | -189, 242 | -293, 175 |

And the center's streets, from OpenStreetMap:

| Street | Now | At a third |
| --- | --- | --- |
| Carrer de Francesc Layret, Plaça de la Vila to the avenue | x -12 to 39, z 159 | x -7 to 61, z 153 to 174 |
| Avinguda d'en Martí Pujol, Francesc Layret to the railway | x 41 to 62, z 155 down to 34 | x 51 to 67, z 174 down to 33 |
| Carrer de la Creu, the sea side of Pompeu Fabra | z 164 | z 174 to 203 |
| Carrer d'Anselm Clavé, its inland side | z 197 | z 201 to 225 |

Carrer del Mar, the market hall, Plaça de la Vila and Francesc Layret are already within a few meters of where the rule puts them, so the center stays and the rest moves out from it.

## Order

Each round is one or more pull requests, and each leaves the whole map walkable.

1. **Center (done).** Francesc Layret has lanes of real width. Avinguda d'en Martí Pujol runs down to the station, which moved just past its mouth, and the avenue's underpass goes on to the beach. Plaça de Pompeu Fabra stays where it is: its corner by the avenue is within about 15 m of the rule, and the real square lies at an angle that the walk's does not.
2. **El Progrés (done).** The map was cut at x 176, everything past the cut went 100 m toward Barcelona, and the real streets between La Fàbrica and Pep Ventura fill the gap (`placaGasGeom.ts`). La Llauna, Pep Ventura and Pont Vermell now stand within about 10 m along the coast of where the rule puts them. By the sea the distillery and the pier went 50 m, to within 5 m of theirs. Between them and the port are a sports court in its loop of road, old houses and apartments.
3. **Mercat Torner (done).** Moved to La Conquista (`x 229..253, z 163..187`, middle `241, 175`, facing seaward over its Plaça Nova forecourt on Carrer d'Alfons XII, just west of the unnamed street at `x 253..260`).
4. **Port, canal, Gorg, Palau, Màgica.** In two parts:
   - **Along the coast (done).** The second cut is at x 341.5, just past Pep Ventura's last houses, and everything past it went 80 m toward Barcelona (90 m was the estimate; 80 puts Carrer de Ponent, the Palau and the port within 6 m of the rule). Carrer del General Weyler, Carrer de Cervantes and Plaça del Cotonifici fill the gap (`cotonificiGeom.ts`), with the old factory and apartments along the promenade.
   - **Inland (done).** The Palau, its park and Màgica went 53 m inland, which puts the Palau within 8 m of the rule. Rambla del Gorg grew by 24 m, so that the metro square stands on the avenue with the stairs 18 m from where the map names the station. The avenue stayed where it was and became Avinguda del Marquès de Mont-roig there. Plaça del President Tarradellas, houses and Avinguda d'Alfons XIII fill the ground up to the Palau (`tarradellasGeom.ts`).
5. **Montgat side (done).** Everything past Carrer de Prim's houses went 108 m the other way: Parc de Can Solei, whose clock tower is now within 5 m along the coast of where the rule puts it, and Plaça de Casagemes, which left Carrer de Prim for its own street, Carrer de Joan Peiró. La Rambla, the promenade and the beach run on to match. Can Mercader, Carrer del Triomf, Carrer de Torrebadal, Plaça Carme Guasch, Plaça de les Gavines and the old cemetery fill the gap (`montgatSideGeom.ts`). The park stays about 65 m further inland than the rule puts it, with its front on Carrer de Sant Bru.

6. **The C-31 (done).** It no longer runs straight: behind the park it stays where it was, and from there it slants inland to where the rule puts it by the Palau, 88 m further than before (45 m was the estimate). Màgica went 36 m inland to stay across it from the Palau. The streets, squares and houses that are really there fill the ground in front of it, from Avinguda del President Companys to Carrer de Ponent (`c31SideGeom.ts`).

The map is now about 830 m long instead of about 600, not counting the coast past the port.

Finished squares and landmarks move whole, unchanged. The ground between them gets streets and houses, not empty paving.
