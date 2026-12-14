---
title: stemma
tagline: Silencia tu instrumento. Toca encima. Separación de pistas con IA que corre en tu propio PC.
summary: Un reproductor de música de escritorio para Windows y Linux que separa cualquier canción en pistas para quitar tu instrumento y repetir en bucle los compases que estás practicando.
kind: Desktop app
stack: [Python, PySide6, ONNX Runtime, HTDemucs, DirectML, librosa]
years: "2026"
cover: /img/projects/stemma-practice.webp
coverAlt: Vista de práctica de stemma con formas de onda apiladas por pista y mezclador abajo
coverDark: true
coverPosition: "88% 50%"
links:
  - label: Web y demo en vivo
    href: https://cyanidesayonara.github.io/stemma/
  - label: Microsoft Store
    href: https://apps.microsoft.com/detail/9p2w12l8f381
  - label: itch.io
    href: https://cyanidesayonara.itch.io/stemma
  - label: Código en GitHub
    href: https://github.com/cyanidesayonara/stemma
  - label: Deja una propina en Ko-fi
    href: https://ko-fi.com/santtunykanen
featured: true
order: 2
color: turquoise
---

Importa una canción, sepárala en pistas (voz, batería, bajo, guitarra, piano, otros), silencia o pon en solo cualquiera de ellas y toca encima con tu instrumento. Sin cuentas ni suscripciones: todo funciona en tu propio equipo.

## La cabina de práctica

- Forma de onda apilada alta con un carril de color por pista que comparte cabezal y región de bucle A-B. La propia forma de onda funciona como deslizador accesible por teclado, y el estado de la sesión (canción, posición, mezclador, bucle, velocidad, metrónomo y tomas) se restaura al abrir.
- **Carril de acordes y secciones de canción**: todos los acordes del tema a lo largo de la línea de tiempo con lectura anticipada en directo, más una regla editable de secciones sobre los compases donde puedes hacer clic para saltar, doble clic (`Shift+L`) para fijar el bucle al compás exacto, o renombrar, dividir, fusionar y arrastrar límites.
- **Bucles guardados y entrenador de bucle**: guarda hasta 20 bucles con nombre por canción (`Shift+S`) y pasa de uno a otro (`Shift+N` / `Shift+P`), o activa el entrenador de bucle para subir la velocidad un escalón en cada repetición hasta el tempo completo.
- **Panorama y EQ de 3 bandas por pista**: balance estéreo y bandas grave, media y aguda en cada pista y toma grabada, guardados por canción e incluidos al exportar la mezcla.
- Velocidad en vivo manteniendo el tono, transposición de ±7 semitonos, detección automática de tempo, tonalidad y pulso, metrónomo sincronizado con cuenta previa, paneles ocultables y temas claro y oscuro.

![Grabando tomas sobre las pistas](/img/projects/stemma-takes.webp)

## Biblioteca, setlists y cola

- Etiquetas y un estado de práctica por canción (aprendiendo, practicando o lista), y cada canción guarda su propio bucle, velocidad y tono.
- Setlists ordenadas para una clase o un concierto, y una cola de reproducción aparte de la biblioteca.
- Selecciona varias canciones para ponerlas en cola, etiquetarlas, añadirlas a una setlist, exportarlas o quitarlas a la vez, o importa varios archivos de golpe.

## Separación

- **HTDemucs v4** (cuatro y seis pistas), **SCNet Small** (cuatro pistas rápido), **MDX-Net** (dos pistas) y **Mel-Band RoFormer** (dos pistas opcional para las voces más limpias), todos por GPU mediante DirectML cuando Windows lo admite y respaldo automático a CPU. El filtrado de Wiener y la puerta suave reducen residuos entre pistas.
- Una canción de cinco minutos se separa en cuatro o seis pistas en alrededor de un minuto con una gráfica rápida de sobremesa en Windows (en Linux, la separación se ejecuta en el procesador); el modo de dos pistas es aún más rápido, y puedes abrir y empezar a reproducir una canción mientras todavía se separa.
- Inferencia con ONNX Runtime (`onnxruntime-windowsml` en Windows), sin PyTorch. Los modelos se descargan la primera vez y se verifican mediante suma de comprobación.
- Las importaciones corren en segundo plano, desde un archivo local, arrastrando y soltando o desde una URL de YouTube (con un runtime integrado de QuickJS-ng para `yt-dlp`).
- Disponible para Windows (Microsoft Store y zip portátil) y Linux (AppImage). La AppImage también incluye una interfaz de terminal con Textual (`--tui`) y un comando `separate` sin interfaz sobre el mismo motor.

## Tocar encima

Graba tomas sobre las pistas a través de tu interfaz de audio. Aparecen como filas adicionales en el mezclador que puedes alinear en el tiempo, y puedes exportar la mezcla tal como la escuchas, una pista suelta o solo el fragmento en bucle en WAV o MP3.
