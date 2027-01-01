---
title: Path of Leash Resistance 2
tagline: "A 3D Barcelona, a dog and a human who won't look up from the phone. The leash is a real rope."
summary: A 3D leash-physics game in Godot 4.7 with sixteen barris in and around Barcelona, nine dogs, bosses and couch co-op. The first three barris are a free browser demo.
kind: Game
stack: [Godot 4.7, GDScript, 3D Verlet rope physics, Forward+, Couch co-op]
years: "2026"
cover: /img/projects/polr2-cover.jpg
coverAlt: A small black dog on a yellow leash looks up at a huge bronze cat on a palm-lined street, while the human at the other end looks at a phone, in Path of Leash Resistance 2
coverDark: false
links:
  - label: Play the demo in the browser
    href: https://cyanidesayonara.github.io/path-of-leash-resistance-2-demo/
  - label: Source on GitHub
    href: https://github.com/cyanidesayonara/path-of-leash-resistance-2
  - label: Building PoLR 2 devlog
    href: https://santtu.fyi/blog/building-polr-2-why-a-sequel/
  - label: Leave a tip on Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 4
color: saffron
---

The 3D sequel to [Path of Leash Resistance](/projects/path-of-leash-resistance). You are the dog. Your human walks through Barcelona looking at a phone, and you steer the walk from the other end of the leash.

The game is still being made. A [free demo](https://cyanidesayonara.github.io/path-of-leash-resistance-2-demo/) runs in the browser, with Gràcia, the Gòtic and Barceloneta, ten walks and two bosses. It needs a computer with a keyboard or a gamepad and downloads about 50 MB.

## How it plays

The leash is simulated as a rope in 3D. It sags, snaps tight, catches on bollards and café tables and gets tangled in other leashes. Run round a lamppost and it winds on. Pull, and your human goes round the lamppost too, and you can choose the moment to launch them.

Your human stops to text, drifts toward coffee and takes calls, and always gives a short sign first. They scold you for digging next to a café. If you have been good, they put the phone away for a while. Keep them out of the traffic and off the bollards, because three hard knocks break the phone and end the walk. In some places there are pickpockets who want the phone as well.

<div class="gallery">

![A leash wound round a lamppost swings the human about at the other end](/img/projects/polr2-whirl.jpg)
![A crowd on the Rambla del Raval, with a couple walking past the dog and its human](/img/projects/polr2-crowd.jpg)
![Two festival giants in crowns tower over the human at Gràcia's street party](/img/projects/polr2-festa.jpg)
![A skater jumps the leash in front of the white museum in the Raval](/img/projects/polr2-skater.jpg)
![The Sagrada Família with cranes over its towers](/img/projects/polr2-sagrada.jpg)
![The human looks for a phone signal at night by the fountain of Plaça Reial](/img/projects/polr2-gotic-night.jpg)
![The mosaic stairs and palms of Park Güell](/img/projects/polr2-park-guell.jpg)
![The three chimneys of the old power station by the beach in Sant Adrià](/img/projects/polr2-sant-adria.jpg)

</div>

## What is in it so far

- Sixteen barris on a metro map, from Gràcia out to Badalona, Sitges and Tarragona, with 53 walks between them.
- Four bosses: a giant gull, a festival giant, the bronze cat of the Raval and the mosaic salamander of Park Güell. A street sweeper also chases you through the Gòtic at dawn.
- Nine dogs. You start as Millie and meet the others on the way, and each of them has one physical difference.
- A human you can put together yourself, from the hair to the shoes.
- Couch co-op with two dogs and two humans, on one keyboard or with gamepads.
- English, Catalan and Spanish.

The simulation runs 120 steps a second and doesn't depend on the graphics, so a walk can be recorded, replayed and checked by a machine. I have written about [why there is a sequel](/blog/building-polr-2-why-a-sequel), [giving the rope height](/blog/building-polr-2-giving-the-rope-height) and [the camera](/blog/building-polr-2-a-camera-that-can-read-a-rope).
