---
title: "The player is the cat: rebuilding Eat Prey Nap around how cats see and hunt"
description: How rebuilding a Flutter cat-game prototype in Godot 4.7 meant designing in physical millimeters, testing dichromatic palettes in CI, ignoring resting paw pads and closing every hunt with a treat.
date: 2026-12-24
tags: [godot, gdscript, android, game-design, audio]
project: eat-prey-nap
cover: /img/projects/eat-prey-nap-cover.png
coverAlt: An ink-blue mouse creeping from a hiding mound toward crumbs on a straw-colored field in Eat Prey Nap
draft: true
---

In 2025 I built a small tablet game for cats in Flutter called Trivial Purrsuit. It worked well enough as a prototype, and that first version still lives under the `flutter-legacy` tag, but watching real cats react to it made a basic mistake obvious: most cat games on app stores are designed for the human buying them. They bounce neon bugs nonstop across a black background and treat a cat like a distracted arcade player.

When I rebuilt the project from scratch in Godot 4.7 as [Eat Prey Nap](/projects/eat-prey-nap), I wrote one rule at the top of `PROJECT.md`: **the player is the cat**. If a choice pleases humans but not cats, the cat wins.

## Designing for cat vision, and testing it in CI

What actually holds a cat's attention is closer to a real mouse hole than a neon arcade screen: one calm, plain surface where nothing else moves, a few fixed hiding places a cat can stake out, and long stretches of stillness broken by sudden bursts of motion.

Color works differently for cats too. Brightness contrast comes first, and blue against yellow carries the strongest color signal. A cat's neutral point sits around 505 nm, which means teal washes out to gray, and red-versus-green cues do almost nothing. No flashes, no fine floor texture, no teal accents, and bold silhouettes with big ears and a readable tail.

Instead of eyeballing those rules once and hoping later edits kept them, `tests/test_palette.gd` checks all three palettes (straw with ink blue, ink blue with pale yellow, and mid-gray with near-black) under both daylight luminance and rod luminance on every CI run:

- Prey contrast against the floor must stay at `6.0` or higher.
- The subtle looping border stays below `1.35`.
- Hiding mounds, lips and crumbs stay under half the prey's contrast so the background never competes with the target.
- Every color is rejected if its hue and saturation drift into the teal or red bands.

Physical size is treated just as strictly. The entire simulation runs in **millimeters of real screen**, not pixels (`src/screen.gd`). Default prey body length without the tail is 40 mm, with 28 mm and 55 mm options capped at 30% of the short side of the screen. Because Android only reports a density bucket rather than the panel's exact DPI, the start screen includes a 50 mm calibration ruler so you can correct it once per tablet. Input converts pixels to millimeters on the way in, and each view multiplies by `px_per_mm` inside `_draw()` on the way out, instead of scaling a Godot node, so the one-pixel antialias feather never turns into a blur.

![Start screen with palette selector, prey sizes and 50 mm calibration ruler](/img/projects/eat-prey-nap-start.png)

## Three prey, one shared brain, and no constant gliding

All three prey share paw reactions, boldness and catch difficulty in `src/sim/prey_brain.gd`, which has no Godot nodes at all so the full test suite runs headlessly. Each animal then brings its own state machine and rhythm:

- **Mouse** (`mouse_brain.gd`): `hidden > tell > peek > sniff > creep > freeze > dart > hide`. Ears or a tail show before every peek, pauses use irregular log-normal timing, and pawing at the mound it hides under makes it slip out of a different mound.
- **Bug** (`bug_brain.gd`): two feelers poke out from under leaves, followed by short straight runs, dead stops and sharp turns along the edges. A near miss makes it play dead, hop with a buzz, or bolt in zigzags.
- **Fish** (`fish_brain.gd`): a faint shadow and one ripple appear under lily pads; each tail flick pushes forward while water drag brakes it into curved turns, and it sinks and fades before it counts as hidden.
- **Mix mode** (`mix.gd`): keeps the floor quiet and swaps the animal under cover so a different prey may emerge on the next appearance.

![Ink-blue beetle emerging from under leaves on the straw palette](/img/projects/eat-prey-nap-bug.png)

Real hunting also has an emotional arc that constant failure breaks. In `src/sim/difficulty.gd`, only a paw that actually lands on the prey counts as a good try (near misses do not nudge the curve). Catch odds start around one in three good tries and lean back toward that ratio over a nine-try window, speeding the prey up slightly if a cat is catching everything and slowing it down if it is missing. After five good tries without a catch, the next good try is guaranteed to succeed so the cat does not walk away frustrated. Meanwhile, if a cat ignores the screen for a while, the prey's boldness climbs and it ventures farther out; any paw resets it to shy.

Audio follows the same split between cat and human. `src/audio/sfx.gd` synthesizes every sound at startup with zero audio files (seeded with `0xCA7`): quiet dry rustles, 4 to 7 kHz mouse squeaks, dry bug clicks and water drops for the cat, plus a low C-major chime (`523 / 659 / 784 Hz`) meant to reach the human across the room when it is time for a treat.

## Paws are not fingers

Standard touch UI assumptions fall apart the second a cat steps onto the glass. Cats rest one paw on the tablet while swatting with the other, slap down several toe pads at once, and swipe straight off the edges of the screen.

`src/input/paws.gd` handles touches in millimeters directly inside the input event, with `Input.use_accumulated_input` and mouse/touch emulation turned off so nothing queues to the next frame or fires twice:

- Multiple pads landing within 0.15 s and 40 mm count as a single swat.
- Any contact that stays within 4 mm for 0.5 s becomes a **resting pad**: it stops triggering reactions and never blocks another paw from swiping.
- Movement above 160 mm/s registers as a swipe; slower slides count as stalking, which makes a mouse freeze rather than bolt.

Keeping the cat inside the game takes its own layer. Back does nothing during play because edge swipes happen constantly. On Android, `src/guard.gd` calls `startLockTask()` on the Android UI thread to pin the screen without asking for any extra permissions, and unpins automatically when play ends. In a browser, `site/guard.js` enters fullscreen and guards the tab. To leave play, the human holds two opposite 20 mm corners for two seconds.

## Prey, eat, nap

One reason laser pointers frustrate cats is that the chase never finishes with a catch. `src/sim/session.gd` models the whole sitting (`prey > last > eat > nap > dark`) as a pure headless state machine:

1. **Prey:** a 3-, 5- or 10-minute hunt (or open-ended / watch-only mode).
2. **Last:** when the timer is up, the final prey slows down and guarantees a catch on the next good try.
3. **Eat:** once the prey is safely back under cover (so it never pops out of existence in the open), the chime plays and the screen holds for 45 seconds to remind the human to hand over a real treat.
4. **Nap and dark:** the screen fades smoothly to dark over 20 seconds with no sudden flash or cut, then allows the tablet to sleep.

![Ink-blue fish gliding between lily pads](/img/projects/eat-prey-nap-fish.png)

## Where it stands

The mouse passed its first real cat test on a tablet: some cats stalked and pawed enough to justify building the full game. Since then, the bug, the fish, mix mode, the full hunt-treat-nap session, and a headless hardening pass (covering broken settings files, mid-hunt tablet sleep, window sizes from 200 px to 3000 px, and a ten-hour soak test with no memory growth) have all landed.

Next is watching what real cats make of the bug and the fish on a tablet, measuring real refresh rate and screen pinning alongside sleep on hardware, picking a permanent Android package ID, and shipping on itch.io and Google Play. Until then, you can [try the web build in a browser](https://cyanidesayonara.github.io/eat-prey-nap/play/) or browse the [source on GitHub](https://github.com/cyanidesayonara/eat-prey-nap).
