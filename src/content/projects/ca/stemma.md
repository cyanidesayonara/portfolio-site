---
title: stemma
tagline: Silencia el teu instrument. Toca-hi a sobre. Separació de pistes amb IA que corre al teu propi PC.
summary: Un reproductor de música d'escriptori per a Windows i Linux que separa qualsevol cançó en pistes per treure el teu instrument i repetir en bucle els compassos que practiques.
kind: Desktop app
stack: [Python, PySide6, ONNX Runtime, HTDemucs, DirectML, librosa]
years: "2026"
cover: /img/projects/stemma-practice.webp
coverAlt: Vista de pràctica de stemma amb formes d'ona apilades per pista i mesclador a sota
coverDark: true
coverPosition: "88% 50%"
links:
  - label: Web i demo en directe
    href: https://cyanidesayonara.github.io/stemma/
  - label: Microsoft Store
    href: https://apps.microsoft.com/detail/9p2w12l8f381
  - label: itch.io
    href: https://cyanidesayonara.itch.io/stemma
  - label: Codi a GitHub
    href: https://github.com/cyanidesayonara/stemma
  - label: Deixa una propina a Ko-fi
    href: https://ko-fi.com/santtunykanen
featured: true
order: 2
color: turquoise
---

Importa una cançó, separa-la en pistes (veu, bateria, baix, guitarra, piano, altres), silencia o posa en solo qualsevol d'elles i toca-hi a sobre amb el teu instrument. Sense comptes ni subscripcions: tot corre al teu propi ordinador.

## La cabina de pràctica

- Una forma d'ona apilada alta amb un carril de color per pista que comparteix capçal i regió de bucle A-B. La mateixa forma d'ona fa de control lliscant accessible per teclat, i l'estat de la sessió (cançó, posició, mesclador, bucle, velocitat, metrònom i preses) es restaura en obrir.
- **Carril d'acords i seccions de cançó**: tots els acords de la peça al llarg de la línia temporal amb lectura anticipada en directe, més un regle editable de seccions sobre les línies de compàs on pots clicar per saltar, fer doble clic (`Shift+L`) per posar el bucle exacte al compàs, o canviar el nom, dividir, fusionar i arrossegar límits.
- **Bucles desats i entrenador de bucle**: desa fins a 20 bucles amb nom per cançó (`Shift+S`) i passa d'un a l'altre (`Shift+N` / `Shift+P`), o activa l'entrenador de bucle perquè la velocitat pugi un graó a cada repetició fins al tempo complet.
- **Panoràmica i EQ de 3 bandes per pista**: balanç estèreo i bandes greu, mitjana i aguda a cada pista i presa enregistrada, recordats per cançó i inclosos en exportar la mescla.
- Velocitat en directe preservant l'afinació, transposició de ±7 semitons, detecció automàtica de tempo, tonalitat i pols, metrònom sincronitzat amb compte previ, panells ocultables i temes clar i fosc.

![Enregistrant preses damunt les pistes](/img/projects/stemma-takes.webp)

## Biblioteca, setlists i cua

- Etiquetes i un estat de pràctica per cançó (aprenent, practicant o a punt), i cada cançó desa el seu propi bucle, velocitat i to.
- Setlists ordenades per a una classe o un concert, i una cua de reproducció a part de la biblioteca.
- Selecciona diverses cançons per posar-les a la cua, etiquetar-les, afegir-les a una setlist, exportar-les o treure-les alhora, o importa diversos fitxers de cop.

## Separació

- **HTDemucs v4** (quatre i sis pistes), **SCNet Small** (quatre pistes ràpid), **MDX-Net** (dues pistes) i **Mel-Band RoFormer** (dues pistes opcional per a la veu més neta), tots per GPU amb DirectML quan Windows ho admet i retorn automàtic a CPU. El filtratge de Wiener i la porta suau redueixen restes entre pistes.
- Una cançó de cinc minuts se separa en quatre o sis pistes en aproximadament un minut amb una gràfica ràpida de sobretaula a Windows (a Linux, la separació corre al processador); el mode de dues pistes és encara més ràpid, i pots obrir i començar a reproduir una cançó mentre encara se separa.
- Inferència amb ONNX Runtime (`onnxruntime-windowsml` a Windows), sense PyTorch. Els models es baixen en el primer ús i es verifiquen per suma de control.
- Les importacions corren en segon pla, des d'un fitxer local, arrossegant-hi o des d'un enllaç de YouTube (amb un runtime integrat de QuickJS-ng per a `yt-dlp`).
- Disponible per a Windows (Microsoft Store i zip portàtil) i Linux (AppImage). L'AppImage també inclou una interfície de terminal amb Textual (`--tui`) i una ordre `separate` sense interfície sobre el mateix motor.

## Tocar-hi a sobre

Enregistra preses damunt les pistes amb la teva interfície d'àudio. Surten com a files pròpies al mesclador que pots ajustar al temps, i pots exportar la mescla tal com sona, una pista sola o només el tros del bucle en WAV o MP3.
