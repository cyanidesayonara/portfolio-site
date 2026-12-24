---
title: Eat Prey Nap
tagline: Un joc gratuït de tauleta per a gats, abans Trivial Purrsuit. El jugador és el gat.
summary: Un joc per a tauleta en Godot 4.7 dissenyat segons com veuen i cacen de debò els gats, amb ratolí, insecte, peix, mode mixt i sessions completes de caça, premi i migdiada.
kind: Game
stack: [Godot 4.7, GDScript, Android, Web, Multitàctil, Art procedural]
years: "2025 fins avui"
cover: /img/projects/eat-prey-nap-cover.png
coverAlt: Un ratolí blau tinta traient el cap d'un cau cap a unes molles en un camp color palla a Eat Prey Nap
coverDark: false
links:
  - label: Web i joc al navegador
    href: https://cyanidesayonara.github.io/eat-prey-nap/
  - label: Juga al navegador
    href: https://cyanidesayonara.github.io/eat-prey-nap/play/
  - label: Codi a GitHub
    href: https://github.com/cyanidesayonara/eat-prey-nap
  - label: Prototip Flutter (flutter-legacy)
    href: https://github.com/cyanidesayonara/eat-prey-nap/tree/flutter-legacy
  - label: Deixa una propina a Ko-fi
    href: https://ko-fi.com/santtunykanen
order: 8
color: leaf
---

Un joc gratuït de tauleta per a gats, abans **Trivial Purrsuit**. Va començar el 2025 com un prototip en Flutter (conservat amb l'etiqueta `flutter-legacy`) i s'ha refet des de zero amb **Godot 4.7** al voltant d'una regla clara: **el jugador és el gat**. Si una decisió agrada als humans però no als gats, guanya el gat.

Hi pots [jugar al navegador](https://cyanidesayonara.github.io/eat-prey-nap/play/) o executar-lo en PC i Android. Ja inclou ratolí, insecte, peix, un mode mixt de tots tres i sessions completes de **caça -> premi -> migdiada**. Encara no és a cap botiga i no té anuncis, comptes, compres ni permís d'internet.

## Dissenyat per a com veuen i cacen els gats

En lloc de fer rebotar sprites llampants damunt un fons negre, el joc recull allò que funciona en la caça real: una superfície tranquil·la i llisa, uns quants amagatalls fixos on el gat pugui aguaitar i llargues pauses seguides de ràfegues sobtades de moviment.

- **Tres preses i mode mixt:** el ratolí s'amaga sota caus, ensenya les orelles, ensuma, es queda glaçat i fuig corrents; l'insecte surt de sota fulles en curses rectes, s'atura en sec i es fa el mort si gairebé el toquen; el peix llisca entre nenúfars, s'enfonsa i s'esvaeix.
- **Paletes dicromàtiques i mida real en mil·límetres:** els gats distingeixen primer el contrast de brillantor i després el blau respecte al groc. Porta tres paletes d'alt contrast (palla amb blau tinta, blau tinta amb groc pàl·lid i gris mitjà amb gairebé negre) i tres mides calibrables amb un regle de 50 mm a la pantalla inicial perquè les dimensions físiques siguin exactes a cada tauleta.
- **Dificultat adaptativa i atreviment:** la probabilitat de captura tendeix a una de cada tres bones temptatives (garantint la captura després de cinc intents fallits seguits perquè el gat no es frustri), mentre que una presa ignorada es torna més agosarada i s'allunya més.
- **Sessions de caça, premi i migdiada:** tria la durada a la pantalla inicial (o fes servir el mode sense final o només observació), acaba amb una captura i un avís per donar-li un premi real, i passa a una pantalla atenuada de repòs.
- **Multitàctil i sortida a prova de potes:** cada dit o pota actua de manera independent, els coixinets recolzats s'ignoren, Android fixa la pantalla automàticament (opcional), al navegador va a pantalla completa i sortir-ne demana mantenir premudes dues cantonades oposades durant dos segons.

<div class="gallery">

![Escarabat blau tinta sortint de sota unes fulles sobre fons color palla](/img/projects/eat-prey-nap-bug.png)
![Peix blau tinta lliscant entre nenúfars](/img/projects/eat-prey-nap-fish.png)
![Paleta nocturna blau tinta amb ratolí groc pàl·lid](/img/projects/eat-prey-nap-night.png)
![Pantalla inicial amb selector de paleta, mides i regle de calibratge de 50 mm](/img/projects/eat-prey-nap-start.png)

</div>
