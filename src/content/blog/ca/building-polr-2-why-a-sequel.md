---
title: "Construint PoLR 2, part 1: per què una seqüela i què va ensenyar el primer joc"
description: "Path of Leash Resistance 2 porta el joc de la corretja a una Barcelona en miniatura en 3D. Per què tornar a començar en lloc d'ampliar el primer joc, què va ensenyar i el pla."
date: 2026-12-07
tags: [godot, polr-2, devlog, testing]
project: path-of-leash-resistance-2
---

Path of Leash Resistance és un joc sobre passejar un gos amb caràcter. Tu ets el gos, el teu humà camina amb el pilot automàtic enganxat al mòbil i la corretja és una corda real: l'enrosques als fanals, ancores l'humà a un banc i, si agafes l'angle bo, el fas sortir volant per una plaça. El primer joc és 2D zenital i és publicat al web, a itch.io i a la Microsoft Store.

Aquesta sèrie segueix la seqüela. Path of Leash Resistance 2 és el mateix joc una generació després: en 3D, dins una Barcelona en miniatura plena de vida que es pot recórrer a peu. El pla és escriure un article per fita o descobriment notable, amb el que hem provat i el que n'hem après.

## Per què no ampliar simplement el primer joc

La corda del primer joc és una cadena Verlet plana sobre un pla. Tot allò que faria que la seqüela se sentís nova necessita alçada: una corretja que penja sobre un banc, s'enganxa a una voravia, queda travada en una cadira de terrassa o passa per damunt d'un piló. Si hi sumes personatges articulats, una càmera de seguiment, cossos rígids reals per fer caure i cooperatiu local per a diverses parelles de gos i humà, ben poca cosa de l'estructura 2D sobreviu.

També ja hi havia hagut una prova 3D. El [passeig en 3D d'aquest web](/ca/walk) és una adaptació en Three.js del joc 2D, i va demostrar que la corda funciona en metres (`68 px = 1 m`, una corretja de 5 m, 120 passos per segon). També va mostrar fins on arriba una adaptació: la corda continuava sense alçada i un mapa més gran sobretot hi afegia paviment buit.

Així que PoLR 2 és un projecte nou de Godot, construït des del primer commit al voltant del que va ensenyar el primer joc.

## Què va ensenyar el primer joc

El primer joc va arribar a unes 219.000 línies i 2.400 commits. La majoria de les lliçons van ser d'estructura:

- **Els fitxers orquestradors gegants apareixen per defecte.** L'script principal va arribar a 13.700 línies i cada canvi començava per orientar-s'hi. La seqüela fa fallar una comprovació quan un fitxer passa d'unes 800 línies.
- **La corda és la restricció.** Tres generacions de comptabilitat d'enrotllament separada van acabar derivant lluny de la corda dibuixada. La seqüela té una sola corda, i els punts que veus són els punts que estiren.
- **Simulació separada del dibuix.** Les regles de la seqüela corren en una simulació determinista a 120 passos per segon, sense cap referència a res en pantalla. Això converteix cada sessió de joc en una repetició, i cada repetició en una prova.
- **S'assumia una sola parella arreu.** El primer joc donava per feta una única parella de gos i humà en uns 1.900 punts. La seqüela passa el gos, l'humà i la corda des del primer dia.
- **Els pressupostos revisats a mà s'escapen.** Algunes vistes van superar les 770 crides de dibuixat abans que ningú ho mirés. A la seqüela, els pressupostos són proves sobre punts de càmera fixos, mesurats a les dues GPU del meu portàtil, amb la integrada fent de consola portàtil modesta.
- **CI és un recurs compartit.** Un dia intens de compilacions va arribar a deixar el repositori del primer joc desactivat unes hores. La seqüela prova primer en local i manté CI lleuger.

## El pla

El món es construeix per barris: veïnats compactes de passeig lliure d'unes quantes illes cadascun, enllaçats per metro i tren, amb missions dissenyades com a passeigs pel seu interior. Gràcia va primer. Llocs reals, negocis paròdia.

Cada fita acaba en una decisió, no en una data:

1. **Fonaments.** La simulació determinista, repeticions, mapes carregats des de dades, càpsules provisionals per al gos i l'humà i les eines de prova. Fet.
2. **La joguina.** Una sola pregunta: és divertida la corda en 3D, amb caixes grises i sense objectius? La corda ja té alçada, l'estira-i-arronsa i el gir al voltant d'un pal hi són, i la càmera tria el mode segons la situació. Si fer el ronso deu minuts no diverteix, no comença res més.
3. **Un tall vertical.** Gràcia a qualitat completa: art, animació, gent, so, unes quantes missions i cooperatiu per a dues parelles.
4. **Decidir.** Endavant, reajustar abast o aturar-ho, amb el tall vertical a la mà.

## Proves primer

El que més he canviat respecte al primer joc és com es comprova la feina. Jugo les compilacions per sensacions, mai per caçar errors, així que quan en trobo un, el primer arreglo és la prova automàtica que faltava. Cada pull request que toca el joc genera una compilació per a Windows i una targeta curta de sensacions: de tres a cinc coses concretes per provar. L'eina que s'està construint obre aquella compilació des d'un enllaç de la pull request i em guia per la targeta dins el joc, element a element, registrant aprovat o suspès amb una repetició.

A sota, la simulació és determinista, de manera que qualsevol sessió es reprodueix idènticament, i el pas següent és joc aleatori amb llavor: milers de passos comprovant a cada fotograma que la corretja aguanta, la corda es manté sobre el terra i el gos continua en pantalla.

La propera vegada: la corda i què ha costat donar-li alçada.
