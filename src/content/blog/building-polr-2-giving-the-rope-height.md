---
title: "Building PoLR 2, part 2: giving the rope height and passing the toy check"
description: "How the 2D leash became a 3D Verlet chain with gravity, curbs, horizontal bars, and stick-slip, what it cost in GDScript, and passing the ten-minute toy check on Plaça del Sol."
date: 2026-12-13
tags: [godot, polr-2, physics, devlog, testing]
project: path-of-leash-resistance-2
---

In [part 1](/blog/building-polr-2-why-a-sequel), the plan for Path of Leash Resistance 2 had one hard gate before any art or missions could start: Milestone 2, the toy. Drop a capsule dog and a capsule human onto a grey-box Plaça del Sol with no goals, fool around with the leash for ten minutes, and decide whether the 3D rope is actually fun.

We passed that gate on December 12, and the Gràcia vertical slice is now underway. Most of the work getting there was turning a flat Verlet chain into a 3D rope that behaves honestly around street furniture without blowing the frame budget or trapping the player.

## Giving a flat chain height

The starting point was the 120 Hz Verlet model already proven in the [3D walk on this site](/walk): 24 points, a 5-meter reel, 11 solver iterations per step, stiff distance constraints when stretched (0.9) and soft ones when compressed (0.05) so slack hangs instead of coiling into loops on the pavement.

Adding a third axis sounds small until the rope meets a bench, a curb, or a cafe chair. Three additions did most of the work:

- **Gravity and ground surfaces.** Interior points fall under gravity and rest on the pavement, curbs, and the tops of low obstacles instead of hovering on a single horizontal plane.
- **Horizontal bars and body clearance.** Real street furniture is not just vertical cylinders. A bench back, a bike rack, or a terrace rail has horizontal bars the leash can drape over or pass under, and the rope also needs to clear the dog's and human's own bodies so it does not slice through them mid-tug.
- **Stick-slip by obstacle shape.** On a vertical lamppost, friction works by angle around the pole's center. On a long bench or snag box, clamping by angle around the box center throws points sideways into the obstacle, so stick-slip had to switch to distance along the surface instead.

The rule from part 1 stayed intact: there is still no separate wrap table. The 24 points you see on screen are the exact points doing the physics.

## Keeping it fast and deterministic

Because the simulation runs headless at 120 steps a second, every play session is a deterministic replay. That paid off twice during Milestone 2:

First, cross-platform math drift showed up early between Windows and Linux CI runners, so the sim moved to its own `SimMath` helpers to keep replays byte-identical across platforms. Second, we built a seeded soak runner and a "leash lab" to hammer edge cases. Whenever a whirl flung a human strangely or a wrapped rope jammed between two obstacles, the failing replay became a regression test before the fix landed.

Performance got a hard budget too. The target for two ropes on the high-spec test street was 0.55 ms per step in GDScript (leaving headroom for leash-on-leash tangles). After a few optimization passes, two ropes landed at 0.51 to 0.53 ms per step, with a test asserting the budget against a fixed reference loop so slower CI runners do not produce false failures while a real 20% regression still trips the check. That is close to the ceiling for pure GDScript; if we ever need many more simultaneous ropes in Godot, the next step is a C++ GDExtension.

## Passing the ten-minute toy check

With the rope, tug of war, whirl, follow camera, and grey-box Plaça del Sol in place (plus a tilt-shift look test and two-pair couch co-op with dynamic split screen), the M2 test was simple: play on Plaça del Sol for ten minutes with no goals, wrap lampposts, drag the leash through cafe tables and curb bollards, whirl the human off a post, and answer one question: do you still want to keep building on this?

The verdict was yes. The leash itself is already fun to play with, even before animation or sound. It still needs polish in how it moves and reads visually, which is what Milestone 3 is for.

## What is underway in Gràcia

Since clearing Milestone 2, the vertical slice has started coming together fast. The grey boxes on Plaça del Sol and Plaça de la Virreina are giving way to Panot de flor paving, Catalan facades, swaying trees, cafe terrace umbrellas, and overhead garlands. An animated four-leg dog gait and human stride are in, twenty pedestrians and other dog walkers now cross the neighborhood with tangling leashes, the first walk teaches seven mechanics by doing, Festa de Gràcia's El Gegant set piece is in place, and spatial SFX with adaptive Mediterranean music just landed.

Next time: turning grey boxes into Gràcia, and what happens when twenty pedestrians walk through a live leash simulation. You can follow the project on the [PoLR 2 website](https://cyanidesayonara.github.io/path-of-leash-resistance-2/) or browse the [source on GitHub](https://github.com/cyanidesayonara/path-of-leash-resistance-2).
