---
title: "Construyendo PoLR 2, parte 1: por qué una secuela y qué enseñó el primer juego"
description: "Path of Leash Resistance 2 lleva el juego de la correa a una Barcelona en miniatura en 3D. Por qué empezar de nuevo en lugar de ampliar el primer juego, qué enseñó y el plan."
date: 2026-12-07
tags: [godot, polr-2, devlog, testing]
project: path-of-leash-resistance-2
---

Path of Leash Resistance es un juego sobre pasear a un perro con opiniones propias. Tú eres el perro, tu humano camina en piloto automático pegado al móvil y la correa es una cuerda real: la enrollas en farolas, anclas a tu humano a un banco y, si coges el ángulo bueno, lo lanzas volando por una plaza. El primer juego es 2D cenital y está publicado en web, itch.io y la Microsoft Store.

Esta serie sigue la secuela. Path of Leash Resistance 2 es el mismo juego una generación después: en 3D, en una Barcelona en miniatura llena de vida que puedes recorrer a pie. El plan es escribir una entrada por hito o descubrimiento notable, con lo que probamos y lo que aprendimos.

## Por qué no ampliar simplemente el primer juego

La cuerda del primer juego es una cadena Verlet plana sobre un plano. Todo lo que haría que la secuela se sienta nueva necesita altura: una correa que cuelga sobre un banco, se engancha en un bordillo, se traba en una silla de terraza o pasa por encima de un bolardo. Si sumas personajes articulados, una cámara de seguimiento, cuerpos rígidos reales que derribar y cooperativo local para varias parejas de perro y humano, sobrevive muy poco de la estructura 2D.

También ya hubo una prueba 3D. El [paseo en 3D de esta web](/es/walk) es una adaptación en Three.js del juego 2D, y demostró que la cuerda funciona en metros (`68 px = 1 m`, una correa de 5 m, 120 pasos por segundo). También mostró dónde se agota una adaptación: la cuerda seguía sin altura y un mapa más grande sobre todo añadía pavimento vacío.

Así que PoLR 2 es un proyecto nuevo de Godot, construido desde el primer commit alrededor de lo que enseñó el primer juego.

## Qué enseñó el primer juego

El primer juego llegó a unas 219.000 líneas y 2.400 commits. La mayoría de las lecciones fueron de estructura:

- **Los archivos orquestadores gigantes aparecen por defecto.** El script principal llegó a 13.700 líneas y cada cambio empezaba por orientarse dentro de él. La secuela hace fallar una comprobación cuando un archivo pasa de unas 800 líneas.
- **La cuerda es la restricción.** Tres generaciones de contabilidad de enrollado separada acabaron desviándose de la cuerda dibujada. La secuela tiene una sola cuerda, y los puntos que ves son los puntos que tiran.
- **Simulación separada del dibujo.** Las reglas de la secuela corren en una simulación determinista a 120 pasos por segundo, sin ninguna referencia a nada en pantalla. Eso convierte cada sesión de juego en una repetición, y cada repetición en una prueba.
- **Se asumía una sola pareja en todas partes.** El primer juego daba por hecha una única pareja de perro y humano en unos 1.900 sitios. La secuela pasa el perro, el humano y la cuerda desde el primer día.
- **Los presupuestos revisados a mano se escapan.** Algunas vistas superaron las 770 llamadas de dibujado antes de que nadie mirara. En la secuela, los presupuestos son pruebas sobre puntos de cámara fijos, medidos en las dos GPU de mi portátil, con la integrada haciendo de consola portátil modesta.
- **CI es un recurso compartido.** Un día intenso de compilaciones llegó a dejar el repositorio del primer juego desactivado unas horas. La secuela prueba primero en local y mantiene CI ligero.

## El plan

El mundo se construye por barrios: vecindarios compactos de paseo libre de unas cuantas manzanas cada uno, enlazados por metro y tren, con misiones diseñadas como paseos por su interior. Gràcia va primero. Sitios reales, negocios parodia.

Cada hito termina en una decisión, no en una fecha:

1. **Cimientos.** La simulación determinista, repeticiones, mapas cargados desde datos, cápsulas provisionales para el perro y el humano y las herramientas de prueba. Hecho.
2. **El juguete.** Una sola pregunta: es divertida la cuerda en 3D, con cajas grises y sin objetivos? La cuerda ya tiene altura, el tira y afloja y el giro alrededor de un poste están dentro, y la cámara elige su modo según la situación. Si tontear con ello diez minutos no divierte, no empieza nada más.
3. **Un corte vertical.** Gràcia a calidad completa: arte, animación, gente, sonido, unas cuantas misiones y cooperativo para dos parejas.
4. **Decidir.** Seguir, reajustar alcance o parar, con el corte vertical en la mano.

## Pruebas primero

Lo que más cambié respecto al primer juego es cómo se comprueba el trabajo. Juego las compilaciones por sensaciones, nunca para cazar errores, así que cuando encuentro uno, el primer arreglo es la prueba automática que faltaba. Cada pull request que toca el juego genera una compilación de Windows y una tarjeta corta de sensaciones: de tres a cinco cosas concretas para probar. La herramienta que se está construyendo abre esa compilación desde un enlace de la pull request y me guía por la tarjeta dentro del juego, punto a punto, registrando aprobado o suspenso con una repetición.

Por debajo, la simulación es determinista, de modo que cualquier sesión se reproduce idénticamente, y lo siguiente es juego aleatorio con semilla: miles de pasos comprobando en cada uno que la correa aguanta, la cuerda se mantiene sobre el suelo y el perro sigue en pantalla.

La próxima vez: la cuerda y lo que costó darle altura.
