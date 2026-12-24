---
title: "El jugador es el gato: rehacer Eat Prey Nap según cómo ven y cazan los gatos"
description: Cómo rehacer un prototipo de juego para gatos en Flutter desde cero en Godot 4.7 implicó simular en milímetros físicos, probar paletas dicromáticas en CI, ignorar patas apoyadas y cerrar cada cacería con un premio.
date: 2026-12-24
tags: [godot, gdscript, android, game-design, audio]
project: eat-prey-nap
cover: /img/projects/eat-prey-nap-cover.png
coverAlt: Un ratón azul tinta asomándose desde un montículo hacia las migas sobre un fondo paja en Eat Prey Nap
draft: true
---

En 2025 hice un pequeño juego de tableta para gatos en Flutter llamado Trivial Purrsuit. Funcionaba bastante bien como prototipo, y esa primera versión sigue guardada bajo la etiqueta `flutter-legacy`, pero ver a gatos reales reaccionar delante de la pantalla dejó claro un error de base: casi todos los juegos para gatos de las tiendas están diseñados para el humano que los descarga. Hacen rebotar bichos de neón sin parar sobre un fondo negro y tratan al gato como un jugador de recreativa distraído.

Cuando rehíce el proyecto desde cero en Godot 4.7 como [Eat Prey Nap](/es/projects/eat-prey-nap), puse una sola regla al principio de `PROJECT.md`: **el jugador es el gato**. Si una decisión gusta a los humanos pero no a los gatos, gana el gato.

## Diseñar para la vista del gato y comprobarlo en CI

Lo que de verdad mantiene la atención de un gato se parece más a una ratonera real que a una pantalla arcade: una superficie lisa y tranquila donde no se mueve nada más, unos pocos escondites fijos que el gato pueda vigilar y largos ratos de quietud rotos por arranques bruscos.

El color también funciona distinto para ellos. Primero manda el contraste de brillo, y después el azul frente al amarillo. El punto neutro de un gato ronda los 505 nm, así que el verde azulado se aplana en gris y los avisos en rojo y verde apenas sirven. Nada de destellos, ni texturas recargadas en el suelo, ni acentos turquesa: siluetas claras con orejas grandes y una cola fácil de seguir.

En lugar de comprobar esas reglas a ojo una vez y cruzar los dedos en cambios futuros, `tests/test_palette.gd` valida las tres paletas (paja con azul tinta, azul tinta con amarillo pálido y gris medio con casi negro) bajo luminancia diurna y luminancia de bastones en cada ejecución de CI:

- El contraste de la presa frente al suelo debe ser de `6.0` o superior.
- El borde sutil del suelo se mantiene por debajo de `1.35`.
- Los montículos, bordes de salida y migas quedan por debajo de la mitad del contraste de la presa para que el fondo nunca compita con el objetivo.
- Cualquier color que se meta en las bandas de verde azulado o rojo hace fallar la prueba.

El tamaño físico sigue el mismo rigor. Toda la simulación corre en **milímetros de pantalla real**, no en píxeles (`src/screen.gd`). El cuerpo de la presa sin cola mide 40 mm por defecto, con opciones de 28 mm y 55 mm limitadas al 30 % del lado corto de la pantalla. Como Android solo informa un tramo de densidad y no el DPI exacto del panel, la pantalla inicial incluye una regla de calibración de 50 mm para ajustarlo una vez por tableta. La entrada pasa de píxeles a milímetros al llegar, y cada vista multiplica por `px_per_mm` dentro de `_draw()` al dibujar, en vez de escalar un nodo de Godot, para que el suavizado de un píxel no se convierta en un borrón.

![Pantalla de inicio con selector de paletas, tamaños de presa y regla de calibración de 50 mm](/img/projects/eat-prey-nap-start.png)

## Tres presas, un cerebro común y nada de deslizarse sin parar

Las tres presas comparten las reacciones a las patas, la osadía y la curva de capturas en `src/sim/prey_brain.gd`, un módulo puro sin nodos de Godot para que toda la suite de pruebas corra en modo headless. Después cada animal aporta su propia máquina de estados y su ritmo:

- **Ratón** (`mouse_brain.gd`): `hidden > tell > peek > sniff > creep > freeze > dart > hide`. Antes de cada asomo aparecen las orejas o la cola, las pausas siguen tiempos irregulares log-normales y dar manotazos al montículo donde se esconde hace que salga por otro distinto.
- **Bicho** (`bug_brain.gd`): primero asoman dos antenas bajo las hojas, seguidas de carreras cortas en línea recta, frenazos en seco y giros bruscos pegados a los bordes. Un fallo por poco hace que se haga el muerto, salte zumbando o escape en zigzag.
- **Pez** (`fish_brain.gd`): una sombra tenue y una onda avisan bajo los nenúfares; cada coletazo lo empuja mientras el agua lo frena en giros curvos, y se hunde y desvanece antes de contar como escondido.
- **Modo mezcla** (`mix.gd`): mantiene el suelo en calma y cambia la presa bajo cubierta para que en la siguiente salida pueda aparecer un animal distinto.

![Escarabajo azul tinta saliendo de debajo de unas hojas sobre la paleta paja](/img/projects/eat-prey-nap-bug.png)

La caza real también tiene un arco que el fracaso continuo rompe. En `src/sim/difficulty.gd`, solo una pata que aterriza de verdad sobre la presa cuenta como buen intento (los roces no alteran la curva). La probabilidad arranca cerca de una captura por cada tres buenos intentos y tiende a volver a ese punto sobre una ventana de nueve intentos, acelerando un poco la presa si el gato lo atrapa todo y frenándola si falla seguido. Tras cinco buenos intentos sin captura, el siguiente acierto está garantizado para que el gato no se marche frustrado. Si el gato ignora la pantalla un rato, la osadía sube y la presa se aleja más del escondite; cualquier zarpazo la vuelve tímida otra vez.

El audio mantiene la misma separación entre gato y humano. `src/audio/sfx.gd` sintetiza todos los sonidos al arrancar sin archivos de audio (con semilla `0xCA7`): roces secos suaves, chillidos de ratón entre 4 y 7 kHz, chasquidos secos de insecto y gotas de agua para el gato, además de una campanada grave en do mayor (`523 / 659 / 784 Hz`) pensada para que el humano la oiga desde el otro lado de la habitación cuando toca dar el premio.

## Las patas no son dedos

Las suposiciones habituales de una interfaz táctil se rompen en cuanto un gato pisa el cristal. Los gatos apoyan una pata en la tableta mientras golpean con la otra, bajan varias almohadillas a la vez y arrastran la zarpa más allá de los bordes de la pantalla.

`src/input/paws.gd` procesa los toques en milímetros dentro del propio evento de entrada, con `Input.use_accumulated_input` y la emulación ratón/táctil desactivadas para que nada espere al siguiente cuadro ni dispare dos veces:

- Varias almohadillas que caen en un margen de 0.15 s y 40 mm cuentan como un solo zarpazo.
- Cualquier contacto que se queda dentro de un radio de 4 mm durante 0.5 s pasa a ser una **pata apoyada**: deja de activar reacciones y nunca impide que la otra pata golpee.
- Un movimiento por encima de 160 mm/s cuenta como zarpazo; un deslizamiento más lento cuenta como acecho, lo que hace que el ratón se quede helado en lugar de salir disparado.

Mantener al gato dentro del juego necesita su propia capa. El botón Atrás no hace nada durante la partida porque los gestos desde el borde son constantes. En Android, `src/guard.gd` llama a `startLockTask()` en el hilo de interfaz para fijar la pantalla sin pedir permisos extra, y la desfija automáticamente al salir. En navegador, `site/guard.js` abre pantalla completa y protege la pestaña. Para salir de la partida, el humano mantiene pulsadas dos esquinas opuestas de 20 mm durante dos segundos.

## Cazar, comer, siesta

Una razón por la que los punteros láser frustran a los gatos es que la persecución nunca termina con una captura. `src/sim/session.gd` modela la sesión completa (`prey > last > eat > nap > dark`) como una máquina de estados pura:

1. **Prey:** una cacería de 3, 5 o 10 minutos (o modo libre / solo mirar).
2. **Last:** cuando termina el tiempo, la última presa baja el ritmo y garantiza la captura en el siguiente buen intento.
3. **Eat:** una vez la presa vuelve a cubierto (para no desaparecer de golpe en mitad del suelo), suena la campanada y la pantalla aguanta 45 segundos recordando al humano que dé un premio real.
4. **Nap y dark:** la pantalla se atenúa poco a poco durante 20 segundos sin destellos ni cortes bruscos, y después deja que la tableta entre en reposo.

![Pez azul tinta deslizándose entre nenúfares](/img/projects/eat-prey-nap-fish.png)

## En qué punto está

El ratón pasó su primera prueba real con gatos en tableta: algunos acecharon y lanzaron zarpazos lo bastante como para seguir adelante con el juego completo. Desde entonces han entrado el bicho, el pez, el modo mezcla, la sesión completa de cazar-comer-siesta y una pasada de endurecimiento sin dispositivo (archivos de ajustes corruptos, reposo de la tableta a mitad de cacería, ventanas de 200 px a 3000 px y diez horas simuladas de juego sin fuga de memoria).

Lo siguiente es ver qué opinan los gatos reales del bicho y el pez sobre una tableta, medir en hardware la tasa de refresco real y la pantalla fijada junto al reposo, elegir un identificador de paquete definitivo para Android y publicarlo en itch.io y Google Play. Mientras tanto, puedes [probar la versión web en el navegador](https://cyanidesayonara.github.io/eat-prey-nap/play/) o ver el [código en GitHub](https://github.com/cyanidesayonara/eat-prey-nap).
