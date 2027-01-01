---
title: "Fer un Eschaton jugable"
description: "L'Eschaton és el joc de guerra nuclear a què juguen els alumnes de tennis a La broma infinita. Aquestes són les regles que vaig conservar del llibre, les que vaig haver d'inventar i com funciona la puntuació."
date: 2027-01-01
tags: [games, game-design, threejs, typescript]
project: eschaton
cover: /img/projects/eschaton-cover.jpg
coverAlt: Alumnes d'una acadèmia de tennis, en estil de dibuixos animats, en una pista blava nevada amb samarretes, mitjons i sabatilles com a blancs, una pilota a l'aire i quatre espectadors al pavelló, a Eschaton
---

A *La broma infinita*, de David Foster Wallace, hi ha una escena llarga en què els nois d'una acadèmia de tennis juguen a un joc que es diu Eschaton. Les pistes de tennis són un mapa del món, i la roba que hi ha a sobre són els blancs. Les pilotes velles i gastades són ogives de cinc megatones, que els nois llancen en globus a les samarretes i les sabatilles dels altres mentre un noi amb un ordinador en un carretó porta el compte dels danys. Aquell 8 de novembre neva, comencen a discutir si la neu compta, un en toca un altre al cap expressament i el joc acaba en una baralla.

D'aquella tarda en vaig fer [un petit joc d'estratègia](/ca/projects/eschaton). Funciona al navegador, i és un homenatge no oficial i sense ànim de lucre.

## El que dona el llibre

Els globus, la roba i les sabatilles que fan de submarins surten del llibre, igual que uns quants dels nois.

La puntuació també. Guanya qui té la millor proporció entre el dany fet i el rebut, així que no serveix de res arrasar tothom si ells t'arrasen a tu.

La primera versió del meu joc no ho feia així. Feia servir punts normals: uns quants pel dany que feies, menys una quantitat més petita pel que rebies. Dos jugadors que s'atacaven tota l'estona pujaven tots dos, i no hi havia mai cap motiu per parar.

La proporció ho va arreglar, però necessitava un petit ajust. Si toques algú abans que ningú t'hagi tocat a tu, acabes dividint entre zero. El joc suma primer 220 a tots dos números:

```ts
const score = 100 * (dealt + 220) / (suffered + 220);
```

Tothom comença a 100. Si el primer impacte de la partida fa 100 de dany, qui l'ha llançat puja a 145 i qui l'ha rebut baixa a 69. És un bon començament, però es pot remuntar. A més, les ogives comencen a mitja potència i guanyen força amb les rondes, així que ningú queda fora de la partida després de la primera salva.

## El que vaig haver d'inventar

Les vuit rondes són meves, i també el límit de pilotes que cada bàndol pot llançar en una ronda.

Les discussions necessitaven regles pròpies. A l'escena simplement passen, però en un joc les has de poder fer. Hi ha vuit tipus de reclamació. Una és la discussió sobre la neu. D'altres són sobre una pilota que cau just abans d'una sabatilla, un blanc que ha mogut el vent i un jugador que trepitja la línia de fons quan llança.

Només pots presentar una reclamació si alguna cosa de l'última ronda et dona motiu. Es trepitja la línia quan es llança al 92 per cent de la força o més, així que després et poden treure un globus a plena potència. Si la decisió va en contra d'un impacte, el dany es desfà i la puntuació es torna a calcular.

Tens dues reclamacions per partida. Cadascuna fa pujar també el mesurador de Tilt, que mostra com de prop està tothom de perdre els nervis. El dany també el fa pujar.

## La baralla

Quan el Tilt arriba al 100 per cent, les regles s'acaben i tothom llança les pilotes que queden contra tots els altres durant vint segons. Així acaba l'escena, de manera que el joc també ha de poder acabar així.

Si la baralla decidís la partida, les rondes anteriors no importarien. Per això els impactes de la baralla se sumen a la puntuació que ja tens. Al llibre, arribats a aquest punt, ningú porta el compte.

## Separar una cosa de l'altra

Algú que hi jugui sense haver llegit el llibre podria pensar que el mesurador de Tilt i els límits de llançament en surten. Al joc hi ha un tauler d'anuncis que diu què ve del llibre i què és inventat. Tots els diàlegs són a la segona llista, perquè es van escriure per al joc.

Tinc una tercera llista al repositori, per als detalls que només es van comprovar amb resums i guies de personatges i no amb la novel·la. Per exemple, no tinc clar què se suposa que representen els mitjons. A més, tinc quatre pistes, i una pàgina de fans diu que n'eren sis. Si ho saps, digues-m'ho, si us plau.

Pots [jugar-hi aquí](https://cyanidesayonara.github.io/eschaton-interdependence-day/).
