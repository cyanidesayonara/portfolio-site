---
title: "Mis bots podían ganar con el sonido apagado"
description: "Check 1, 2 es un juego sobre arreglar un concierto de oído. La primera versión se podía terminar en silencio, y la segunda pasó todas las comprobaciones mientras yo no distinguía un instrumento de otro."
date: 2026-12-24
tags: [web-audio, audio, testing, game-design, threejs]
project: check-1-2
---

[Check 1, 2](/es/projects/check-1-2) es un pequeño juego de navegador en el que eres el técnico de escenario. Una banda toca, algo se rompe a mitad de la canción, y tú encuentras la avería, la arreglas y sales del escenario antes de que nadie te vea. Luego el cantante se lleva el mérito.

Todo se apoya en una idea: la canción es audio real en pistas separadas, una por músico. Si desenchufas el cable del bajista, el bajo desaparece de la canción. Se supone que arreglas el concierto escuchándolo.

Hicieron falta dos intentos para que eso fuera verdad.

## Cuatro conciertos de cuatro, en silencio

Antes de que yo jugara, lo hicieron unos jugadores guionizados. Usan los controles de verdad, así que pueden hacer un concierto entero y contar qué ha pasado. Un grupo jugó con la canción apagada.

Terminaron cuatro conciertos de cuatro, y el ego del cantante, que es lo que estás ahí para proteger, seguía intacto al final.

No había nada roto. El juego simplemente ayudaba demasiado. Una mesa de mezclas en pantalla, luces rojas, carteles e indicaciones nombraban cada avería, así que no quedaba nada que escuchar. Era un juego sobre el sonido que se podía jugar con los ojos.

La versión siguiente escondió la mesa durante el concierto. Ahora una pista se queda muda, chisporrotea o suena apagada, la banda sigue haciendo playback y el cantante culpa a alguien inocente. Si te acercas a un ampli lo oyes más, y una prueba de líneas antes de la canción te deja escuchar a cada músico por separado.

Los jugadores guionizados volvieron a entrar, tres conciertos cada uno:

| Jugador | Conciertos terminados |
| --- | --- |
| Acierta a la primera 9 veces de cada 10 | 3 de 3 |
| Acierta 6 veces de cada 10 | 2 de 3 |
| Prueba al azar | 0 de 3 |

Ahora era la escucha lo que decidía quién ganaba. Había incluso una comprobación de si se podía oír que faltaba una pista, midiendo cuánto cambia la mezcla sin ella. Resultó que las teclas y el acordeón estaban enterrados, así que se rehízo la mezcla para sacarlos a la luz.

## Entonces jugué yo

Fue muy divertido, y también muy difícil, por un motivo que ninguna comprobación había mencionado. Oía que algo había desaparecido. No sabía qué era, porque todos los instrumentos sonaban como el mismo sintetizador barato.

Todas las partes eran sintetizadas, así que no andaba muy desencaminado. La comprobación había preguntado si una pista sonaba lo bastante fuerte como para echarla de menos. Nunca preguntó si alguien sabría decir cuál era.

## Preguntar a una máquina qué oye

Se arreglaron otra vez las mismas notas con grabaciones libres de instrumentos reales. Para que el problema no volviera sin que nadie lo notara, una comprobación nueva le pone cada pista por separado a YAMNet, un modelo entrenado para poner nombre a los sonidos, y anota su mejor respuesta:

| Pista | Sintetizada | Grabada |
| --- | --- | --- |
| Batería | Caja de ritmos | Percusión, batería |
| Bajo | Sintetizador | Bajo eléctrico |
| Guitarra | Sintetizador | Cuerda pulsada, guitarra |
| Acordeón | Tono de móvil | Acordeón |
| Armónica | Violín | Armónica |
| Keytar | Bocina de aire | Trompeta |

El acordeón había sido un tono de móvil. El keytar también es un sintetizador en la vida real, así que puede quedarse con su trompeta.

Otra comprobación comparó las grabaciones con la partitura y descubrió que las notas más graves del bajo estaban dos tercios de semitono altas. Ya está corregido.

Cuando volví a jugar sonaba mucho mejor, y la dificultad me pareció bien.

## Para qué sirven las comprobaciones

Los dos errores tenían la misma forma. Los jugadores guionizados respondieron exactamente a lo que se les preguntaba, y la pregunta estaba un poco desviada. "¿Se puede terminar el concierto?" no es lo mismo que "¿hace falta escuchar para terminarlo?", y "¿suena lo bastante fuerte?" no es lo mismo que "¿sabes qué es?".

Sigo queriendo que las máquinas vayan primero. Juegan más conciertos de los que yo jugaré nunca, y gracias a ellas sé que probar al azar ya no te lleva hasta el final. Pero la comprobación que pregunta a qué suena un instrumento solo existe porque una persona se sentó, escuchó y no supo decirlo.

El juego es joven y el nombre es provisional. Puedes [jugarlo en el navegador](https://cyanidesayonara.github.io/check-1-2/), y los auriculares ayudan: en el altavoz de un teléfono el bajo casi desaparece. También puede leer una canción tuya, separada en pistas con [stemma](/es/projects/stemma), aunque esa parte necesita más pruebas con canciones reales.
