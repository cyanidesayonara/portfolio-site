---
title: Leash Fiesta
tagline: Un juego multijugador de fiesta en 3D para Roblox con físicas reales de cuerda. Rondas cortas para entre 2 y 8 parejas de perro y humano.
summary: Un spin-off de Path of Leash Resistance hecho en Luau para Roblox, que lleva las físicas de cuerda 3D a siete minijuegos de tres a cinco minutos en una plaza de Barcelona.
kind: Game
stack: [Roblox, Luau, Física Verlet de cuerda 3D, Multijugador, Rojo]
years: "2026"
cover: /img/projects/leash-fiesta-whirl.jpg
coverAlt: Un perro de bloques enrollando una correa roja alrededor de una farola verde y lanzando por los aires a su humano distraído con el móvil en una plaza de Barcelona en Leash Fiesta
coverDark: false
links:
  - label: Web del juego
    href: https://cyanidesayonara.github.io/polr-roblox/
  - label: Código en GitHub
    href: https://github.com/cyanidesayonara/polr-roblox
  - label: Llevar la cuerda 3D a Luau
    href: https://santtu.fyi/es/blog/polr-roblox-porting-the-3d-rope-to-luau/
  - label: Deja una propina en Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 5
color: turquoise
---

Un spin-off multijugador de fiesta de [Path of Leash Resistance](/es/projects/path-of-leash-resistance), construido sobre la especificación de cuerda 3D de [Path of Leash Resistance 2](/es/projects/path-of-leash-resistance-2) para Roblox.

Entre dos y ocho parejas de perro y humano comparten una plaza soleada de Barcelona en rondas cortas de tres a cinco minutos, controladas con una palanca y dos botones: **Plantarse** y **Ladrar**.

## Siete rondas de fiesta

Los siete minijuegos se juegan en la misma plaza con bots que cubren las plazas vacías, nueve razas de perro jugables, objetivos guardados y controles adaptados a móvil:

- **Fetch frenzy:** desentierra huesos y pelotas perdidas, arrastra palos grandes esquivando farolas y llévalos a los pies de tu humano.
- **Pilla-pilla (Tag):** toca a otro perro o rodea por completo a su humano con tu correa para sumar puntos extra; ladrar cuando te toca detiene brevemente a los humanos cercanos.
- **Embolic (Enredo):** cruza correas con otras parejas y lanza humanos a la zona de salpicaduras de la fuente.
- **Futbol a la plaça:** dos equipos, un balón gigante y dos porterías.
- **La volta:** una carrera alrededor de la plaza mientras otros perros te enganchan en las farolas.
- **Pica paret (Luz roja, luz verde):** lleva a tu humano hasta el muro y ládralo para frenarlo antes de que la abuela se dé la vuelta.
- **Tió de Nadal:** ladra junto al tronco navideño para que cante y lleva a tu humano los regalos que suelta.

<div class="gallery">

![Parejas cruzando correas por la plaza en Leash Fiesta](/img/projects/leash-fiesta-cross.jpg)
![Razas de perro jugables en Leash Fiesta](/img/projects/leash-fiesta-dogs.jpg)

</div>

## Bajo el capó

Toda la simulación de cuerda y de partida está escrita en Luau estricto puro (`src/sim/`) sin globales de Roblox, probada sin interfaz contra un entorno simulado de Roblox antes de ejecutarla en Studio. Más detalles en [Llevar la cuerda 3D a Luau](/es/blog/polr-roblox-porting-the-3d-rope-to-luau).
