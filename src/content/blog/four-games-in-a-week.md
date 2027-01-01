---
title: "Four games in a week, and the queue is me"
description: "Four of my browser games have their first commit in the same seven days of December. The rules, the tests and the first playable version came fast. Finding out if any of it is funny did not."
date: 2027-01-01
tags: [games, prototyping, testing, agents, threejs]
cover: /img/projects/hill-to-die-on-cover.jpg
coverAlt: Two crowds in teal and purple shoving each other across a border on a rocky mountain in Hill to Die On
draft: true
---

Four of my games have their first commit in the same seven days. [Check 1, 2](/projects/check-1-2) and [Glorious Intersection](/projects/glorious-intersection) on December 23, [Hill to Die On](/projects/hill-to-die-on) on December 24 and [Eschaton](/projects/eschaton) on December 29. By New Year's Eve all four could be played in the browser, after 137 commits between them.

One of them is about fixing a concert by ear, one about holding still while a bee walks on your nose, one about shoving people over a border and one about tennis balls as nuclear warheads. I didn't type most of the code. Coding agents did, working from what I asked for and what I said after playing.

So what does a prototype cost now? Less than I expected in some places, and exactly as much as before in one.

## The same recipe four times

The games have little in common on screen, but they are built alike:

- **TypeScript, Three.js and Vite**, so a playtest is a link that opens in seconds.
- **The rules know nothing about the pictures.** A match or a shift runs without a screen, so a script can play it from start to end.
- **Scripted players before human ones.** They play in the tests, and they play a lot.

The second point is the one that pays. Every shift of Glorious Intersection can be played by bots in about two seconds. Hill to Die On counts who beats whom over hundreds of matches. In Eschaton a test plays 25 whole matches, checks that every one has a winner and that the same seed gives the same match again.

## What one day buys

The first commit of Glorious Intersection was one shift, a minute of silence and a bee. By the end of the same day there were ten shifts, a family, the news and a desk.

Hill to Die On began its first day as a plan and ended it with a mountain, six kinds of squad, ponies, four computer generals and a second map.

That used to be the slow part: getting far enough to see if there is a game in there at all. What I said about the first version was "Happy so far, but keep building. The proto is still pretty dang rough." The next one was there to look at the same day.

## What the scripts were good at

Scripts are good at finding the cheap way to win. In Hill to Die On, digging in until the other side was tired beat the same plan without the waiting by 29 matches to 0. Nobody would have called that fun. Now the gravel sacks hit whoever has dug in twice as hard, and it is 27 to 28.

Another script never pushed anybody. It sent everyone for a walk to a spot behind the other side, and that beat the best general 19 to 12. That trick now loses 2 to 18.

They also care about fairness more than I would have the patience for. One side used to win more often because, when two fighters stood in the same spot, one of them always stepped to the squad's left. Left is uphill for one country and downhill for the other.

## What they did not notice

The State Orchestra in Glorious Intersection was silent for its first two days. It had been written, it was supposed to play, and every shift passed its tests without a note. There is now a check that listens.

Check 1, 2 had two problems of the same kind, and [they got a post of their own](/blog/check-1-2-a-game-you-play-by-ear).

And then there are the questions that no check can take over. The notes for Hill to Die On have a section called "Not checked", and one line in it says:

> **The jokes.** Nobody has laughed at them yet.

It is a comedy.

## The queue

The backlog of Glorious Intersection starts with a section called "Needs Santtu". On New Year's Eve it had 19 items. Is holding the salute tense or tiring? Which shift is too easy? Is the orchestra funny, or too loud? Hill to Die On asks which scene was funny and which one I wanted to skip.

All of these are good questions, and none of them can be handed out. Somebody has to sit down, play and say what it felt like. In that week the building ran in parallel in several games. The playing didn't, because there is one of me.

I knew this already. [Path of Leash Resistance](/projects/path-of-leash-resistance) has a hard limit for it: when eight changes wait for me to play them, nothing else that a player would notice may go in. Four new games at once walked straight around that rule.

## What is cheap and what isn't

A first version, a second map, a fairness test over a thousand matches: cheap. Throwing an idea away after a day, because it only cost a day: also cheap, and maybe the best part.

Knowing if it is worth a second week costs what it always did. All four still wait for a proper playtest, and I can't tell you yet which one gets that second week. You could help with that. They are all free to play in the browser, and if you laugh at anything in Hill to Die On, that is one item off the list.
