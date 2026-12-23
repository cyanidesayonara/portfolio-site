---
title: Path of Leash Resistance
tagline: Una comedia de físicas sobre un paseo con perro. Tú eres el perro; tu humano va pegado al móvil.
summary: Una comedia cenital de físicas con correa ambientada en Barcelona y alrededores, hecha con Godot 4 y publicada en web, Windows y Microsoft Store.
kind: Game
stack: [Godot 4, GDScript, Física Verlet de cuerda, Audio sintetizado, GitHub Actions]
years: "2026"
cover: /img/projects/leash-street.jpg
coverAlt: Un perro tira de su humano distraído con el móvil sobre el pavimento ondulado de La Rambla junto a un carril bici con una correa roja
links:
  - label: Jugar en el navegador
    href: https://cyanidesayonara.github.io/path-of-leash-resistance/play/
  - label: Web del juego
    href: https://cyanidesayonara.github.io/path-of-leash-resistance/es/
  - label: itch.io
    href: https://cyanidesayonara.itch.io/path-of-leash-resistance
  - label: Microsoft Store
    href: https://apps.microsoft.com/detail/9p5d14v8rbqx
  - label: Código en GitHub
    href: https://github.com/cyanidesayonara/path-of-leash-resistance
  - label: Kit de prensa
    href: https://cyanidesayonara.github.io/path-of-leash-resistance/es/press/
  - label: Deja una propina en Ko-fi
    href: https://ko-fi.com/santtunykanen
featured: true
order: 1
color: saffron
---

Tu humano va pegado al móvil y camina en piloto automático. Tú estás al otro lado de la correa. Llévalo a casa con el teléfono de una pieza y cuela por el camino tantos asuntos perrunos como te salgan gratis.

## Cómo se juega

![Clip de juego de Path of Leash Resistance mostrando giros alrededor de un poste y tirones de correa](/img/projects/leash-hero.webp)

Tu humano pesa cuatro veces más que tú y gana cualquier tirón recto. Así que ganas como gana un perro: plántate en el momento justo, enreda la correa alrededor de una farola para dejarlo anclado y ladra para frenarlo en seco en el bordillo. Enróllalo alrededor de un poste y sigue tirando para que salga girando como una peonza.

La correa es una cuerda real. La que ves en pantalla es la misma que hace la física: se enrolla en los postes, se tensa al límite, resbala con un tirón seco y se enreda con las correas de otros paseantes.

![Un paseo por el Eixample](/img/projects/leash-eixample.jpg)

## Qué incluye

- **Cincuenta y cinco paseos principales en cinco capítulos**, además del tutorial First Walk, desde La Rambla y El Gòtic hasta Sitges, Girona, Montserrat y paradas nuevas como la Rambla del Poblenou, Les Tres Xemeneies, la Fira de Santa Llúcia y Santa Coloma. Cada paseo se puede jugar con cualquier clima, de día o de noche.
- **Diez paseos de persecución y cinco estatuas jefe**, desde la barredora de La Neteja al amanecer hasta El Mamut, El Drac, Els Lleons, La Lleona y El Gat.
- **Siete perros**, cada uno con su propia habilidad y objetivo técnico, además de objetos enterrados, regalos que puedes llevar a tu humano en cada paseo, adiestramiento, collares, pañuelos y abrigos.
- **Retos y combos**: da la vuelta a un poste, desliza por un bordillo, lanza a tu humano o acepta un reto con sintonía propia.
- **Reasignación de controles por acción** para teclado, botones de mando, sticks y gatillos, con detección automática de indicaciones de Xbox y PlayStation.
- **Inglés, catalán y español**, con sacudida de pantalla, destellos, tamaño de texto y controles ajustables.
- Sin anuncios, sin compras y sin cuenta. Funciona sin conexión.

El juego sigue creciendo, así que la lista completa de paseos, perros, persecuciones y jefes, junto con las novedades, está en [la web del juego](https://cyanidesayonara.github.io/path-of-leash-resistance/es/).

![Escapando de la persecución de la barredora](/img/projects/leash-sweeper.webp)

![Montserrat](/img/projects/leash-montserrat.jpg)

## Por dentro

- **Godot 4, solo GDScript**, sobre el renderizador GL Compatibility para que la exportación web funcione en todas partes.
- **Todo está dibujado por código.** No hay archivos de sprites: cada perro, farola y baldosa de trencadís es un vector dibujado en `_draw()`, agrupado en lotes para que la versión web vaya fluida.
- **Toda la música y los efectos están sintetizados en código** y prerrenderizados para las versiones publicadas.
- **Las entregas están automatizadas**: una etiqueta de versión compila y sube las versiones web y Windows a itch.io y empaqueta la entrega para Microsoft Store.
- **Construido con un equipo de agentes de programación con IA.** Cada paseo se redacta como un encargo, lo construye un agente en su propio worktree y rama, pasa las pruebas automáticas y CI, y cada cambio visible para el jugador se juega y acepta antes de fusionarse. Más detalles en [Cómo construyo](/es/how-i-build).

## Lo siguiente

- **Path of Leash Resistance 2**: la secuela en 3D en una Barcelona en miniatura. El hito del juguete de cuerda en 3D ya está superado y el corte vertical de la Vila de Gràcia está en pruebas activas, con más barrios (el Gòtic, la Barceloneta, la supermanzana del Eixample, la Sagrada Família, el Park Güell y Montjuïc) conectados por el metro, cooperativo local para dos jugadores, modo foto, luz diferenciada, mobiliario urbano, peatones vestidos, perros al trote, lluvia dinámica, siluetas del horizonte y música adaptativa. Visita la [web de PoLR 2](https://cyanidesayonara.github.io/path-of-leash-resistance-2/), mira el [código en GitHub](https://github.com/cyanidesayonara/path-of-leash-resistance-2) o sigue el diario [Building PoLR 2](/es/blog/building-polr-2-why-a-sequel).
- **Leash Fiesta (spin-off en Roblox)**: una versión multijugador de rondas festivas que lleva la misma física de correa en 3D a Luau para rondas de dos a ocho parejas de perro y humano en una plaza de trencadís, con Tag y Fetch Frenzy ya funcionando en Roblox Studio con animaciones y rotación de rondas. Visita la [web de Leash Fiesta](https://cyanidesayonara.github.io/polr-roblox/), mira el [código en GitHub](https://github.com/cyanidesayonara/polr-roblox) o lee [el artículo sobre el port a Luau](/es/blog/polr-roblox-porting-the-3d-rope-to-luau).
