---
title: "Construint PoLR 2, part 2: donar alçada a la corda i passar la prova de la joguina"
description: "Com la corretja 2D es va convertir en una cadena Verlet 3D amb gravetat, voravies, barres horitzontals i fricció stick-slip, què costa en GDScript i passar els deu minuts de prova a la Plaça del Sol."
date: 2026-12-13
tags: [godot, polr-2, physics, devlog, testing]
project: path-of-leash-resistance-2
---

A la [part 1](/ca/blog/building-polr-2-why-a-sequel), el pla per a Path of Leash Resistance 2 tenia una porta dura abans que pogués començar cap art ni missió: la Fita 2, la joguina. Deixar un gos càpsula i un humà càpsula en una Plaça del Sol de caixes grises sense objectius, jugar amb la corretja durant deu minuts i decidir si la corda 3D és realment divertida.

Vam passar aquella porta el 12 de desembre, i el tall vertical de Gràcia ja és en marxa. Bona part de la feina fins allà va ser convertir una cadena Verlet plana en una corda 3D que es comporti amb honestedat al voltant del mobiliari urbà sense rebentar el pressupost de fotograma ni atrapar el jugador.

## Donar alçada a una cadena plana

El punt de partida era el model Verlet a 120 Hz ja provat al [passeig 3D d'aquest web](/ca/walk): 24 punts, un rodet de 5 metres, 11 iteracions de resolució per pas, restriccions de distància rígides en estirar (0,9) i suaus en comprimir (0,05) perquè la corda fluixa pengi en lloc d'enrotllar-se en bucles sobre el paviment.

Afegir un tercer eix sembla petit fins que la corda es troba un banc, una voravia o una cadira de cafè. Tres afegits van fer la major part de la feina:

- **Gravetat i superfícies de terra.** Els punts interiors cauen per gravetat i reposen sobre el paviment, les voravies i la part superior d'obstacles baixos en lloc de flotar en un sol pla horitzontal.
- **Barres horitzontals i separació dels cossos.** El mobiliari real del carrer no són només cilindres verticals. El respatller d'un banc, un aparcabicis o una barana de terrassa tenen barres horitzontals per sobre o per sota de les quals passa la corretja, i la corda també ha d'esquivar el cos del gos i de l'humà perquè no els travessi en plena estrebada.
- **Fricció stick-slip segons la forma de l'obstacle.** En un fanal vertical, la fricció funciona per angle al voltant del centre del pal. En un banc llarg o una caixa d'enganxada, limitar per angle al voltant del centre empeny els punts de costat cap dins de l'obstacle, així que el stick-slip va haver de passar a mesurar distància al llarg de la superfície.

La regla de la part 1 es va mantenir intacta: continua sense haver-hi cap taula d'enrotllaments separada. Els 24 punts que veus en pantalla són els mateixos punts que fan la física.

## Mantenir-la ràpida i determinista

Com que la simulació corre sense pantalla a 120 passos per segon, cada sessió de joc és una repetició determinista. Això va rendir per partida doble durant la Fita 2:

Primer, aviat va aparèixer una deriva matemàtica entre els runners de CI de Windows i Linux, així que la simulació va passar als seus propis ajudants `SimMath` per mantenir repeticions idèntiques byte a byte entre plataformes. Segon, vam construir un corredor de proves de resistència amb llavor i un "laboratori de corretja" per castigar casos límit. Cada vegada que un gir llançava un humà d'una manera estranya o una corda enrotllada s'encallava entre dos obstacles, la repetició que fallava es convertia en una prova de regressió abans que entrés la correcció.

El rendiment també va tenir un pressupost estricte. L'objectiu per a dues cordes al carrer de prova d'especificació alta era de 0,55 ms per pas en GDScript (deixant marge per a embulls entre corretges). Després d'unes quantes passades d'optimització, dues cordes van quedar entre 0,51 i 0,53 ms per pas, amb una prova que comprova el pressupost respecte d'un bucle de referència fix perquè els runners de CI més lents no donin falsos errors mentre una regressió real del 20% sí que fa saltar la comprovació. Això és a prop del sostre del GDScript pur; si mai necessitem moltes més cordes simultànies a Godot, el pas següent és una GDExtension en C++.

## Passar els deu minuts de la joguina

Amb la corda, l'estira-i-arronsa, el gir, la càmera de seguiment i la Plaça del Sol de caixes grises a lloc (més una prova de look tilt-shift i cooperatiu local per a dues parelles amb pantalla dividida dinàmica), la prova de la Fita 2 era senzilla: jugar a la Plaça del Sol deu minuts sense objectius, enroscar fanals, arrossegar la corretja entre taules de cafè i pilons de voravia, fer girar l'humà d'un pal i respondre una pregunta: encara tens ganes de continuar construint damunt d'això?

El veredicte va ser que sí. La corretja per si sola ja és divertida fins i tot abans de l'animació o el so. Encara necessita polit en com es mou i com es llegeix visualment, que és precisament per al que serveix la Fita 3.

## Què hi ha en marxa a Gràcia

Des que vam superar la Fita 2, el tall vertical ha començat a prendre forma ràpidament. Les caixes grises de la Plaça del Sol i la Plaça de la Virreina deixen pas al paviment de panot de flor, façanes catalanes, arbres que gronxen, para-sols de terrassa i garlandes penjades. Ja hi ha el pas animat a quatre potes del gos i la gambada de l'humà, vint vianants i altres passejadors travessen el barri amb corretges que s'embullen, el primer passeig ensenya set mecàniques practicant-les, El Gegant de la Festa de Gràcia ja és a lloc, i acaben d'entrar els efectes de so espacials amb música mediterrània adaptativa.

La propera vegada: convertir caixes grises en Gràcia i què passa quan vint vianants caminen a través d'una simulació de corretja en directe. Pots seguir el projecte a la [web de PoLR 2](https://cyanidesayonara.github.io/path-of-leash-resistance-2/) o mirar el [codi a GitHub](https://github.com/cyanidesayonara/path-of-leash-resistance-2).
