---
title: "Building PoLR 2, part 1: why a sequel, and what the first game taught"
description: "Path of Leash Resistance 2 moves the leash game into a 3D miniature Barcelona. Why start over instead of extending the first game, what the first one taught, and the plan."
date: 2026-12-07
tags: [godot, polr-2, devlog, testing]
project: path-of-leash-resistance-2
---

Path of Leash Resistance is a game about walking a dog that has opinions. You are the dog, your human walks on autopilot with their phone, and the leash is a real rope: you wind it round lampposts, cinch your human to a bench and, if you get the angle right, fling them across a plaza. The first game is top-down 2D, and it's out on the web, itch.io and the Microsoft Store.

This series follows the sequel. Path of Leash Resistance 2 is the same game a generation on: 3D, in a living miniature Barcelona you can walk around. The plan is to write a post per milestone or notable discovery, with what we tried and what we learned.

## Why not just extend the first game

The first game's rope is a flat Verlet chain on a plane. Everything that would make the sequel feel new needs height: a leash that drapes over a bench, catches on a kerb, snags on a café chair or passes over a bollard. Add rigged characters, a follow camera, real rigid bodies to knock over and couch co-op for several dog-and-human pairs, and very little of the 2D game's structure survives.

There was also a 3D test run already. The 3D walk on this site is a Three.js port of the 2D game, and it proved the rope works in metres (68 px = 1 m, a 5 m leash, 120 steps a second). It also showed where a port runs out: the rope still had no height, and a larger map mostly added empty paving.

So PoLR 2 is a new Godot project, built from the first commit around what the first game taught.

## What the first game taught

The first game reached about 219,000 lines and 2,400 commits. Most of its lessons were about structure:

- **Big orchestrator files happen by default.** The main script reached 13,700 lines, and every change started with finding your way round it. The sequel fails a check when a file passes about 800 lines.
- **The rope is the constraint.** Three generations of separate wrap bookkeeping drifted away from the drawn rope. The sequel has one rope, and the points you see are the points that pull.
- **Simulation apart from drawing.** The sequel's game rules run in a deterministic simulation at 120 steps a second, with no reference to anything on screen. That makes every play session a replay, and every replay a test.
- **One pair was assumed everywhere.** The first game took a single dog-and-human pair for granted in about 1,900 places. The sequel passes the dog, the human and the rope in from day one.
- **Budgets checked by hand get missed.** Some views passed 770 draw calls before anyone looked. In the sequel, budgets are tests over fixed camera spots, measured on both of my laptop's GPUs, the integrated one standing in for a weak handheld.
- **CI is a shared resource.** A busy day of builds once got the first game's repository disabled for a few hours. The sequel tests locally first and keeps CI small.

## The plan

The world is built in barris: compact, free-walking neighbourhoods of a few blocks each, linked by metro and train, with missions authored as walks through them. Gràcia comes first. Real places, parody businesses.

The milestones each end in a decision, not a date:

1. **Foundations.** The deterministic simulation, replays, layouts loaded from data, capsule stand-ins for the dog and the human, and the test tools. Done.
2. **The toy.** One question: is the rope fun in 3D, with grey boxes and no goals? The rope has height now, the tug of war and the whirl round a pole are in, and the camera picks its mode by situation. If fooling around with it for ten minutes isn't fun, nothing else starts.
3. **A vertical slice.** Gràcia at full quality: art, animation, people, sound, a few missions and co-op for two pairs.
4. **Decide.** Go, rescope or stop, with the slice in hand.

## Testing first

The one thing I changed most from the first game is how the work is checked. I play builds for feel, never to hunt bugs, so when I do find a bug, the first fix is the missing automated check. Every pull request that touches the game gets a Windows build and a short feel card: three to five concrete things to try. The tooling now being built opens that build from a link on the pull request and walks me through the card inside the game, one item at a time, recording pass or fail with a replay.

Underneath that, the simulation is deterministic, so a replay of any session plays back exactly, and next comes seeded random play: thousands of steps, checking on every one that the leash holds, the rope stays above the floor and the dog stays on screen.

Next time: the rope, and what it took to give it height.
