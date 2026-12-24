---
title: Leash Fiesta
tagline: A 3D leashed party game on Roblox with real rope physics. Short rounds for 2 to 8 dog-and-human pairs.
summary: A Path of Leash Resistance spin-off built in Luau for Roblox, bringing 3D rope physics to seven three-to-five-minute party minigames in a Barcelona square.
kind: Game
stack: [Roblox, Luau, 3D Verlet rope physics, Multiplayer, Rojo]
years: "2026"
cover: /img/projects/leash-fiesta-whirl.jpg
coverAlt: A blocky dog winding a red leash around a green lamppost and flinging its phone-distracted human into the air in a Barcelona square in Leash Fiesta
coverDark: false
links:
  - label: Website
    href: https://cyanidesayonara.github.io/polr-roblox/
  - label: Source on GitHub
    href: https://github.com/cyanidesayonara/polr-roblox
  - label: Porting the 3D rope to Luau
    href: https://santtu.fyi/blog/polr-roblox-porting-the-3d-rope-to-luau/
  - label: Leave a tip on Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 5
color: turquoise
---

A multiplayer party spin-off of [Path of Leash Resistance](/projects/path-of-leash-resistance), built from the 3D rope specification of [Path of Leash Resistance 2](/projects/path-of-leash-resistance-2) for Roblox.

Two to eight dog-and-human pairs share one sunlit Barcelona plaça across short three-to-five-minute rounds, played with a thumbstick and two buttons: **Plant** and **Bark**.

## Seven party rounds

All seven minigames run in the same square with bots filling empty slots, nine playable dog breeds, saved goals and phone-friendly controls:

- **Fetch frenzy:** dig up buried bones and lost balls, haul big sticks past lampposts and drag them back to your human's feet.
- **Tag:** tag another dog directly or wind your leash all the way around their human for a wrap bonus; barking when you are it freezes nearby humans briefly.
- **Embolic (Tangle):** cross leashes with rival pairs and fling humans into the fountain's splash zone.
- **Futbol a la plaça:** two teams, one oversized ball, two goals.
- **La volta:** a lap race around the square while other dogs snag you on lampposts.
- **Pica paret (Red light, green light):** walk your human toward the wall and bark them still before la iaia turns around.
- **Tió de Nadal:** bark beside the Christmas log so it sings, then haul the dropped presents back to your human.

<div class="gallery">

![Pairs crossing leashes around the square in Leash Fiesta](/img/projects/leash-fiesta-cross.jpg)
![Playable block-built dog breeds in Leash Fiesta](/img/projects/leash-fiesta-dogs.jpg)

</div>

## Under the hood

The entire rope and game simulation lives in pure, strict Luau (`src/sim/`) with zero Roblox globals, tested headlessly against a mock Roblox runtime before anything runs in Studio. Read the engineering write-up in [Porting the 3D rope to Luau](/blog/polr-roblox-porting-the-3d-rope-to-luau).
