---
title: "El jugador és el gat: refer Eat Prey Nap segons com veuen i cacen els gats"
description: Com refer un prototip de joc per a gats en Flutter des de zero amb Godot 4.7 va implicar simular en mil·límetres físics, validar paletes dicromàtiques a CI, ignorar potes recolzades i tancar cada cacera amb un premi.
date: 2026-12-24
tags: [godot, gdscript, android, game-design, audio]
project: eat-prey-nap
cover: /img/projects/eat-prey-nap-cover.png
coverAlt: Un ratolí blau tinta traient el cap des d'un monticle cap a les molles sobre un fons palla a Eat Prey Nap
draft: true
---

El 2025 vaig fer un petit joc de tauleta per a gats en Flutter anomenat Trivial Purrsuit. Funcionava prou bé com a prototip, i aquella primera versió encara es guarda sota l'etiqueta `flutter-legacy`, però veure gats reals reaccionar davant la pantalla va deixar al descobert un error de base: gairebé tots els jocs per a gats de les botigues estan pensats per a l'humà que els descarrega. Fan rebotar bestioles de neó sense parar sobre un fons negre i tracten el gat com un jugador de recreativa distret.

Quan vaig refer el projecte des de zero amb Godot 4.7 com a [Eat Prey Nap](/ca/projects/eat-prey-nap), vaig escriure una sola norma a dalt de tot de `PROJECT.md`: **el jugador és el gat**. Si una decisió agrada als humans però no als gats, guanya el gat.

## Dissenyar per a la vista del gat i comprovar-ho a CI

El que de debò manté l'atenció d'un gat s'assembla més a un forat de ratolí real que a una pantalla arcade: una superfície llisa i tranquil·la on no es mou res més, uns quants amagatalls fixos que el gat pugui vigilar i estones llargues de quietud trencades per arrencades sobtades.

El color també funciona diferent per a ells. Primer mana el contrast de brillantor, i després el blau davant del groc. El punt neutre d'un gat volta els 505 nm, de manera que el verd blavós s'aplana en gris i els avisos en vermell i verd gairebé no fan feina. Res de flaixos, ni textures carregades al terra, ni accents turquesa: siluetes clares amb orelles grans i una cua fàcil de seguir.

En lloc de revisar aquestes regles a ull una vegada i esperar que els canvis futurs les respectin, `tests/test_palette.gd` comprova les tres paletes (palla amb blau tinta, blau tinta amb groc pàl·lid i gris mitjà amb gairebé negre) tant per luminància diürna com per luminància de bastons a cada execució de CI:

- El contrast de la presa respecte del terra ha de ser de `6.0` o superior.
- La vora subtil del terra es manté per sota d'`1.35`.
- Els monticles, les boques d'amagatall i les molles queden per sota de la meitat del contrast de la presa perquè el fons no competeixi mai amb l'objectiu.
- Qualsevol color que entri en les bandes de verd blavós o vermell fa fallar la prova.

La mida física segueix el mateix criteri. Tota la simulació corre en **mil·límetres de pantalla real**, no en píxels (`src/screen.gd`). El cos de la presa sense cua fa 40 mm per defecte, amb opcions de 28 mm i 55 mm limitades al 30 % del costat curt de la pantalla. Com que Android només informa un tram de densitat i no el DPI exacte del panell, la pantalla inicial inclou un regle de calibratge de 50 mm per ajustar-lo un cop per tauleta. L'entrada passa de píxels a mil·límetres en entrar, i cada vista multiplica per `px_per_mm` dins `_draw()` en dibuixar, en comptes d'escalar un node de Godot, perquè el suavitzat d'un píxel no es torni borrós.

![Pantalla d'inici amb selector de paletes, mides de presa i regle de calibratge de 50 mm](/img/projects/eat-prey-nap-start.png)

## Tres preses, un cervell compartit i res de lliscar sense parar

Les tres preses comparteixen les reaccions a les potes, l'atreviment i la corba de captures a `src/sim/prey_brain.gd`, un mòdul pur sense nodes de Godot perquè tota la suite de proves corri sense interfície. Després cada animal aporta la seva màquina d'estats i el seu ritme:

- **Ratolí** (`mouse_brain.gd`): `hidden > tell > peek > sniff > creep > freeze > dart > hide`. Abans de cada guaitada surten les orelles o la cua, les pauses segueixen temps irregulars log-normals i picar el monticle on s'amaga fa que escapi per un altre.
- **Bèstia / escarabat** (`bug_brain.gd`): primer treuen el nas dues antenes sota les fulles, seguides de curses curtes en línia recta, frenades en sec i girs bruscos arran de vora. Un cop fallat de poc fa que es faci el mort, salti brunzint o fugi en ziga-zaga.
- **Peix** (`fish_brain.gd`): una ombra tènue i una ona avisen sota els nenúfars; cada cop de cua l'empeny mentre l'aigua el frena en girs corbs, i s'enfonsa i s'esvaeix abans de comptar com a amagat.
- **Mode mescla** (`mix.gd`): manté el terra tranquil i canvia la presa sota cobert perquè a la sortida següent pugui aparèixer un animal diferent.

![Escarabat blau tinta sortint de sota unes fulles sobre la paleta palla](/img/projects/eat-prey-nap-bug.png)

La caça real també té un arc que el fracàs constant trenca. A `src/sim/difficulty.gd`, només una pota que toca de debò la presa compta com a bon intent (els frecs no mouen la corba). La probabilitat arrenca prop d'una captura cada tres bons intents i tendeix a tornar-hi sobre una finestra de nou intents, accelerant una mica la presa si el gat ho caça tot i frenant-la si falla seguit. Després de cinc bons intents sense captura, el següent encert queda garantit perquè el gat no marxi frustrat. Si el gat ignora la pantalla una estona, l'atreviment puja i la presa s'allunya més de l'amagatall; qualsevol urpada la torna tímida de nou.

L'àudio manté la mateixa separació entre gat i humà. `src/audio/sfx.gd` sintetitza tots els sons en arrencar sense cap fitxer d'àudio (amb llavor `0xCA7`): frecs secs suaus, xiscles de ratolí entre 4 i 7 kHz, clics secs d'insecte i gotes d'aigua per al gat, més una campanada greu en do major (`523 / 659 / 784 Hz`) pensada perquè l'humà la senti des de l'altra banda de l'habitació quan toca donar un premi.

## Les potes no són dits

Les suposicions habituals d'una interfície tàctil cauen tan bon punt un gat trepitja el vidre. Els gats recolzen una pota a la tauleta mentre piquen amb l'altra, abaixen diversos coixinets alhora i arrosseguen la pota més enllà de les vores de la pantalla.

`src/input/paws.gd` processa els tocs en mil·límetres directament dins l'esdeveniment d'entrada, amb `Input.use_accumulated_input` i l'emulació ratolí/tàctil desactivades perquè res no esperi al fotograma següent ni es dispari dues vegades:

- Diversos coixinets que cauen dins d'un marge de 0.15 s i 40 mm compten com una sola urpada.
- Qualsevol contacte que es queda dins d'un radi de 4 mm durant 0.5 s passa a ser una **pota recolzada**: deixa d'activar reaccions i no bloqueja mai l'altra pota quan pica.
- Un moviment per sobre de 160 mm/s compta com a urpada; un lliscament més lent compta com a aguait, i fa que el ratolí quedi clavat en lloc de sortir disparat.

Mantenir el gat dins el joc demana la seva pròpia capa. El botó Enrere no fa res durant la partida perquè els gestos des de la vora passen tot sovint. A Android, `src/guard.gd` crida `startLockTask()` al fil d'interfície per fixar la pantalla sense demanar permisos extra, i la desfixa automàticament en sortir. Al navegador, `site/guard.js` activa pantalla completa i protegeix la pestanya. Per deixar la partida, l'humà manté premudes dues cantonades oposades de 20 mm durant dos segons.

## Caçar, menjar, migdiada

Una raó per la qual els punters làser frustren els gats és que la persecució no acaba mai amb una captura. `src/sim/session.gd` modela la sessió sencera (`prey > last > eat > nap > dark`) com una màquina d'estats pura:

1. **Prey:** una cacera de 3, 5 o 10 minuts (o mode lliure / només mirar).
2. **Last:** quan s'acaba el temps, l'última presa baixa el ritme i garanteix la captura al següent bon intent.
3. **Eat:** quan la presa torna a ser sota cobert (per no desaparèixer de cop al mig del terra), sona la campanada i la pantalla espera 45 segons recordant a l'humà que doni un premi real.
4. **Nap i dark:** la pantalla s'enfosqueix suaument durant 20 segons sense flaixos ni talls bruscos, i després deixa que la tauleta entri en repòs.

![Peix blau tinta lliscant entre nenúfars](/img/projects/eat-prey-nap-fish.png)

## En quin punt és

El ratolí va passar la primera prova real amb gats en una tauleta: alguns van aguaitar i llançar urpades prou estona com per tirar endavant el joc complet. Des d'aleshores s'hi han sumat l'escarabat, el peix, el mode mescla, la sessió completa de caçar-menjar-migdiada i una passada d'enduriment sense dispositiu (fitxers d'ajustos malmesos, repòs de la tauleta a mitja cacera, finestres de 200 px a 3000 px i deu hores simulades de joc sense creixement de memòria).

El pas següent és veure què fan els gats reals amb l'escarabat i el peix sobre una tauleta, mesurar en maquinari la taxa de refresc real i la pantalla fixada junt amb el repòs, triar un identificador de paquet definitiu per a Android i publicar-lo a itch.io i Google Play. Mentrestant, pots [provar la versió web al navegador](https://cyanidesayonara.github.io/eat-prey-nap/play/) o veure el [codi a GitHub](https://github.com/cyanidesayonara/eat-prey-nap).
