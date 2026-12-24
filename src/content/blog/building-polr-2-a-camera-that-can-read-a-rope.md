---
title: "Building PoLR 2, part 3: a camera that can read a rope"
description: "Circling a lamppost once spun the camera 794 degrees in eight seconds. How the follow camera learned to leave the player alone, the tests that keep it calm, and what it still got wrong."
date: 2026-12-24
tags: [godot, polr-2, threejs, camera, testing, devlog]
project: path-of-leash-resistance-2
draft: true
---

[Part 2](/blog/building-polr-2-giving-the-rope-height) ended with a promise to write about turning grey boxes into Gràcia. That post is still coming. The camera goes first, because it decides whether anything else in the scene can be seen, and because a misbehaving camera can ruin even an otherwise good game.

The first Path of Leash Resistance looks straight down and never has this problem. In 3D, the leash game asks something awkward of a camera. Its best move is running in circles round a pole, and the player has to see which side of the pole the rope is on and how many times it has gone round.

## 794 degrees

A normal follow camera drifts round until it is behind the character. That is what the first version on the [3D walk](/walk) did, and it met the lamppost badly. Millie runs a circle, the camera turns to get behind her, and "left" now points somewhere new because the controls are relative to the camera. So she curves, so the camera turns again. Eight seconds of circling one pole turned the view by 794 degrees, more than two full spins.

Three rules brought that down to 39:

- **Recenter only when she runs away from the camera.** The pull is strongest straight ahead and fades to nothing at 75 degrees to either side.
- **Never recenter during a whirl.** When the human is flying round a pole, the view holds still.
- **Hold the controls while a direction is held.** If the camera turns while you press left, left stays where it was until you let go.

## Writing it down as tests

The sequel started from those rules, and its camera has a written spec of its own. The target at the top of it is that nobody notices the camera, since players mostly notice one when it fails.

"Feels calm" is hard to test, so the spec turns it into things a machine can measure in a scripted run with no screen:

- Circle a pole five times: under 90 degrees of automatic turning in total.
- Whirl your human and let go: no turning during the whirl, and the flung human is on screen within half a second.
- Take the corners of a six-meter street: the dog is never hidden for more than a quarter of a second.
- A scooter comes from behind at six meters a second: it is on screen at least 1.5 seconds before it arrives.

Random play found what the list had missed. In one run the camera lost the dog for 1.8 seconds because a bollard beside her had pulled it in close. It now goes over anything low enough to see past, and that bollard has a test of its own.

## The other camera

There was a second candidate, quite different from the first: fixed cameras mounted round the square, like surveillance cameras, that swivel and zoom while the game picks which one to show.

The risk is the cut. Change cameras while the leash is halfway round a pole and the keys suddenly turn the dog the other way. So a cut has to wait until nothing is wound or whirling, the new view has to be clearly better than the old one, and a direction you are holding keeps its heading across the cut.

I chose the follow camera for play. The fixed ones were built all the same, as a mode on a key, so the two can be compared by playing instead of by argument.

## Steer by the picture

One bug came from having more than one view. The sequel can zoom out from the street to see the whole neighborhood while play goes on underneath. The first time I tried it, the keys still followed the street camera, which was turning out of sight. Up on the keyboard was not up on the screen.

The rule since then is short: up is where the picture you are looking at points. A check now fails any game or menu code that reads a camera's angle for itself and skips that rule.

## Too calm

The numbers were good and the camera still had a problem, which I found by playing the walk. It had become so careful about turning that it often didn't. Leave the beach and head for town, and you kept looking along the street from the side, or straight at Millie's face. The underpass into town was easy to miss without opening the map.

The tests couldn't catch that, because they asked for it. One of them held that when Millie runs sideways, the view must not move at all.

So the walk's camera now looks at how long she has been going one way. A quick sidestep still leaves the view alone. After about a quarter of a second of steady walking sideways, or a little over half a second of walking back toward the camera, it swings round behind her. The held controls are what make this safe: she keeps walking in a straight line while the view catches up. There are tests for both halves now, the staying still and the turning.

The other half of the fix was to stop guessing. You can turn, tilt and zoom the camera yourself with a mouse, a finger, a gamepad or the keyboard, and it waits a few seconds after you let go before it helps again.

You can try that version on [the walk](/walk), which runs in the browser. Find a lamppost and go round it a few times. If you don't notice the camera, it's working.

Next time: Gràcia, for real.
