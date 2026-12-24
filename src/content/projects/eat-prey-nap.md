---
title: Eat Prey Nap
tagline: A free tablet game for cats, formerly Trivial Purrsuit. The player is the cat.
summary: A Godot 4.7 tablet game built around how cats actually see and hunt, with mouse, bug and fish prey, mix mode and full hunt-treat-nap sessions.
kind: Game
stack: [Godot 4.7, GDScript, Android, Web, Multi-touch, Procedural art]
years: "2025 to now"
cover: /img/projects/eat-prey-nap-cover.png
coverAlt: An ink-blue mouse creeping from a hiding mound toward crumbs on a straw-colored field in Eat Prey Nap
coverDark: false
links:
  - label: Website and browser game
    href: https://cyanidesayonara.github.io/eat-prey-nap/
  - label: Play in the browser
    href: https://cyanidesayonara.github.io/eat-prey-nap/play/
  - label: Source on GitHub
    href: https://github.com/cyanidesayonara/eat-prey-nap
  - label: Flutter prototype (flutter-legacy)
    href: https://github.com/cyanidesayonara/eat-prey-nap/tree/flutter-legacy
  - label: Leave a tip on Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 8
color: leaf
---

A free tablet game for cats, formerly **Trivial Purrsuit**. It started in 2025 as a Flutter prototype (kept under the `flutter-legacy` tag) and has been rebuilt from scratch in **Godot 4.7** around a simple rule: **the player is the cat**. If a choice pleases humans but not cats, the cat wins.

You can [play it in the browser](https://cyanidesayonara.github.io/eat-prey-nap/play/) or run it on PC and Android. It now ships a mouse, a bug, a fish, a mix of the three and a full **hunt -> treat -> nap** session. It is not on any store yet, and has no ads, accounts, purchases or internet permission.

## Built for how cats actually see and hunt

Instead of bouncing bright arcade sprites across a dark screen, the game borrows what works in real cat prey behavior: one calm, plain surface, fixed hiding places a cat can stake out, and long stillness followed by sudden bursts of motion.

- **Three prey types and a mix mode:** the mouse hides under mounds, shows its ears, peeks, sniffs, freezes and bolts; the bug darts from under leaves in short straight runs, stops dead and plays dead on a near miss; the fish glides between lily pads, sinks and fades.
- **Dichromatic palettes and real-world sizing:** cats see brightness contrast first and blue against yellow best. The game includes three high-contrast palettes (straw with ink blue, ink blue with pale yellow, and mid-gray with near black) and three calibrated prey sizes, paired with an on-screen 50 mm ruler on the start screen so physical size stays accurate across tablets.
- **Adaptive catch rate and boldness:** catch odds lean toward roughly one catch in three good tries (with a guaranteed catch after five misses so a cat does not walk away frustrated), while ignored prey gradually grows bolder and ventures farther out.
- **Full hunt, treat and nap sessions:** set the hunt length on the start screen (or run open-ended / watch-only mode), finish on a catch with a treat prompt for the human, and settle into a dimmed rest screen.
- **Multi-touch and cat-proof exit:** every finger or paw acts independently, resting paw pads are ignored, Android pins the screen automatically (optional), browsers run fullscreen, and leaving requires holding two opposite corners for two seconds.

<div class="gallery">

![Ink-blue beetle emerging from under leaves on the straw palette](/img/projects/eat-prey-nap-bug.png)
![Ink-blue fish gliding between lily pads](/img/projects/eat-prey-nap-fish.png)
![Ink-blue field palette with pale-yellow mouse](/img/projects/eat-prey-nap-night.png)
![Start screen with palette selector, prey sizes and 50 mm calibration ruler](/img/projects/eat-prey-nap-start.png)

</div>
