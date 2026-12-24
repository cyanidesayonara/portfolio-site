---
title: "Construyendo PoLR 2, parte 3: una cámara capaz de leer una cuerda"
description: "Dar vueltas a una farola llegó a hacer girar la cámara 794 grados en ocho segundos. Cómo la cámara de seguimiento aprendió a dejar en paz al jugador, las pruebas que la mantienen tranquila y en qué seguía fallando."
date: 2026-12-24
tags: [godot, polr-2, threejs, camera, testing, devlog]
project: path-of-leash-resistance-2
---

La [parte 2](/es/blog/building-polr-2-giving-the-rope-height) terminaba con la promesa de contar cómo se convierten unas cajas grises en Gràcia. Esa entrada sigue pendiente. La cámara va primero, porque decide si se ve todo lo demás de la escena, y porque una cámara que se porta mal puede arruinar incluso un juego que por lo demás es bueno.

El primer Path of Leash Resistance se ve justo desde arriba y nunca tiene este problema. En 3D, el juego de la correa le pide a la cámara algo incómodo. Su mejor jugada es correr en círculos alrededor de un poste, y el jugador tiene que ver por qué lado del poste pasa la cuerda y cuántas vueltas ha dado.

## 794 grados

Una cámara de seguimiento normal va girando hasta quedar detrás del personaje. Eso hacía la primera versión del [paseo 3D](/es/walk), y su encuentro con la farola salió mal. Millie corre en círculo, la cámara gira para ponerse detrás y entonces "izquierda" apunta a otro sitio, porque los controles son relativos a la cámara. Así que ella se curva, y la cámara vuelve a girar. Ocho segundos dando vueltas a un poste giraron la vista 794 grados, más de dos vueltas completas.

Tres reglas lo bajaron a 39:

- **Recentrar solo cuando corre alejándose de la cámara.** El tirón es máximo justo de frente y se desvanece hasta desaparecer a 75 grados a cada lado.
- **No recentrar nunca durante un giro.** Cuando el humano sale volando alrededor de un poste, la vista se queda quieta.
- **Mantener los controles mientras se mantiene una dirección.** Si la cámara gira mientras pulsas izquierda, la izquierda sigue donde estaba hasta que sueltas.

## Ponerlo por escrito como pruebas

La secuela partió de esas reglas, y su cámara tiene una especificación escrita propia. El objetivo que la encabeza es que nadie se fije en la cámara, porque los jugadores casi solo se fijan en ella cuando falla.

"Que se sienta tranquila" es difícil de probar, así que la especificación lo convierte en cosas que una máquina puede medir en una partida guionizada y sin pantalla:

- Dar cinco vueltas a un poste: menos de 90 grados de giro automático en total.
- Hacer girar al humano y soltarlo: ningún giro de cámara mientras da vueltas, y el humano lanzado está en pantalla en menos de medio segundo.
- Doblar las esquinas de una calle de seis metros: el perro nunca queda oculto más de un cuarto de segundo.
- Un patinete llega por detrás a seis metros por segundo: está en pantalla al menos 1,5 segundos antes de alcanzarte.

El juego aleatorio encontró lo que la lista había pasado por alto. En una partida la cámara perdió de vista al perro durante 1,8 segundos porque un bolardo que tenía al lado la había hecho acercarse demasiado. Ahora pasa por encima de cualquier cosa lo bastante baja como para ver más allá, y ese bolardo tiene su propia prueba.

## La otra cámara

Había una segunda candidata, muy distinta de la primera: cámaras fijas montadas alrededor de la plaza, como cámaras de vigilancia, que giran y hacen zoom mientras el juego elige cuál mostrar.

El riesgo está en el corte. Si cambias de cámara con la correa a medio enrollar en un poste, de repente las teclas llevan al perro hacia el otro lado. Por eso un corte tiene que esperar a que no haya nada enrollado ni girando, la vista nueva tiene que ser claramente mejor que la anterior, y la dirección que mantienes pulsada conserva su rumbo al pasar de una cámara a otra.

Elegí la cámara de seguimiento para jugar. Las fijas se construyeron igualmente, como un modo en una tecla, para poder compararlas jugando en vez de discutiendo.

## Manda la imagen

Un fallo vino de tener más de una vista. La secuela permite alejarse de la calle hasta ver todo el barrio mientras el juego sigue por debajo. La primera vez que lo probé, las teclas todavía obedecían a la cámara de la calle, que iba girando sin que se viera. Arriba en el teclado no era arriba en la pantalla.

La regla desde entonces es corta: arriba es hacia donde apunta la imagen que estás viendo. Ahora una comprobación rechaza cualquier código del juego o de los menús que lea por su cuenta el ángulo de una cámara y se salte esa regla.

## Demasiado tranquila

Los números eran buenos y la cámara seguía teniendo un problema, que encontré jugando al paseo. Se había vuelto tan prudente al girar que a menudo no giraba. Si dejabas la playa y te dirigías al centro, seguías viendo la calle de lado, o a Millie de frente. Era fácil pasar por alto el paso subterráneo que lleva al centro si no abrías el mapa.

Las pruebas no podían detectarlo, porque eran ellas las que lo pedían. Una exigía que, cuando Millie corre de lado, la vista no se moviera en absoluto.

Así que ahora la cámara del paseo mira cuánto tiempo lleva ella yendo en una dirección. Un paso lateral rápido sigue sin mover la vista. Tras más o menos un cuarto de segundo caminando de lado sin parar, o algo más de medio segundo caminando hacia la cámara, esta gira hasta ponerse detrás. Los controles mantenidos son lo que hace que sea seguro: ella sigue caminando en línea recta mientras la vista la alcanza. Ahora hay pruebas para las dos mitades, la de quedarse quieta y la de girar.

La otra mitad del arreglo fue dejar de adivinar. Puedes girar, inclinar y acercar la cámara tú mismo con el ratón, el dedo, un mando o el teclado, y al soltarla espera unos segundos antes de volver a ayudar.

Puedes probar esa versión en [el paseo](/es/walk), que funciona en el navegador. Busca una farola y dale unas cuantas vueltas. Si no te fijas en la cámara, es que funciona.

La próxima vez: Gràcia, esta vez sí.
