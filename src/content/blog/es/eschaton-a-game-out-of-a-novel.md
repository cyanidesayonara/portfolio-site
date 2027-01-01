---
title: "Hacer un Eschaton jugable"
description: "Eschaton es el juego de guerra nuclear al que juegan los alumnos de tenis en La broma infinita. Estas son las reglas que conservé del libro, las que tuve que inventar y cómo funciona la puntuación."
date: 2027-01-01
tags: [games, game-design, threejs, typescript]
project: eschaton
cover: /img/projects/eschaton-cover.jpg
coverAlt: Alumnos de una academia de tenis, en estilo de dibujos animados, en una pista azul nevada con camisetas, calcetines y zapatillas como blancos, una pelota en el aire y cuatro espectadores en el pabellón, en Eschaton
---

En *La broma infinita*, de David Foster Wallace, hay una escena larga en la que los chicos de una academia de tenis juegan a un juego llamado Eschaton. Las pistas de tenis son un mapa del mundo, y la ropa que hay encima son los blancos. Las pelotas viejas y gastadas son ojivas de cinco megatones, que los chicos lanzan en globo a las camisetas y las zapatillas de los demás mientras un chico con un ordenador en un carrito lleva la cuenta de los daños. Ese 8 de noviembre nieva, empiezan a discutir si la nieve cuenta, uno le da a otro en la cabeza a propósito y el juego acaba en una pelea.

Con aquella tarde hice [un pequeño juego de estrategia](/es/projects/eschaton). Funciona en el navegador, y es un homenaje no oficial y sin ánimo de lucro.

## Lo que da el libro

Los globos, la ropa y las zapatillas que hacen de submarinos salen del libro, igual que varios de los chicos.

La puntuación también. Gana quien tiene la mejor proporción entre el daño hecho y el recibido, así que no sirve de nada arrasar a todos si ellos te arrasan a ti.

La primera versión de mi juego no lo hacía así. Usaba puntos normales: unos cuantos por el daño que hacías, menos una cantidad menor por el que recibías. Dos jugadores que se atacaban todo el rato subían los dos, y nunca había motivo para parar.

La proporción lo arregló, pero necesitaba un pequeño ajuste. Si das a alguien antes de que nadie te haya dado a ti, acabas dividiendo entre cero. El juego suma primero 220 a los dos números:

```ts
const score = 100 * (dealt + 220) / (suffered + 220);
```

Todos empiezan en 100. Si el primer impacto de la partida hace 100 de daño, quien lo lanzó sube a 145 y quien lo recibió baja a 69. Es un buen comienzo, pero se puede remontar. Además, las ojivas empiezan a media potencia y ganan fuerza con las rondas, así que nadie queda fuera de la partida después de la primera salva.

## Lo que tuve que inventar

Las ocho rondas son mías, y también el límite de pelotas que cada bando puede lanzar en una ronda.

Las discusiones necesitaban reglas propias. En la escena simplemente ocurren, pero en un juego tienes que poder hacerlas. Hay ocho tipos de reclamación. Una es la discusión sobre la nieve. Otras son sobre una pelota que cae justo antes de una zapatilla, un blanco que ha movido el viento y un jugador que pisa la línea de fondo al lanzar.

Solo puedes presentar una reclamación si algo de la última ronda te da motivo. Se pisa la línea al lanzar al 92 por ciento de la fuerza o más, así que luego te pueden quitar un globo a plena potencia. Si el fallo va en contra de un impacto, el daño se deshace y la puntuación se vuelve a calcular.

Tienes dos reclamaciones por partida. Cada una sube también el medidor de Tilt, que muestra lo cerca que están todos de perder los nervios. El daño también lo sube.

## La pelea

Cuando el Tilt llega al 100 por cien, las reglas se acaban y todos lanzan las pelotas que quedan contra todos los demás durante veinte segundos. Así termina la escena, de modo que el juego también tiene que poder acabar así.

Si la pelea decidiera la partida, las rondas anteriores no importarían. Por eso los impactos de la pelea se suman a la puntuación que ya tienes. En el libro, a esas alturas nadie lleva la cuenta.

## Separar una cosa de la otra

Alguien que juegue sin haber leído el libro podría pensar que el medidor de Tilt y los límites de lanzamiento salen de ahí. En el juego hay un tablón de anuncios que dice qué viene del libro y qué es inventado. Todos los diálogos están en la segunda lista, porque se escribieron para el juego.

Tengo una tercera lista en el repositorio, para los detalles que solo se comprobaron con resúmenes y guías de personajes y no con la novela. Por ejemplo, no tengo claro qué se supone que representan los calcetines. Además, tengo cuatro pistas, y una página de fans dice que eran seis. Si lo sabes, dímelo, por favor.

Puedes [jugar aquí](https://cyanidesayonara.github.io/eschaton-interdependence-day/).
