---
title: "Portando una correa 3D de Godot a Luau para rondas festivas de 12 jugadores en Roblox"
description: "Una prueba técnica para llevar la cuerda Verlet 3D de Path of Leash Resistance 2 a Roblox: coincidir con Godot dentro de 0,05 mm, simular 12 parejas en 1,48 ms, comparar dos esquemas de red a 200 ms de latencia y poner Tag a funcionar en Studio."
date: 2026-12-13
tags: [roblox, luau, physics, networking, polr-roblox, devlog]
project: path-of-leash-resistance
---

Mientras Path of Leash Resistance 2 se centra en una Barcelona en miniatura para un jugador y cooperativo local en Godot, la mecánica de la correa no paraba de sugerir un segundo juego muy distinto: rondas multijugador rápidas en una plaza compacta con una docena de parejas de perro y humano enredándose, girando y persiguiéndose a la vez.

Roblox es un sitio obvio para poner a prueba esa idea, porque el emparejamiento, las cuentas, la voz y el juego entre dispositivos ya están resueltos. El reto es la física y la red. Las restricciones de cuerda propias de Roblox no se enrollan en farolas con fricción stick-slip, y un motor Verlet a 120 Hz tiene que caber dentro de un fotograma de servidor multijugador en directo sin sentirse esponjoso a 200 ms de latencia.

Así que antes de comprometerme con un prototipo, ejecuté una prueba técnica acotada en el tiempo en un repositorio Luau separado con puertas claras de seguir o parar. La prueba acaba de superar cada puerta.

## Coincidir con Godot dentro de 0,05 mm

La primera puerta era la fidelidad. En lugar de reescribir la correa de forma aproximada para Roblox, toda la simulación (cuerda 3D, pareja de perro y humano, tira y afloja, giro y mapas de plaza cargados desde datos) se portó a Luau puro bajo `src/sim/`, sin dependencias del motor de Roblox para que corra sin pantalla en Lune.

Para verificar el port, trazamos una sesión de giro de 12 segundos contra la simulación de Godot de PoLR 2. A lo largo de toda la traza, la cuerda en Luau se mantuvo dentro de 0,05 mm de Godot, con cada cambio de estado del giro cayendo en el mismo tick exacto. La batería sin pantalla tiene ya 115 pruebas en Lune, más StyLua, selene y `luau-lsp analyze` corriendo en CI en cada pull request.

## Simular 12 parejas en 1,48 ms

La segunda puerta era el coste de servidor. Un fotograma de servidor a 60 Hz dura 16,67 ms, y la simulación necesitaba quedarse cómodamente dentro del 5 al 15% de ese presupuesto incluso con el máximo de jugadores.

Correr el benchmark de parejas completas (perro, humano, correa 3D, tira y afloja, giro y límite de estiramiento a 120 Hz, es decir dos pasos por fotograma de 60 Hz) en la plaza de cajas grises dio:

- **4 parejas:** 0,50 ms por fotograma de 60 Hz (3,0%)
- **6 parejas:** 0,73 ms (4,4%)
- **8 parejas:** 0,96 ms (5,8%)
- **12 parejas:** 1,48 ms (8,9%)

El servidor en directo de Roblox Studio igualó la velocidad de Lune (de 0,050 a 0,063 ms por paso de cuerda frente a 0,0625 ms en Lune) y sostuvo 120 Hz limpiamente tras el calentamiento (610 pasos en 5 segundos frente a 600 esperados).

## Comparar dos esquemas de red a 200 ms de latencia

Un motor rápido no sirve de nada si la correa hace efecto goma sobre una conexión real. Construimos las dos arquitecturas candidatas detrás de un único atributo para poder probarlas seguidas en Studio con 200 ms de latencia de ida y vuelta simulada:

- **Esquema A (servidor autoritativo, predicción en cliente):** El servidor simula todas las parejas a 120 Hz y los clientes predicen su propio perro y repiten unos 24 ticks cuando hay correcciones. La sensación en solitario aguantó bien a 200 ms y los contactos entre parejas son autoritativos en un solo mundo, pero el ancho de banda sin comprimir llegó a 39,6 KB/s de bajada para solo dos parejas (~1 KB por pareja a 20 Hz), lo que cruzaría la guía de 50 KB/s de Roblox con cuatro parejas sin compresión delta.
- **Esquema B (el cliente gobierna su propia pareja, el servidor valida):** Cada cliente simula su perro, humano y correa en local y envía poses al servidor, que valida límites de velocidad (máx. 12 m/s), tiempos y alcance de correa. La corrección del propio perro es de 0 m por construcción a cualquier latencia, el coste de simulación del servidor baja a solo validación y el ancho de banda es alrededor de un tercio del Esquema A (6,7 KB/s de subida, 13,7 KB/s de bajada para dos parejas, ~347 bytes por pareja).

Ambos esquemas pasaron todos los puntos de la tarjeta de sensaciones en Studio con 200 ms de latencia. Para el prototipo de cuatro semanas ganó el **Esquema B**: cero efecto goma en local, margen para 6 a 8 parejas sin escribir primero compresión delta, y las rondas festivas casuales pueden convivir con confianza acotada en el cliente. El Esquema A se queda en el repositorio para más adelante, por si objetos físicos compartidos como un balón o nudos de dos cuerdas necesitan autoridad de servidor.

## Primera ronda en marcha y qué cazaron las pruebas de resistencia

Con el Esquema B en su sitio, la primera ronda festiva ya es jugable en Studio: **Tag** (el pilla-pilla). Una pareja lleva el pañuelo y persigue al resto; puedes puntuar tocando o haciendo un toque de enrollado alrededor del humano de otro jugador para puntos extra, con 3 segundos sin devolución inmediata, marcador y un ladrido con enfriamiento que frena a los humanos cercanos un segundo.

También trajimos las herramientas automáticas de estrés de PoLR 2: un corredor de pruebas de resistencia sin pantalla, un laboratorio de correa y un asistente de un solo comando que recorre la tarjeta de sensaciones de una pull request en Studio. La primera prueba larga (140 ejecuciones de 120 segundos cada una) cazó cuatro errores reales, incluyendo una entrada `-0` que rompía el determinismo de las repeticiones, un deslizamiento del límite de estiramiento durante un giro clavado y un humano lanzado que atravesaba un sólido. Los cuatro están ya corregidos y cubiertos por pruebas.

## Qué viene después

Con la prueba marcada como Go, el prototipo de **Leash Fiesta** está acotado a cuatro semanas: comprobar que Tag es divertido a dos jugadores, añadir una segunda ronda (**Fetch Frenzy**, desenterrar huesos y pelotas para llevarlos a tu humano de modo que la sala funcione de 1 a 8 jugadores), montar una rotación de rondas de 3 minutos con entrada instantánea a mitad de ronda y ver si el bucle de juego festivo se sostiene. La simulación en Luau y las pruebas están en [GitHub](https://github.com/cyanidesayonara/polr-roblox).
