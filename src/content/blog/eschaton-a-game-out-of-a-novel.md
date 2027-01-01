---
title: "Eschaton: turning a game that goes wrong in a novel into one you can play"
description: "In Infinite Jest, tennis kids play nuclear war until it falls apart. Making that playable meant inventing rules the book doesn't need, and writing down which ones."
date: 2027-01-01
tags: [games, game-design, threejs, typescript]
project: eschaton
cover: /img/projects/eschaton-cover.jpg
coverAlt: Cartoon tennis academy kids on a blue court in the snow, with shirts, socks and shoes laid out as targets, a ball in the air and four spectators in the pavilion, in Eschaton
draft: true
---

In David Foster Wallace's *Infinite Jest*, the kids of a tennis academy play a game called Eschaton. The courts are a map of the world. Clothes laid out on them are what you can hit. Dead tennis balls are five-megaton warheads, and you deliver them with a lob. A boy with a computer on a cart works out who has destroyed how much of whom.

On one 8 November it starts to snow, the players argue about what the snow means, somebody gets hit in the head on purpose and it all comes apart.

[Eschaton: Interdependence Day](/projects/eschaton) is that afternoon as a small strategy game for the browser. It is an unofficial, non-commercial tribute, and this is what it took to get from one to the other.

## A novel doesn't need a rulebook

A scene only has to convince you that the kids know the rules. A game has to have them.

Some things the book hands over ready to use: the lobs, the clothes, the shoes for submarines and above all the scoring. The winner is not whoever does the most damage, but whoever has the best ratio of damage done to damage taken.

Most of the rest had to be made up. How many rounds? Eight. How many balls may you launch in one? It depends on who you are. What happens when you hit a sock that the wind has moved? That one became an argument, and arguments became a part of the game.

## The ratio is the whole strategy

The first version got this wrong. It gave points for the damage you did and took fewer away for the damage you suffered. Two players who traded blow for blow both went up, which is the opposite of deterrence.

With a ratio, every ball you throw at somebody is also a reason for them to throw one back. Hiding in a corner is no strategy either, because then you stay at the score you started with.

A pure ratio has a problem of its own, though. Hit somebody before anyone has hit you, and you are dividing by zero. So both sides of the division get a constant of 220 added, and everyone starts at a score of 100:

```ts
const ratio = (dealt + 220) / (suffered + 220);
```

Land a hit worth 100 as the first of the match and you go to 145, while the victim drops to 69. That is a good start, and it is not the end of the match. For the same reason the warheads start at half strength and grow from round to round.

## Arguing is a move

What makes the scene more than a war game is that everybody is a child with an opinion about the rules. Does snow on the court count as snow on the world? That argument is from the book, and it became a card in the game.

There are eight such disputes. A ball that stops just short of a shoe: direct hit or not? Did you step over the baseline when you launched? Is a player who was hit in the coat part of their country?

Three decisions made them work:

- **You need grounds.** A foot fault can be called only if somebody made one in the last round. At 92 percent power or more you step over the line, so a full-strength lob is a risk in two ways.
- **A ruling changes the books.** If a hit is struck from the record, the damage comes back, and so does everything that followed from it in the score.
- **Every argument costs the table.** Each dispute raises a meter called Tilt, and it also rises with the damage. You can file two in a match.

So you can win a round by being right about the rules, and by being right you bring the end closer for everybody.

## It has to go wrong

At a hundred percent Tilt the match falls apart into twenty seconds of everyone throwing the remaining balls at everyone else. Without that it would not be this scene.

It is also a bad way to end a strategy game, if the last twenty seconds decide everything. The hits in the brawl are therefore added to the score and don't replace it. Someone who played seven careful rounds goes into the chaos with a lead and usually has something to lose.

In the book it is just a brawl. Nobody keeps score.

## Writing down what I made up

A tribute can mislead people without meaning to. Someone who plays this first might think that the book has Tilt meters and eight rounds.

So there is a bulletin board in the game with two lists: what comes from the book, and what was invented for the game. The second list has everything anyone says in it, because the dialogue was written for the game and none of it is the novel's. It also admits that in the book no coach comes to shut it down.

There is a third list, in the repository, for what still has to be checked against the novel itself and not against summaries and character guides. What exactly the socks stand for is on it. So is the number of courts. I have four, and one fan page says six.

If you know the answer, I would like to hear it. If you would rather argue about it, [the game](https://cyanidesayonara.github.io/eschaton-interdependence-day/) lets you do that twice a match.
