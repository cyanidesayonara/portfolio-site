---
title: "Vaig sortir a buscar una fàbrica de programari i en va sortir una llista de tasques"
description: Quatre jocs, diversos agents de programació i uns 15 minuts al dia per jugar al que fan. El que ha calgut perquè les mateixes regles valguin a tots.
date: 2026-12-22
tags: [ai, agents, workflow, tooling]
project: path-of-leash-resistance
---

Path of Leash Resistance va començar sent un joc en 2D. Ara són quatre: l'original, una seqüela en 3D feta amb Godot, un derivat per rondes per a Roblox que es diu Leash Fiesta i el passeig en 3D d'aquest web. Gairebé tot ho teclegen agents de programació, normalment un de diferent a cada repositori, i no parlen entre ells.

Havia estat llegint sobre arnesos de programació amb IA i fàbriques de programari, i sospitava que la majoria es redueixen a una carpeta de fitxers Markdown amb les preferències d'algú. Vaig preguntar a un dels meus agents si me n'havia de muntar una o si no havia entès res. La resposta va ser que tenia raó a mitges, i que la meitat equivocada era la interessant.

## Una regla en un fitxer és un suggeriment

Els jocs comparteixen una gossa, un logotip, una paleta i una veu, i aquelles regles vivien en un fitxer que es deia `SERIES.md`, copiat a cada repositori. En pocs dies les còpies ja no coincidien. El joc de Roblox encara tenia una descripció antiga de la Millie, i la gata Tofu ni hi sortia. A la branca principal de la seqüela no hi havia cap còpia.

Ningú es va saltar una regla expressament. Els fitxers, senzillament, no tenien manera d'adonar-se que s'havien quedat enrere.

Així que les còpies han desaparegut. Un únic repositori privat guarda ara les regles, el pla dels quatre jocs i una pàgina breu d'estat per a cadascun, i tots els jocs hi apunten. Això arregla les diferències entre còpies. No diu res de si algú fa cas del que hi posa.

## La meitat que no és Markdown

El que aguanta un projecte és la part que funciona quan un agent s'oblida de llegir. Ja en tenia força, d'això, sense posar-hi cap nom:

- En tres dels quatre repositoris, una comprovació rebutja els commits que atribueixen la feina a una eina.
- Un bot juga els 55 passeigs del joc original i avisa si algú es queda encallat dins d'alguna cosa sòlida.
- A la seqüela, cada pull request ha d'ensenyar l'especificació, les proves i la demostració, o explicar per què en falta alguna.

La peça nova és un script que llegeix els quatre repositoris. Comprova el que una màquina pot comprovar: si un joc encara apunta a les regles comunes, si s'hi ha tornat a colar una còpia, de qui són els commits, si el que em demanen que jugui porta instruccions.

La primera execució va trobar quatre pull requests obertes, en tres jocs, amb una descripció que esmentava l'eina que l'havia escrita. Això va contra una regla que tots tres jocs tenien per escrit. També va acusar un cinquè commit, i es va equivocar: el coautor que havia enxampat era jo.

## Les regles han de poder canviar

Canviar una regla en un lloc no canvia res als altres tres. Ara el fitxer de regles porta una data, i la pàgina d'estat de cada joc diu quina data segueix. Quan una regla canvia, els jocs que encara no han repassat el canvi surten a la llista fins que ho fan.

Tampoc no volia aplanar quatre jocs fins a deixar-los en un. Només unes poques regles són fixes per a tothom: qui decideix, com funcionen els commits i les pull requests, i què es queda en privat. La resta són valors per defecte. Si un joc té un motiu per fer alguna cosa a la seva manera, ho deixa escrit en una línia i llestos.

## Quinze minuts

El més útil de tot plegat és també el més senzill. Els agents produeixen canvis molt més de pressa del que jo els puc jugar, i per a això tinc uns 15 minuts al dia, a repartir entre quatre jocs. El dia que vaig escriure això, només la seqüela tenia deu pull requests obertes.

Una fàbrica que en fes més m'hauria empitjorat el problema. El que necessitava era saber quina obrir primer. Així que el mateix script escriu una llista: a què jugar ara, tant com càpiga en 15 minuts i començant pel més antic; què només necessita un sí o un no; i les poques preguntes que només puc respondre jo. El que està trencat o a mitges es queda amb els agents i fora de la meva llista.

## És un arnès?

Suposo que sí. És una mica de Markdown i un script d'unes 240 línies. Si et preguntes si en necessites un, aquestes són les dues preguntes que he acabat fent servir. Detecta alguna cosa que ha anat malament de debò? T'estalvia un temps que no tens? Si no fa ni una cosa ni l'altra, és un altre fitxer que un agent es pot saltar.
