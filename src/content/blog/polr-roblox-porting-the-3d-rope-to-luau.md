---
title: "Porting a 3D Godot leash to Luau for 12-player Roblox party rounds"
description: "A technical spike bringing Path of Leash Resistance 2's 3D Verlet rope to Roblox: matching Godot within 0.05 mm, stepping 12 pairs in 1.48 ms, comparing two networking schemes at 200 ms lag, and getting Tag running in Studio."
date: 2026-12-13
tags: [roblox, luau, physics, networking, polr-roblox, devlog]
project: path-of-leash-resistance
---

While Path of Leash Resistance 2 focuses on a single-player and couch co-op miniature Barcelona in Godot, the leash mechanic kept suggesting a second, very different game: quick multiplayer party rounds on a compact plaça with a dozen dog-and-human pairs tangling, whirling, and chasing each other at once.

Roblox is an obvious place to test that idea, because matchmaking, accounts, voice, and cross-device play are already solved. The catch is physics and networking. Roblox's built-in rope constraints do not wrap lampposts with stick-slip, and a 120 Hz Verlet solver has to fit inside a live multiplayer server frame without feeling spongy at 200 ms of latency.

So before committing to a prototype, I ran a time-boxed technical spike in a separate Luau repo with hard go/no-go gates. The spike just cleared every gate.

## Matching Godot within 0.05 mm

The first gate was fidelity. Rather than rewriting the leash loosely for Roblox, the entire simulation (3D rope, dog-and-human pair, tug of war, whirl, and data-driven plaça layouts) was ported to pure Luau under `src/sim/`, with zero Roblox Engine dependencies so it runs headless in Lune.

To verify the port, we traced a 12-second whirl session against PoLR 2's Godot simulation. Across the entire trace, the Luau rope stayed within 0.05 mm of Godot, with every whirl state transition landing on the exact same tick. The headless suite now has 115 Lune tests, plus StyLua, selene, and `luau-lsp analyze` running in CI on every pull request.

## Stepping 12 pairs in 1.48 ms

The second gate was server cost. A 60 Hz server frame is 16.67 ms, and the simulation needed to stay well within 5 to 15% of that budget even at full player count.

Running the whole-pair benchmark (dog, human, 3D leash, tug, whirl, and stretch cap at 120 Hz, meaning two sim steps per 60 Hz frame) on the grey-box plaça gave:

- **4 pairs:** 0.50 ms per 60 Hz frame (3.0%)
- **6 pairs:** 0.73 ms (4.4%)
- **8 pairs:** 0.96 ms (5.8%)
- **12 pairs:** 1.48 ms (8.9%)

Roblox Studio's live server matched Lune's speed (0.050 to 0.063 ms per rope step versus 0.0625 ms in Lune) and held 120 Hz cleanly after warm-up (610 steps in 5 seconds against 600 expected).

## Comparing two networking schemes at 200 ms lag

A fast solver does not help if the leash rubber-bands over a real connection. We built both candidate networking architectures behind a single attribute switch so we could test them back-to-back in Studio at 200 ms simulated round-trip lag:

- **Scheme A (server authoritative, client prediction):** The server steps every pair at 120 Hz, and clients predict their own dog and replay ~24 ticks on corrections. Solo feel held up well at 200 ms RTT, and cross-pair contacts are authoritative in one world, but uncompressed bandwidth reached 39.6 KB/s downstream for just two pairs (~1 KB per pair at 20 Hz), which would cross Roblox's 50 KB/s guideline by four pairs without delta compression.
- **Scheme B (client owns its own pair, server validates):** Each client simulates its own dog, human, and leash locally and streams poses to the server, which checks speed bounds (max 12 m/s), timing, and leash reach. Own-dog correction is 0 m by construction at any lag, server sim cost drops to validation only, and bandwidth is roughly a third of Scheme A (6.7 KB/s up, 13.7 KB/s down for two pairs, ~347 bytes per pair).

Both schemes passed every item on the Studio feel card at 200 ms lag. For the four-week prototype, **Scheme B won**: zero local rubber-banding, room for 6 to 8 pairs without writing delta compression first, and casual party rounds can live with bounded client trust. Scheme A stays in the repo for later, in case shared physical objects like a soccer ball or two-rope knots need server authority.

## First round live, and what the soak caught

With Scheme B in place, the first party round is already playable in Studio: **Tag**. One pair wears the bandana and chases the others; you can score a touch tag or pull off a wrap tag around another player's human for bonus points, with a 3-second no-tag-back window, a scoreboard, and a bark cooldown that stops nearby humans for a second.

We also brought over PoLR 2's automated stress tooling: a headless soak runner, a leash lab, and a one-command playtest walker that steps through a pull request's feel card in Studio. The first long soak (140 runs of 120 seconds each) caught four real bugs, including a `-0` input that broke replay determinism, a stretch-cap slip during a pinned whirl, and a flung human bouncing through a solid. All four are now fixed and covered by tests.

## What comes next

With the spike marked Go, the **Leash Fiesta** prototype is time-boxed to four weeks: prove Tag is fun at two players, add a second round (**Fetch Frenzy**, digging up bones and balls to bring back to your human so the lobby works from 1 to 8 players), wire up a 3-minute round rotation with instant mid-round join, and see whether the party-game loop holds up. The Luau simulation and tests are on [GitHub](https://github.com/cyanidesayonara/polr-roblox).
