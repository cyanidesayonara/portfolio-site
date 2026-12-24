---
title: "Construint PoLR 2, part 3: una càmera capaç de llegir una corda"
description: "Fer voltes a un fanal va arribar a fer girar la càmera 794 graus en vuit segons. Com la càmera de seguiment va aprendre a deixar en pau el jugador, les proves que la mantenen tranquil·la i en què continuava fallant."
date: 2026-12-24
tags: [godot, polr-2, threejs, camera, testing, devlog]
project: path-of-leash-resistance-2
---

La [part 2](/ca/blog/building-polr-2-giving-the-rope-height) acabava amb la promesa d'explicar com es converteixen unes caixes grises en Gràcia. Aquella entrada encara ha d'arribar. La càmera va primer, perquè decideix si es veu tota la resta de l'escena, i perquè una càmera que es porta malament pot espatllar fins i tot un joc que per la resta és bo.

El primer Path of Leash Resistance es veu just des de dalt i no té mai aquest problema. En 3D, el joc de la corretja demana a la càmera una cosa incòmoda. La seva millor jugada és córrer en cercles al voltant d'un pal, i el jugador ha de veure per quin costat del pal passa la corda i quantes voltes ha fet.

## 794 graus

Una càmera de seguiment normal va girant fins que queda darrere del personatge. Això feia la primera versió del [passeig 3D](/ca/walk), i la trobada amb el fanal va anar malament. La Millie corre en cercle, la càmera gira per posar-se-li al darrere i llavors "esquerra" apunta a un altre lloc, perquè els controls són relatius a la càmera. Així que ella es corba, i la càmera torna a girar. Vuit segons fent voltes a un pal van girar la vista 794 graus, més de dues voltes completes.

Tres regles ho van baixar a 39:

- **Recentrar només quan corre allunyant-se de la càmera.** L'estirada és màxima just de cara i s'esvaeix fins a desaparèixer a 75 graus a cada costat.
- **No recentrar mai durant un gir.** Quan l'humà surt volant al voltant d'un pal, la vista es queda quieta.
- **Mantenir els controls mentre es manté una direcció.** Si la càmera gira mentre prems esquerra, l'esquerra continua on era fins que deixes anar la tecla.

## Posar-ho per escrit com a proves

La seqüela va partir d'aquestes regles, i la seva càmera té una especificació escrita pròpia. L'objectiu que l'encapçala és que ningú es fixi en la càmera, perquè els jugadors gairebé només s'hi fixen quan falla.

"Que se senti tranquil·la" és difícil de provar, així que l'especificació ho converteix en coses que una màquina pot mesurar en una partida guionitzada i sense pantalla:

- Fer cinc voltes a un pal: menys de 90 graus de gir automàtic en total.
- Fer girar l'humà i deixar-lo anar: cap gir de càmera mentre fa voltes, i l'humà llançat és en pantalla en menys de mig segon.
- Tombar les cantonades d'un carrer de sis metres: el gos no queda mai amagat més d'un quart de segon.
- Un patinet arriba per darrere a sis metres per segon: és en pantalla almenys 1,5 segons abans d'atrapar-te.

El joc aleatori va trobar el que la llista havia passat per alt. En una partida la càmera va perdre de vista el gos durant 1,8 segons perquè un piló que tenia al costat l'havia fet acostar massa. Ara passa per sobre de qualsevol cosa prou baixa per veure-hi més enllà, i aquell piló té la seva pròpia prova.

## L'altra càmera

Hi havia una segona candidata, molt diferent de la primera: càmeres fixes muntades al voltant de la plaça, com càmeres de vigilància, que giren i fan zoom mentre el joc tria quina mostra.

El risc és en el tall. Si canvies de càmera amb la corretja a mig enrotllar en un pal, de cop les tecles porten el gos cap a l'altra banda. Per això un tall ha d'esperar que no hi hagi res enrotllat ni girant, la vista nova ha de ser clarament millor que l'anterior, i la direcció que mantens premuda conserva el rumb en passar d'una càmera a l'altra.

Vaig triar la càmera de seguiment per jugar. Les fixes es van construir igualment, com un mode en una tecla, per poder-les comparar jugant i no discutint.

## Mana la imatge

Un error va venir de tenir més d'una vista. La seqüela permet allunyar-se del carrer fins a veure tot el barri mentre el joc continua per sota. La primera vegada que ho vaig provar, les tecles encara obeïen la càmera del carrer, que anava girant sense que es veiés. Amunt al teclat no era amunt a la pantalla.

La regla des d'aleshores és curta: amunt és cap on apunta la imatge que estàs mirant. Ara una comprovació rebutja qualsevol codi del joc o dels menús que llegeixi pel seu compte l'angle d'una càmera i se salti aquesta regla.

## Massa tranquil·la

Els números eren bons i la càmera encara tenia un problema, que vaig trobar jugant al passeig. S'havia tornat tan prudent a l'hora de girar que sovint no girava. Si deixaves la platja i anaves cap al centre, continuaves veient el carrer de costat, o la Millie de cara. Era fàcil passar per alt el pas subterrani que porta al centre si no obries el mapa.

Les proves no ho podien detectar, perquè eren elles les que ho demanaven. Una exigia que, quan la Millie corre de costat, la vista no es mogués gens.

Així que ara la càmera del passeig mira quanta estona fa que ella va en una direcció. Un pas lateral ràpid continua sense moure la vista. Després de més o menys un quart de segon caminant de costat sense parar, o una mica més de mig segon caminant cap a la càmera, aquesta gira fins a posar-se-li al darrere. Els controls mantinguts són el que ho fa segur: ella continua caminant en línia recta mentre la vista l'atrapa. Ara hi ha proves per a les dues meitats, la de quedar-se quieta i la de girar.

L'altra meitat de la correcció va ser deixar d'endevinar. Pots girar, inclinar i acostar la càmera tu mateix amb el ratolí, el dit, un comandament o el teclat, i quan la deixes anar s'espera uns segons abans de tornar a ajudar.

Pots provar aquesta versió al [passeig](/ca/walk), que funciona al navegador. Busca un fanal i fes-hi unes quantes voltes. Si no et fixes en la càmera, és que funciona.

La propera vegada: Gràcia, ara sí.
