---
title: "Quatre jocs de navegador en una setmana"
description: "L'última setmana de desembre, uns agents de programació i jo vam deixar quatre jocs petits de navegador en un estat jugable. Aquí explico com estan fets, què van trobar els bots jugant-hi i què em toca fer a mi."
date: 2027-01-01
tags: [games, prototyping, testing, agents, threejs]
cover: /img/projects/hill-to-die-on-cover.jpg
coverAlt: Dues multituds de color turquesa i lila s'empenyen a través d'una frontera en una muntanya rocosa, a Hill to Die On
---

Tinc quatre jocs nous en aquest web. A [Check 1, 2](/ca/projects/check-1-2) ets un tècnic d'escenari que arregla un concert d'oïda. A [Glorious Intersection](/ca/projects/glorious-intersection) dirigeixes el trànsit amb una abella al nas. [Hill to Die On](/ca/projects/hill-to-die-on) tracta de dos països que s'empenyen a través d'una frontera en una muntanya, i [Eschaton](/ca/projects/eschaton) és el joc de tennis de *La broma infinita*.

Els primers commits són del 23, el 23, el 24 i el 29 de desembre. La nit de Cap d'Any ja es podia jugar a tots al navegador.

La major part del codi la van escriure agents de programació, com en els meus altres projectes. Jo dic què vull, jugo al que em tornen i dic què està malament. Aquest article surt de les notes i els commits d'aquella setmana.

## Com estan fets

Tots quatre fan servir TypeScript, Three.js i Vite. Funcionen en una pestanya del navegador, així que per provar una versió nova obro un enllaç.

També guarden les regles del joc en codi que no sap res dels gràfics. Una partida es pot jugar sense dibuixar res, i per això un script en pot jugar moltes en poc temps. Els bots de Glorious Intersection passen per tots els torns en uns dos segons. Hill to Die On té una ordre que juga 40 partides entre dues estratègies i diu qui ha guanyat. A Eschaton, una prova juga 25 partides senceres, comprova que cadascuna té un guanyador i després en repeteix una des de la seva llavor per veure que res no ha canviat.

## Els primers dies

El primer commit de Glorious Intersection té un torn, un minut de silenci i l'abella. Al final del dia tenia deu torns, una família, les notícies i un escriptori.

Hill to Die On va començar com un document. Després de veure la primera versió, les meves notes diuen: «Content de moment, però continua construint. El prototip encara és força verd». També volia armes i diferents tipus de soldats, perquè fins llavors la gent només es podia empènyer. Totes dues coses eren al joc aquell mateix dia, juntament amb ponis, quatre generals controlats per l'ordinador i un segon mapa.

## El que van trobar els bots

Sobretot van trobar maneres avorrides de guanyar.

A Hill to Die On les teves esquadres es poden atrinxerar i esperar que l'altre bàndol es cansi. Un bot que feia això va guanyar el mateix bot sense l'espera per 29 a 0. Ara els sacs de grava que es llancen fan el doble de dany a les esquadres atrinxerades, i la mateixa comparació acaba 27 a 28.

Un altre bot no empenyia mai ningú. Enviava tothom a caminar fins a un punt darrere de l'altre bàndol, i la frontera es movia amb els pocs que hi passaven. Així va guanyar el millor general per 19 a 12. Ara, a prop de l'altre bàndol, els pals de la frontera només es mouen per a qui empeny o aguanta al seu lloc. El mateix truc perd 2 a 18.

També van mostrar que un país guanyava més sovint que l'altre. Quan dos combatents eren al mateix lloc, un d'ells s'apartava sempre cap a l'esquerra de l'esquadra. Per a un país això era costa amunt, i per a l'altre costa avall. Després de l'arranjament, la millor estratègia va jugar contra si mateixa 1.600 vegades, i els dos bàndols van guanyar 755 i 768.

## El que se'ls va escapar

L'orquestra de Glorious Intersection va estar muda els dos primers dies. La música estava escrita i el codi també, però pels altaveus no sortia res, i totes les proves passaven. Ara hi ha una comprovació per a això. Una cosa semblant va passar amb el so de Check 1, 2, i ho vaig explicar [en un article anterior](/ca/blog/check-1-2-a-game-you-play-by-ear).

Un bot tampoc no pot dir si un joc és bo. Les notes de Hill to Die On tenen una llista de coses que ningú ha comprovat. Els acudits hi són, amb l'observació que encara no n'ha rigut ningú.

## El que em queda a mi

La llista de tasques de Glorious Intersection comença amb una secció que es diu «Needs Santtu» (necessita en Santtu). La nit de Cap d'Any hi havia 19 coses. He d'esbrinar si mantenir una salutació militar fa tensió o només cansa, quin torn és massa fàcil i si l'orquestra està massa alta. Els altres jocs també tenen llistes així.

Puc tenir quatre jocs en construcció alhora, però només puc jugar a un cada vegada. A [Path of Leash Resistance](/ca/projects/path-of-leash-resistance) tinc una regla per a això: quan hi ha vuit canvis esperant que els jugui, no hi entra res més que un jugador pugui notar. No tenia una regla així per començar jocs nous, i ara me n'esperen quatre.

Així que el pas següent és jugar-hi. Si vols ajudar, tots quatre són gratuïts i funcionen al navegador. M'agradaria saber sobretot si alguna cosa de Hill to Die On t'ha fet riure.
