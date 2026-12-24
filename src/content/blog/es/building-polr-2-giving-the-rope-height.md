---
title: "Construyendo PoLR 2, parte 2: dar altura a la cuerda y superar la prueba del juguete"
description: "Cómo la correa 2D pasó a ser una cadena Verlet 3D con gravedad, bordillos, barras horizontales y fricción stick-slip, qué cuesta en GDScript y superar los diez minutos de prueba en la Plaça del Sol."
date: 2026-12-13
tags: [godot, polr-2, physics, devlog, testing]
project: path-of-leash-resistance-2
---

En la [parte 1](/es/blog/building-polr-2-why-a-sequel), el plan para Path of Leash Resistance 2 tenía una puerta dura antes de que pudiera empezar ningún arte ni misión: el Hito 2, el juguete. Soltar un perro cápsula y un humano cápsula en una Plaça del Sol de cajas grises sin objetivos, jugar con la correa durante diez minutos y decidir si la cuerda 3D es realmente divertida.

Superamos esa puerta el 12 de diciembre, y el corte vertical de Gràcia ya está en marcha. Gran parte del trabajo hasta ahí fue convertir una cadena Verlet plana en una cuerda 3D que se comporte con honestidad alrededor del mobiliario urbano sin reventar el presupuesto de fotograma ni atrapar al jugador.

## Dar altura a una cadena plana

El punto de partida era el modelo Verlet a 120 Hz ya probado en el [paseo 3D de esta web](/es/walk): 24 puntos, un carrete de 5 metros, 11 iteraciones de resolución por paso, restricciones de distancia rígidas al estirar (0,9) y suaves al comprimir (0,05) para que la holgura cuelgue en vez de enrollarse en bucles sobre el pavimento.

Añadir un tercer eje parece poco hasta que la cuerda se topa con un banco, un bordillo o una silla de cafetería. Tres añadidos hicieron la mayor parte del trabajo:

- **Gravedad y superficies de suelo.** Los puntos interiores caen por gravedad y reposan sobre el pavimento, los bordillos y la parte superior de obstáculos bajos en lugar de flotar en un único plano horizontal.
- **Barras horizontales y separación de cuerpos.** El mobiliario real de la calle no son solo cilindros verticales. El respaldo de un banco, un aparcabicis o una barandilla de terraza tienen barras horizontales por encima o por debajo de las cuales pasa la correa, y la cuerda también tiene que esquivar el cuerpo del perro y del humano para no atravesarlos en pleno tirón.
- **Fricción stick-slip según la forma del obstáculo.** En una farola vertical, la fricción funciona por ángulo alrededor del centro del poste. En un banco largo o una caja de enganche, limitar por ángulo alrededor del centro empuja los puntos de lado hacia el interior del obstáculo, así que el stick-slip tuvo que pasar a medir distancia a lo largo de la superficie.

La regla de la parte 1 se mantuvo intacta: sigue sin haber ninguna tabla de enrollados separada. Los 24 puntos que ves en pantalla son los mismos puntos que hacen la física.

## Mantenerla rápida y determinista

Como la simulación corre sin pantalla a 120 pasos por segundo, cada sesión de juego es una repetición determinista. Eso dio fruto por partida doble durante el Hito 2:

Primero, pronto apareció deriva matemática entre los runners de CI de Windows y Linux, así que la simulación pasó a sus propias utilidades `SimMath` para mantener repeticiones idénticas byte a byte entre plataformas. Segundo, construimos un corredor de pruebas de resistencia con semilla y un "laboratorio de correa" para machacar casos límite. Cada vez que un giro lanzaba al humano de forma extraña o una cuerda enrollada se atascaba entre dos obstáculos, la repetición que fallaba se convertía en una prueba de regresión antes de que entrara el arreglo.

El rendimiento también tuvo un presupuesto estricto. El objetivo para dos cuerdas en la calle de prueba de especificación alta era de 0,55 ms por paso en GDScript (dejando margen para enredos entre correas). Tras varias pasadas de optimización, dos cuerdas quedaron entre 0,51 y 0,53 ms por paso, con una prueba que comprueba el presupuesto frente a un bucle de referencia fijo para que runners de CI más lentos no den falsos fallos mientras una regresión real del 20% sí dispara la comprobación. Eso está cerca del techo de GDScript puro; si alguna vez necesitamos muchas más cuerdas simultáneas en Godot, el siguiente paso es una GDExtension en C++.

## Superar los diez minutos del juguete

Con la cuerda, el tira y afloja, el giro, la cámara de seguimiento y la Plaça del Sol de cajas grises en su sitio (más una prueba visual tilt-shift y cooperativo local para dos parejas con pantalla dividida dinámica), la prueba del Hito 2 era sencilla: jugar en la Plaça del Sol diez minutos sin objetivos, enrollar farolas, arrastrar la correa entre mesas de terraza y bolardos, hacer girar al humano alrededor de un poste y responder a una pregunta: sigues teniendo ganas de construir sobre esto?

El veredicto fue sí. La correa por sí sola ya es divertida incluso antes de la animación o el sonido. Todavía necesita pulido en cómo se mueve y cómo se lee visualmente, que es justo para lo que existe el Hito 3.

## Qué está en marcha en Gràcia

Desde que superamos el Hito 2, el corte vertical ha empezado a tomar forma rápido. Las cajas grises de la Plaça del Sol y la Plaça de la Virreina están dando paso al pavimento de panot de flor, fachadas catalanas, árboles que se mecen, sombrillas de terraza y guirnaldas colgantes. Ya están dentro el trote animado a cuatro patas del perro y la zancada del humano, veinte peatones y otros paseadores cruzan el barrio con correas que se enredan, el primer paseo enseña siete mecánicas practicándolas, El Gegant de la Festa de Gràcia ya está en su sitio, y acaban de aterrizar los efectos de sonido espaciales con música mediterránea adaptativa.

La próxima vez: convertir cajas grises en Gràcia y qué pasa cuando veinte peatones caminan a través de una simulación de correa en directo. Puedes seguir el proyecto en la [web de PoLR 2](https://cyanidesayonara.github.io/path-of-leash-resistance-2/) o ver el [código en GitHub](https://github.com/cyanidesayonara/path-of-leash-resistance-2).
