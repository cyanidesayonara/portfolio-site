---
title: "Els meus bots podien guanyar amb el so apagat"
description: "Check 1, 2 és un joc sobre arreglar un concert d'oïda. La primera versió es podia acabar en silenci, i la segona va passar totes les comprovacions mentre jo no distingia un instrument de l'altre."
date: 2026-12-24
tags: [web-audio, audio, testing, game-design, threejs]
project: check-1-2
---

[Check 1, 2](/ca/projects/check-1-2) és un petit joc de navegador en què ets el tècnic d'escenari. Una banda toca, alguna cosa s'espatlla a mitja cançó, i tu trobes l'avaria, l'arregles i surts de l'escenari abans que ningú et vegi. Després el cantant s'enduu el mèrit.

Tot se sosté en una idea: la cançó és àudio real en pistes separades, una per músic. Si desendolles el cable del baixista, el baix desapareix de la cançó. Se suposa que arregles el concert escoltant-lo.

Van caldre dos intents perquè això fos veritat.

## Quatre concerts de quatre, en silenci

Abans que jo hi jugués, ho van fer uns jugadors guionitzats. Fan servir els controls de debò, així que poden fer un concert sencer i explicar què ha passat. Un grup va jugar amb la cançó apagada.

Van acabar quatre concerts de quatre, i l'ego del cantant, que és el que ets allà per protegir, continuava intacte al final.

No hi havia res espatllat. El joc simplement ajudava massa. Una taula de mescles en pantalla, llums vermells, cartells i indicacions anomenaven cada avaria, així que no quedava res per escoltar. Era un joc sobre el so que es podia jugar amb els ulls.

La versió següent va amagar la taula durant el concert. Ara una pista es queda muda, espurneja o sona apagada, la banda continua fent playback i el cantant dona la culpa a algú innocent. Si t'acostes a un ampli el sents més, i una prova de línies abans de la cançó et deixa escoltar cada músic per separat.

Els jugadors guionitzats hi van tornar, tres concerts cadascun:

| Jugador | Concerts acabats |
| --- | --- |
| L'encerta a la primera 9 vegades de cada 10 | 3 de 3 |
| L'encerta 6 vegades de cada 10 | 2 de 3 |
| Prova a l'atzar | 0 de 3 |

Ara era l'escolta el que decidia qui guanyava. Hi havia fins i tot una comprovació de si es podia sentir que faltava una pista, mesurant quant canvia la mescla sense ella. Va resultar que les tecles i l'acordió estaven enterrats, així que es va refer la mescla per fer-los sortir.

## Llavors hi vaig jugar jo

Va ser molt divertit, i també molt difícil, per un motiu que cap comprovació havia esmentat. Sentia que alguna cosa havia desaparegut. No sabia què era, perquè tots els instruments sonaven com el mateix sintetitzador barat.

Totes les parts eren sintetitzades, així que no anava gaire errat. La comprovació havia preguntat si una pista sonava prou fort per trobar-la a faltar. No va preguntar mai si algú sabria dir quina era.

## Preguntar a una màquina què sent

Es van tornar a arranjar les mateixes notes amb enregistraments lliures d'instruments reals. Perquè el problema no tornés sense que ningú se n'adonés, una comprovació nova posa cada pista per separat a YAMNet, un model entrenat per posar nom als sons, i n'apunta la millor resposta:

| Pista | Sintetitzada | Enregistrada |
| --- | --- | --- |
| Bateria | Caixa de ritmes | Percussió, bateria |
| Baix | Sintetitzador | Baix elèctric |
| Guitarra | Sintetitzador | Corda pinçada, guitarra |
| Acordió | To de mòbil | Acordió |
| Harmònica | Violí | Harmònica |
| Keytar | Botzina d'aire | Trompeta |

L'acordió havia estat un to de mòbil. El keytar també és un sintetitzador a la vida real, així que es pot quedar la trompeta.

Una altra comprovació va comparar els enregistraments amb la partitura i va descobrir que les notes més greus del baix estaven dos terços de semitò altes. Ja està corregit.

Quan hi vaig tornar a jugar sonava molt millor, i la dificultat em va semblar bé.

## Per a què serveixen les comprovacions

Els dos errors tenien la mateixa forma. Els jugadors guionitzats van respondre exactament el que se'ls preguntava, i la pregunta estava una mica desviada. "Es pot acabar el concert?" no és el mateix que "cal escoltar per acabar-lo?", i "sona prou fort?" no és el mateix que "saps què és?".

Continuo volent que les màquines vagin primer. Juguen més concerts dels que jo jugaré mai, i gràcies a elles sé que provar a l'atzar ja no et porta fins al final. Però la comprovació que pregunta a què sona un instrument només existeix perquè una persona es va asseure, va escoltar i no ho va saber dir.

El joc és jove i el nom és provisional. Pots [jugar-hi al navegador](https://cyanidesayonara.github.io/check-1-2/), i els auriculars ajuden: a l'altaveu d'un telèfon el baix gairebé desapareix. També pot llegir una cançó teva, separada en pistes amb [stemma](/ca/projects/stemma), tot i que aquesta part necessita més proves amb cançons reals.
