---
title: "Salí a buscar una fábrica de software y acabé con una lista de tareas"
description: Cuatro juegos, varios agentes de programación y unos 15 minutos al día para jugar a lo que hacen. Lo que hizo falta para que las mismas reglas valieran en todos.
date: 2026-12-22
tags: [ai, agents, workflow, tooling]
project: path-of-leash-resistance
---

Path of Leash Resistance empezó siendo un juego en 2D. Ahora son cuatro: el original, una secuela en 3D hecha en Godot, un derivado por rondas para Roblox llamado Leash Fiesta y el paseo en 3D de esta web. Casi todo lo teclean agentes de programación, normalmente uno distinto en cada repositorio, y no hablan entre ellos.

Había estado leyendo sobre arneses de programación con IA y fábricas de software, y sospechaba que la mayoría se reduce a una carpeta de archivos Markdown con las preferencias de alguien. Le pregunté a uno de mis agentes si debería montarme una o si no había entendido nada. La respuesta fue que tenía razón a medias, y que la mitad equivocada era la interesante.

## Una regla en un archivo es una sugerencia

Los juegos comparten una perra, un logotipo, una paleta y una voz, y esas reglas vivían en un archivo llamado `SERIES.md`, copiado en cada repositorio. En pocos días las copias ya no coincidían. El juego de Roblox aún tenía una descripción antigua de Millie, y la gata Tofu ni aparecía. En la rama principal de la secuela no había copia.

Nadie se saltó una regla a propósito. Los archivos, sencillamente, no tenían forma de darse cuenta de que se habían quedado atrás.

Así que las copias han desaparecido. Un único repositorio privado guarda ahora las reglas, el plan de los cuatro juegos y una página breve de estado para cada uno, y todos los juegos apuntan allí. Eso arregla las diferencias entre copias. No dice nada de si alguien hace caso a lo que pone.

## La mitad que no es Markdown

Lo que mantiene en pie un proyecto es la parte que funciona cuando un agente se olvida de leer. Ya tenía bastante de eso, sin llamarlo de ninguna manera:

- En tres de los cuatro repositorios, una comprobación rechaza los commits que atribuyen el trabajo a una herramienta.
- Un bot juega los 55 paseos del juego original y avisa si alguien se queda atascado dentro de algo sólido.
- En la secuela, cada pull request tiene que enseñar su especificación, sus pruebas y su demostración, o explicar por qué falta alguna.

La pieza nueva es un script que lee los cuatro repositorios. Comprueba lo que una máquina puede comprobar: si un juego sigue apuntando a las reglas comunes, si ha vuelto a colarse una copia, de quién son los commits, si lo que me piden que juegue viene con instrucciones.

La primera ejecución encontró cuatro pull requests abiertas, en tres juegos, cuya descripción mencionaba la herramienta que la había escrito. Eso va contra una regla que los tres juegos tenían por escrito. También acusó a un quinto commit, y se equivocó: el coautor que había pillado era yo.

## Las reglas tienen que poder cambiar

Cambiar una regla en un sitio no cambia nada en los otros tres. Ahora el archivo de reglas lleva una fecha, y la página de estado de cada juego dice qué fecha sigue. Cuando una regla cambia, los juegos que aún no han repasado el cambio aparecen en la lista hasta que lo hacen.

Tampoco quería aplanar cuatro juegos hasta dejarlos en uno. Solo unas pocas reglas son fijas para todos: quién decide, cómo funcionan los commits y las pull requests, y qué se queda en privado. El resto son valores por defecto. Si un juego tiene un motivo para hacer algo a su manera, lo deja escrito en una línea y asunto resuelto.

## Quince minutos

Lo más útil de todo esto es también lo más simple. Los agentes producen cambios mucho más rápido de lo que yo puedo jugarlos, y para eso tengo unos 15 minutos al día, a repartir entre cuatro juegos. El día que escribí esto, solo la secuela tenía diez pull requests abiertas.

Una fábrica que hiciera más habría empeorado mi problema. Lo que necesitaba era saber cuál abrir primero. Así que el mismo script escribe una lista: a qué jugar ahora, tanto como quepa en 15 minutos y empezando por lo más antiguo; qué solo necesita un sí o un no; y las pocas preguntas que solo puedo contestar yo. Lo que está roto o a medias se queda con los agentes y fuera de mi lista.

## ¿Es un arnés?

Supongo que sí. Es algo de Markdown y un script de unas 240 líneas. Si te preguntas si necesitas uno, estas son las dos preguntas que he acabado usando. ¿Detecta algo que ha salido mal de verdad? ¿Te ahorra un tiempo que no tienes? Si no hace ninguna de las dos cosas, es otro archivo que un agente puede saltarse.
