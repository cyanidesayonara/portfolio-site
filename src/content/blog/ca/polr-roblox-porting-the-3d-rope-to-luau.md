---
title: "Portant una corretja 3D de Godot a Luau per a rondes festives de 12 jugadors a Roblox"
description: "Una prova tècnica per portar la corda Verlet 3D de Path of Leash Resistance 2 a Roblox: coincidir amb Godot dins de 0,05 mm, simular 12 parelles en 1,48 ms, comparar dos esquemes de xarxa a 200 ms de latència i fer funcionar Tag a Studio."
date: 2026-12-13
tags: [roblox, luau, physics, networking, polr-roblox, devlog]
project: path-of-leash-resistance
---

Mentre Path of Leash Resistance 2 se centra en una Barcelona en miniatura per a un jugador i cooperatiu local a Godot, la mecànica de la corretja no parava de suggerir un segon joc molt diferent: rondes multijugador ràpides en una plaça compacta amb una dotzena de parelles de gos i humà embullant-se, girant i perseguint-se alhora.

Roblox és un lloc obvi per posar a prova la idea, perquè l'emparellament, els comptes, la veu i el joc entre dispositius ja estan resolts. El repte és la física i la xarxa. Les restriccions de corda pròpies de Roblox no s'enrotllen als fanals amb fricció stick-slip, i un motor Verlet a 120 Hz ha de cabre dins d'un fotograma de servidor multijugador en directe sense semblar esponjós a 200 ms de latència.

Així que abans de comprometre'm amb un prototip, vaig fer una prova tècnica acotada en el temps en un repositori Luau separat amb portes clares d'endavant o aturar. La prova acaba de superar cada porta.

## Coincidir amb Godot dins de 0,05 mm

La primera porta era la fidelitat. En lloc de reescriure la corretja de manera aproximada per a Roblox, tota la simulació (corda 3D, parella de gos i humà, estira-i-arronsa, gir i mapes de plaça carregats de dades) es va portar a Luau pur sota `src/sim/`, sense cap dependència del motor de Roblox perquè corri sense pantalla a Lune.

Per verificar el port, vam traçar una sessió de gir de 12 segons contra la simulació de Godot de PoLR 2. Al llarg de tota la traça, la corda en Luau es va mantenir dins de 0,05 mm de Godot, amb cada canvi d'estat del gir al mateix tick exacte. La bateria sense pantalla té ara 115 proves a Lune, més StyLua, selene i `luau-lsp analyze` executant-se a CI en cada pull request.

## Simular 12 parelles en 1,48 ms

La segona porta era el cost de servidor. Un fotograma de servidor a 60 Hz dura 16,67 ms, i la simulació havia de quedar còmodament dins del 5 al 15% d'aquest pressupost fins i tot amb el màxim de jugadors.

Executar el benchmark de parelles completes (gos, humà, corretja 3D, estira-i-arronsa, gir i límit d'estirament a 120 Hz, és a dir dos passos per fotograma de 60 Hz) a la plaça de caixes grises va donar:

- **4 parelles:** 0,50 ms per fotograma de 60 Hz (3,0%)
- **6 parelles:** 0,73 ms (4,4%)
- **8 parelles:** 0,96 ms (5,8%)
- **12 parelles:** 1,48 ms (8,9%)

El servidor en directe de Roblox Studio va igualar la velocitat de Lune (de 0,050 a 0,063 ms per pas de corda contra 0,0625 ms a Lune) i va sostenir 120 Hz amb netedat després de l'escalfament (610 passos en 5 segons contra 600 esperats).

## Comparar dos esquemes de xarxa a 200 ms de latència

Un motor ràpid no serveix de res si la corretja fa efecte goma en una connexió real. Vam construir les dues arquitectures candidates darrere d'un sol atribut per poder-les provar una darrere l'altra a Studio amb 200 ms de latència d'anada i tornada simulada:

- **Esquema A (servidor autoritatiu, predicció en client):** El servidor simula totes les parelles a 120 Hz i els clients prediuen el seu propi gos i repeteixen uns 24 ticks quan hi ha correccions. La sensació en solitari va aguantar bé a 200 ms i els contactes entre parelles són autoritatius en un sol món, però l'amplada de banda sense comprimir va arribar a 39,6 KB/s de baixada per només dues parelles (~1 KB per parella a 20 Hz), cosa que superaria la guia de 50 KB/s de Roblox a quatre parelles sense compressió delta.
- **Esquema B (el client governa la seva parella, el servidor valida):** Cada client simula el seu gos, humà i corretja en local i envia postures al servidor, que comprova límits de velocitat (màx. 12 m/s), temps i abast de corretja. La correcció del gos propi és de 0 m per construcció a qualsevol latència, el cost de simulació del servidor baixa a només validació i l'amplada de banda és aproximadament un terç de l'Esquema A (6,7 KB/s de pujada, 13,7 KB/s de baixada per a dues parelles, ~347 bytes per parella).

Tots dos esquemes van passar tots els punts de la targeta de sensacions a Studio amb 200 ms de latència. Per al prototip de quatre setmanes, va guanyar l'**Esquema B**: zero efecte goma en local, marge per a 6 a 8 parelles sense escriure primer compressió delta, i les rondes festives casuals poden conviure amb confiança acotada en el client. L'Esquema A es queda al repositori per més endavant, per si objectes físics compartits com una pilota de futbol o nusos de dues cordes necessiten autoritat de servidor.

## Primera ronda en marxa i què van trobar les proves de resistència

Amb l'Esquema B a lloc, la primera ronda festiva ja es pot jugar a Studio: **Tag** (el toca-toca). Una parella porta el mocador i persegueix les altres; pots marcar un toc directe o fer un toc d'enrotllament al voltant de l'humà d'un altre jugador per punts extra, amb 3 segons sense retorn immediat, marcador i un bordar amb temps de recàrrega que atura els humans propers un segon.

També vam portar les eines d'estrès automàtiques de PoLR 2: un corredor de proves de resistència sense pantalla, un laboratori de corretja i un ajudant d'una sola ordre que recorre la targeta de sensacions d'una pull request a Studio. La primera prova llarga (140 execucions de 120 segons cadascuna) va caçar quatre errors reals, incloent una entrada `-0` que trencava el determinisme de les repeticions, un lliscament del límit d'estirament durant un gir clavat i un humà llançat que travessava un sòlid. Els quatre ja estan arreglats i coberts per proves.

## Què ve ara

Amb la prova marcada com a Endavant, el prototip de **Leash Fiesta** està acotat a quatre setmanes: comprovar que Tag és divertit amb dos jugadors, afegir una segona ronda (**Fetch Frenzy**, desenterrar ossos i pilotes per portar-los al teu humà perquè el vestíbul funcioni d'1 a 8 jugadors), muntar una rotació de rondes de 3 minuts amb entrada instantània a mitja ronda i veure si el bucle de joc festiu s'aguanta. La simulació en Luau i les proves són a [GitHub](https://github.com/cyanidesayonara/polr-roblox).
