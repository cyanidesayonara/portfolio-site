---
title: Path of Leash Resistance 2
tagline: Una Barcelona en 3D, un perro y un humano que no levanta la vista del móvil. La correa es una cuerda de verdad.
summary: Un juego en 3D con físicas de correa hecho en Godot 4.7, con dieciséis barrios de Barcelona y alrededores, nueve perros, jefes y cooperativo local. Los tres primeros barrios son una demo gratuita en el navegador.
kind: Game
stack: [Godot 4.7, GDScript, Física Verlet de cuerda 3D, Forward+, Cooperativo local]
years: "2026"
cover: /img/projects/polr2-cover.jpg
coverAlt: Un perrito negro con una correa amarilla mira un enorme gato de bronce en un paseo con palmeras, mientras el humano al otro extremo mira el móvil, en Path of Leash Resistance 2
coverDark: false
links:
  - label: Jugar a la demo en el navegador
    href: https://cyanidesayonara.github.io/path-of-leash-resistance-2-demo/
  - label: Código en GitHub
    href: https://github.com/cyanidesayonara/path-of-leash-resistance-2
  - label: Diario de desarrollo de PoLR 2
    href: https://santtu.fyi/es/blog/building-polr-2-why-a-sequel/
  - label: Deja una propina en Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 4
color: saffron
---

La secuela en 3D de [Path of Leash Resistance](/es/projects/path-of-leash-resistance). Eres el perro. Tu humano pasea por Barcelona mirando el móvil, y tú llevas el paseo desde el otro extremo de la correa.

El juego aún se está haciendo. Hay una [demo gratuita](https://cyanidesayonara.github.io/path-of-leash-resistance-2-demo/) en el navegador, con Gràcia, el Gòtic y la Barceloneta, diez paseos y dos jefes. Hace falta un ordenador con teclado o mando, y descarga unos 50 MB.

## Cómo se juega

La correa se simula como una cuerda en 3D. Cuelga, se tensa de golpe, se engancha en bolardos y mesas de terraza y se enreda con otras correas. Si corres alrededor de una farola, se enrolla. Si tiras, tu humano también da la vuelta a la farola, y puedes elegir el momento de lanzarlo.

Tu humano se para a escribir, se desvía hacia un café y atiende llamadas, y siempre lo avisa antes con un gesto breve. Te riñe si cavas junto a una terraza. Si te has portado bien, guarda el móvil un rato. Mantenlo lejos del tráfico y de los bolardos, porque tres golpes fuertes rompen el móvil y acaban el paseo. En algunos sitios también hay carteristas que van a por él.

<div class="gallery">

![Una correa enrollada en una farola hace girar al humano al otro extremo](/img/projects/polr2-whirl.jpg)
![Gente en la Rambla del Raval, con una pareja que pasa junto al perro y su humano](/img/projects/polr2-crowd.jpg)
![Dos gigantes coronados junto al humano en la fiesta mayor de Gràcia](/img/projects/polr2-festa.jpg)
![Un patinador salta la correa delante del museo blanco del Raval](/img/projects/polr2-skater.jpg)
![La Sagrada Família con grúas sobre sus torres](/img/projects/polr2-sagrada.jpg)
![El humano busca cobertura de noche junto a la fuente de la Plaça Reial](/img/projects/polr2-gotic-night.jpg)
![La escalinata de mosaico y las palmeras del Park Güell](/img/projects/polr2-park-guell.jpg)
![Las tres chimeneas de la antigua central térmica junto a la playa de Sant Adrià](/img/projects/polr2-sant-adria.jpg)

</div>

## Qué tiene hasta ahora

- Dieciséis barrios en un mapa de metro, de Gràcia a Badalona, Sitges y Tarragona, con 53 paseos en total.
- Cuatro jefes: una gaviota gigante, un gigante de fiesta mayor, el gato de bronce del Raval y la salamandra de mosaico del Park Güell. Además, una barredora te persigue por el Gòtic al amanecer.
- Nueve perros. Empiezas con Millie y conoces a los demás por el camino, y cada uno tiene una diferencia física.
- Un humano que puedes montar a tu gusto, del pelo a los zapatos.
- Cooperativo local con dos perros y dos humanos, en un solo teclado o con mandos.
- Inglés, catalán y español.

La simulación va a 120 pasos por segundo y no depende de los gráficos, así que una máquina puede grabar un paseo, repetirlo y comprobarlo. He escrito sobre [por qué hay una secuela](/es/blog/building-polr-2-why-a-sequel), [cómo dar altura a la cuerda](/es/blog/building-polr-2-giving-the-rope-height) y [la cámara](/es/blog/building-polr-2-a-camera-that-can-read-a-rope).
