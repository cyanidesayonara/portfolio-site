---
title: "Cuatro juegos de navegador en una semana"
description: "En la última semana de diciembre, unos agentes de programación y yo dejamos cuatro juegos pequeños de navegador en un estado jugable. Aquí cuento cómo están hechos, qué encontraron los bots al jugar y qué me toca hacer a mí."
date: 2027-01-01
tags: [games, prototyping, testing, agents, threejs]
cover: /img/projects/hill-to-die-on-cover.jpg
coverAlt: Dos multitudes de color turquesa y morado se empujan a través de una frontera en una montaña rocosa, en Hill to Die On
---

Tengo cuatro juegos nuevos en esta web. En [Check 1, 2](/es/projects/check-1-2) eres un técnico de escenario que arregla un concierto de oído. En [Glorious Intersection](/es/projects/glorious-intersection) diriges el tráfico con una abeja en la nariz. [Hill to Die On](/es/projects/hill-to-die-on) trata de dos países que se empujan a través de una frontera en una montaña, y [Eschaton](/es/projects/eschaton) es el juego de tenis de *La broma infinita*.

Sus primeros commits son del 23, el 23, el 24 y el 29 de diciembre. En Nochevieja ya se podía jugar a todos en el navegador.

La mayor parte del código la escribieron agentes de programación, como en mis otros proyectos. Yo digo lo que quiero, juego a lo que me devuelven y digo qué está mal. Este artículo sale de las notas y los commits de esa semana.

## Cómo están hechos

Los cuatro usan TypeScript, Three.js y Vite. Funcionan en una pestaña del navegador, así que para probar una versión nueva abro un enlace.

También guardan las reglas del juego en código que no sabe nada de los gráficos. Una partida puede jugarse sin dibujar nada, y por eso un script puede jugar muchas en poco tiempo. Los bots de Glorious Intersection pasan por todos los turnos en unos dos segundos. Hill to Die On tiene un comando que juega 40 partidas entre dos estrategias y dice quién ha ganado. En Eschaton, una prueba juega 25 partidas enteras, comprueba que cada una tiene un ganador y luego repite una desde su semilla para ver que nada ha cambiado.

## Los primeros días

El primer commit de Glorious Intersection tiene un turno, un minuto de silencio y la abeja. Al final del día tenía diez turnos, una familia, las noticias y un escritorio.

Hill to Die On empezó como un documento. Después de ver la primera versión, mis notas dicen: «Contento de momento, pero sigue construyendo. El prototipo todavía está bastante verde». También quería armas y distintos tipos de soldados, porque hasta entonces la gente solo podía empujarse. Las dos cosas estaban en el juego ese mismo día, junto con ponis, cuatro generales controlados por el ordenador y un segundo mapa.

## Lo que encontraron los bots

Sobre todo encontraron maneras aburridas de ganar.

En Hill to Die On tus escuadras pueden atrincherarse y esperar a que el otro bando se canse. Un bot que hacía eso ganó al mismo bot sin la espera por 29 a 0. Ahora los sacos de grava que se lanzan hacen el doble de daño a las escuadras atrincheradas, y la misma comparación acaba 27 a 28.

Otro bot no empujaba nunca a nadie. Mandaba a todos a caminar hasta un punto detrás del otro bando, y la frontera se movía con los pocos que pasaban. Así ganó al mejor general por 19 a 12. Ahora, cerca del otro bando, los postes de la frontera solo se mueven para quien empuja o aguanta en su sitio. El mismo truco pierde 2 a 18.

También mostraron que un país ganaba más a menudo que el otro. Cuando dos combatientes estaban en el mismo sitio, uno de ellos se apartaba siempre hacia la izquierda de la escuadra. Para un país eso era cuesta arriba, y para el otro cuesta abajo. Después del arreglo, la mejor estrategia jugó contra sí misma 1600 veces, y los dos bandos ganaron 755 y 768.

## Lo que se les escapó

La orquesta de Glorious Intersection estuvo muda los dos primeros días. La música estaba escrita y el código también, pero por los altavoces no salía nada, y todas las pruebas pasaban. Ahora hay una comprobación para eso. Algo parecido pasó con el sonido de Check 1, 2, y lo conté [en un artículo anterior](/es/blog/check-1-2-a-game-you-play-by-ear).

Un bot tampoco puede decir si un juego es bueno. Las notas de Hill to Die On tienen una lista de cosas que nadie ha comprobado. Los chistes están en ella, con la observación de que nadie se ha reído todavía.

## Lo que me queda a mí

La lista de tareas de Glorious Intersection empieza con una sección que se llama «Needs Santtu» (necesita a Santtu). En Nochevieja había 19 cosas en ella. Tengo que averiguar si mantener un saludo militar da tensión o solo cansa, qué turno es demasiado fácil y si la orquesta está demasiado alta. Los otros juegos también tienen listas así.

Puedo tener cuatro juegos en construcción a la vez, pero solo puedo jugar a uno cada vez. En [Path of Leash Resistance](/es/projects/path-of-leash-resistance) tengo una regla para esto: cuando hay ocho cambios esperando a que los juegue, no entra nada más que un jugador pueda notar. No tenía una regla así para empezar juegos nuevos, y ahora me esperan cuatro.

Así que el siguiente paso es jugar. Si quieres ayudar, los cuatro son gratis y funcionan en el navegador. Me gustaría saber sobre todo si algo de Hill to Die On te ha hecho reír.
