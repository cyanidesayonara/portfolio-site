---
title: "Making a playable Eschaton"
description: "Eschaton is the nuclear war game that tennis kids play in Infinite Jest. These are the rules I kept from the book, the ones I had to invent and how the scoring works."
date: 2027-01-01
tags: [games, game-design, threejs, typescript]
project: eschaton
cover: /img/projects/eschaton-cover.jpg
coverAlt: Cartoon tennis academy kids on a blue court in the snow, with shirts, socks and shoes laid out as targets, a ball in the air and four spectators in the pavilion, in Eschaton
draft: true
---

There is a long scene in David Foster Wallace's *Infinite Jest* where the kids of a tennis academy play a game called Eschaton. The tennis courts are a map of the world, and clothes laid out on them are the targets. Old, dead tennis balls are five-megaton warheads, which the kids lob at each other's shirts and shoes while a boy with a computer on a cart keeps track of the damage. On this particular 8 November it snows, they start to argue about whether the snow counts, one of them hits another in the head on purpose and the game ends in a brawl.

I made [a small strategy game](/projects/eschaton) out of that afternoon. It runs in the browser, and it is an unofficial, non-commercial tribute.

## What the book gives you

The lobs, the clothes and the shoes that stand for submarines are all from the book, and so are several of the kids.

So is the scoring. You win by having the best ratio of damage done to damage taken, so it is no use flattening everybody if they flatten you back.

The first version of my game didn't do this. It used ordinary points: some for the damage you did, minus a smaller number for the damage you took. Two players who kept hitting each other both went up, and there was no reason ever to stop.

The ratio fixed that, but it needed a small adjustment. If you hit somebody before anyone has hit you, you end up dividing by zero. The game adds 220 to both numbers first:

```ts
const score = 100 * (dealt + 220) / (suffered + 220);
```

Everyone starts at 100. If the first hit of the match does 100 damage, the one who threw it goes to 145 and the one who was hit drops to 69. That is a good start but you can come back from it. The warheads also begin at half strength and get stronger over the rounds, so nobody is out of the game after the first salvo.

## What I had to invent

The eight rounds are mine, and so is the limit on how many balls each side can launch in one of them.

The arguing needed rules of its own. In the scene it just happens, but in a game you have to be able to do it. There are eight kinds of dispute. One is the argument about snow. Others are about a ball that lands just short of a shoe, a target that the wind has moved and a player who steps over the baseline while launching.

You can only file a dispute if something in the last round gives you a reason to. Stepping over the line happens if you launch at 92 percent power or more, so a full-power lob can be taken away from you afterward. If the ruling goes against a hit, the damage is undone and the score is worked out again.

You get two disputes in a match. Each one also raises the Tilt meter, which shows how close everybody is to losing it. Damage raises it too.

## The brawl

When Tilt reaches 100 percent, the rules stop and everyone throws the rest of the balls at everyone else for twenty seconds. That is how the scene ends, so the game has to be able to end that way too.

If the brawl decided the match, the rounds before it wouldn't matter. Hits in the brawl are therefore added to the score you already have. In the book nobody is counting at that point.

## Keeping the two apart

Someone who plays this without having read the book could easily think that Tilt meters and launch limits are in it. There is a bulletin board in the game that lists what comes from the book and what was made up. All the dialogue is on the second list, since it was written for the game.

I have a third list in the repository, for details that were checked only against summaries and character guides and not against the novel itself. I'm not sure what the socks are supposed to stand for, for example. I also have four courts, and one fan page says there were six. If you know, please tell me.

You can [play it here](https://cyanidesayonara.github.io/eschaton-interdependence-day/).
