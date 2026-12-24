---
title: Eat Prey Nap
tagline: Un juego gratuito de tableta para gatos, antes Trivial Purrsuit. El jugador es el gato.
summary: Un juego para tablet en Godot 4.7 diseñado según cómo ven y cazan de verdad los gatos, con ratón, insecto, pez, modo mixto y sesiones completas de caza, premio y siesta.
kind: Game
stack: [Godot 4.7, GDScript, Android, Web, Multitáctil, Arte procedural]
years: "2025 hasta hoy"
cover: /img/projects/eat-prey-nap-cover.png
coverAlt: Un ratón azul tinta asomándose desde un montículo hacia migas en un campo color paja en Eat Prey Nap
coverDark: false
links:
  - label: Web y juego en el navegador
    href: https://cyanidesayonara.github.io/eat-prey-nap/
  - label: Jugar en el navegador
    href: https://cyanidesayonara.github.io/eat-prey-nap/play/
  - label: Código en GitHub
    href: https://github.com/cyanidesayonara/eat-prey-nap
  - label: Prototipo Flutter (flutter-legacy)
    href: https://github.com/cyanidesayonara/eat-prey-nap/tree/flutter-legacy
  - label: Deja una propina en Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 8
color: leaf
---

Un juego gratuito de tableta para gatos, anteriormente **Trivial Purrsuit**. Empezó en 2025 como un prototipo en Flutter (conservado bajo la etiqueta `flutter-legacy`) y se ha reconstruido desde cero en **Godot 4.7** alrededor de una regla simple: **el jugador es el gato**. Si una decisión agrada a un humano pero no a un gato, gana el gato.

Puedes [jugarlo en el navegador](https://cyanidesayonara.github.io/eat-prey-nap/play/) o ejecutarlo en PC y Android. Ya incluye ratón, insecto, pez, un modo mixto de los tres y sesiones completas de **caza -> premio -> siesta**. Todavía no está en ninguna tienda y no tiene anuncios, cuentas, compras ni permiso de internet.

## Diseñado para cómo ven y cazan los gatos

En lugar de hacer rebotar sprites brillantes sobre fondo negro, el juego toma lo que funciona en la conducta real de caza: una superficie lisa y tranquila, unos pocos escondites fijos donde el gato puede acechar y largos ratos de quietud seguidos de carreras repentinas.

- **Tres presas y modo mixto:** el ratón se esconde bajo montículos, asoma las orejas, olfatea, se queda quieto y sale disparado; el insecto corre desde debajo de las hojas en trayectos rectos, se detiene en seco y se hace el muerto si casi lo alcanzan; el pez se desliza entre nenúfares, se hunde y se desvanece.
- **Paletas dicromáticas y tamaño real en milímetros:** los gatos distinguen primero el contraste de brillo y luego el azul frente al amarillo. Incluye tres paletas de alto contraste (paja con azul tinta, azul tinta con amarillo pálido y gris medio con casi negro) y tres tamaños calibrados con una regla de 50 mm en la pantalla inicial para que el tamaño físico sea exacto en cualquier tableta.
- **Dificultad adaptativa y descaro:** la probabilidad de captura tiende a una de cada tres buenas intentonas (garantizando la captura tras cinco fallos seguidos para que el gato no se frustre), mientras que una presa ignorada gana confianza poco a poco y sale más lejos.
- **Sesiones de caza, premio y siesta:** ajusta la duración en la pantalla inicial (o usa el modo sin fin o solo observación), termina en una captura con aviso para dar un premio real y pasa a una pantalla atenuada de descanso.
- **Multitáctil y salida a prueba de patas:** cada dedo o pata actúa de forma independiente, las almohadillas apoyadas se ignoran, Android fija la pantalla automáticamente (opcional), en el navegador va a pantalla completa y salir exige mantener pulsadas dos esquinas opuestas durante dos segundos.

<div class="gallery">

![Escarabajo azul tinta saliendo de debajo de unas hojas sobre fondo color paja](/img/projects/eat-prey-nap-bug.png)
![Pez azul tinta deslizándose entre nenúfares](/img/projects/eat-prey-nap-fish.png)
![Paleta nocturna azul tinta con ratón amarillo pálido](/img/projects/eat-prey-nap-night.png)
![Pantalla inicial con selector de paleta, tamaños y regla de calibración de 50 mm](/img/projects/eat-prey-nap-start.png)

</div>
