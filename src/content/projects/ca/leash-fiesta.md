---
title: Leash Fiesta
tagline: Un joc multijugador de festa en 3D a Roblox amb físiques reals de corda. Rondes curtes per a 2 a 8 parelles de gos i humà.
summary: Un spin-off de Path of Leash Resistance fet en Luau per a Roblox, que porta les físiques de corda 3D a set minijocs de tres a cinc minuts en una plaça de Barcelona.
kind: Game
stack: [Roblox, Luau, Física Verlet de corda 3D, Multijugador, Rojo]
years: "2026"
cover: /img/projects/leash-fiesta-whirl.jpg
coverAlt: Un gos de blocs enrotllant una corretja vermella al voltant d'un fanal verd i enlairant el seu humà distret amb el mòbil en una plaça de Barcelona a Leash Fiesta
coverDark: false
links:
  - label: Web del joc
    href: https://cyanidesayonara.github.io/polr-roblox/
  - label: Codi a GitHub
    href: https://github.com/cyanidesayonara/polr-roblox
  - label: Portar la corda 3D a Luau
    href: https://santtu.fyi/ca/blog/polr-roblox-porting-the-3d-rope-to-luau/
  - label: Deixa una propina a Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 5
color: turquoise
---

Un spin-off multijugador de festa de [Path of Leash Resistance](/ca/projects/path-of-leash-resistance), construït a partir de l'especificació de corda 3D de [Path of Leash Resistance 2](/ca/projects/path-of-leash-resistance-2) per a Roblox.

Entre dues i vuit parelles de gos i humà comparteixen una plaça assolellada de Barcelona en rondes curtes de tres a cinc minuts, jugades amb una palanca i dos botons: **Plantar-se** i **Bordar**.

## Set rondes de festa

Tots set minijocs corren a la mateixa plaça amb bots que omplen els llocs buits, nou races de gos jugables, objectius desats i controls adaptats a mòbil:

- **Fetch frenzy:** desenterra ossos i pilotes perdudes, arrossega pals grossos esquivant fanals i porta'ls als peus del teu humà.
- **Tocar i parar (Tag):** toca un altre gos o envolta del tot el seu humà amb la corretja per guanyar punts extra; bordar quan pares atura breument els humans propers.
- **Embolic:** creua corretges amb altres parelles i llança humans a la zona d'esquitxos de la font.
- **Futbol a la plaça:** dos equips, una pilota gegant i dues porteries.
- **La volta:** una cursa al voltant de la plaça mentre altres gossos t'enganxen als fanals.
- **Pica paret:** porta el teu humà fins a la paret i borda-li per frenar-lo abans que la iaia es giri.
- **Tió de Nadal:** borda al costat del tió perquè canti i porta al teu humà els regals que deixa caure.

<div class="gallery">

![Parelles creuant corretges per la plaça a Leash Fiesta](/img/projects/leash-fiesta-cross.jpg)
![Races de gos jugables a Leash Fiesta](/img/projects/leash-fiesta-dogs.jpg)

</div>

## Sota el capó

Tota la simulació de corda i de partida viu en Luau estricte pur (`src/sim/`) sense globals de Roblox, provada sense interfície contra un entorn simulat de Roblox abans de córrer a Studio. Més detalls a [Portar la corda 3D a Luau](/ca/blog/polr-roblox-porting-the-3d-rope-to-luau).
