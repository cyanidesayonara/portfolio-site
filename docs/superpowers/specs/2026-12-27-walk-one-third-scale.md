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

1. **Center.** Francesc Layret gets lanes of real width (done with this document). Then Avinguda d'en Martí Pujol, 21 m wide, from Francesc Layret down to the station, on what was empty ground behind Carrer del Mar's houses (done). The station moves just past its mouth, toward Barcelona, with its forecourt, and the avenue's underpass runs on to the beach (done). Then Plaça de Pompeu Fabra goes about 25 to 30 m further inland and Francesc Layret grows to meet the avenue.
2. **Pier, distillery, La Llauna, Pont Vermell.** Between 45 and 100 m toward Barcelona.
3. **Pep Ventura and Mercat Torner.** 60 to 105 m toward Barcelona and about 30 m inland, with real blocks in the gap.
4. **Port, canal, Gorg, Palau, Màgica.** 160 to 190 m toward Barcelona. Gorg and the Palau also go about 50 m inland.
5. **Montgat side.** Can Solei goes about 100 m the other way, with the Rambla and Sant Pau i Prim stretching to match.

The C-31 follows, about 45 m further inland. The map ends up about 830 m long instead of about 600.

Finished squares and landmarks move whole, unchanged. The ground between them gets streets and houses, not empty paving.
