---
title: "Four browser games in one week"
description: "In the last week of December, coding agents and I got four small browser games to a playable state. This is how they are built, what the bots found while playing them and what I still have to do myself."
date: 2027-01-01
tags: [games, prototyping, testing, agents, threejs]
cover: /img/projects/hill-to-die-on-cover.jpg
coverAlt: Two crowds in teal and purple shoving each other across a border on a rocky mountain in Hill to Die On
draft: true
---

I have four new games on this site. In [Check 1, 2](/projects/check-1-2) you are a roadie who fixes a concert by ear. In [Glorious Intersection](/projects/glorious-intersection) you direct traffic with a bee on your nose. [Hill to Die On](/projects/hill-to-die-on) is about two countries shoving each other over a border on a mountain, and [Eschaton](/projects/eschaton) is the tennis game from *Infinite Jest*.

Their first commits are from December 23, 23, 24 and 29. By New Year's Eve you could play all of them in a browser.

Most of the code was written by coding agents, as in my other projects. I say what I want, play what comes back and say what is wrong with it. This post is put together from the notes and commits of that week.

## How they are built

All four use TypeScript, Three.js and Vite. They run in a browser tab, so to try a new version I open a link.

They also keep the rules of the game in code that knows nothing about the graphics. A match can run without drawing anything, which means that a script can play a lot of them quickly. The bots in Glorious Intersection get through every shift in about two seconds. Hill to Die On has a command that plays 40 matches between two strategies and prints who won. In Eschaton a test plays 25 whole matches, checks that each one has a winner and then replays one of them from its seed to see that nothing has changed.

## The first days

The first commit of Glorious Intersection has one shift, a minute of silence and the bee. By the end of the day it had ten shifts, a family, the news and a desk.

Hill to Die On started as a document. After I had seen the first version, my notes say: "Happy so far, but keep building. The proto is still pretty dang rough." I also wanted weapons and different kinds of soldiers, because so far people could only push each other. Both were in the game the same day, along with ponies, four computer generals and a second map.

## What the bots found

Mostly they found dull ways to win.

In Hill to Die On your squads can dig in and wait for the other side to get tired. A bot that did this beat the same bot without the waiting 29 to 0. Squads that have dug in now take twice as much from the sacks of gravel that get thrown at them, and the same comparison ends 27 to 28.

Another bot never pushed anyone. It told everybody to walk to a spot behind the other side, and the border moved along with the few who got through. That beat the best general 19 to 12. Near the other side, border posts now only move for people who push or stand their ground. The same trick loses 2 to 18.

They also showed that one country won more often than the other. When two fighters stood in the same place, one of them always stepped to the squad's left. For one country that was uphill and for the other it was downhill. After the fix the best strategy played itself 1,600 times, and the two sides won 755 and 768.

## What they missed

The orchestra in Glorious Intersection was silent for the first two days. The music was written and the code was there, but nothing came out of the speakers, and all the tests passed. There is a check for that now. Something similar happened with the sound in Check 1, 2, which I wrote about [in an earlier post](/blog/check-1-2-a-game-you-play-by-ear).

A bot can't say if a game is any good, either. The notes for Hill to Die On have a list of things that nobody has checked, and the jokes are on it, with the remark that nobody has laughed at them yet.

## What is left for me

The backlog of Glorious Intersection begins with a section called "Needs Santtu". On New Year's Eve there were 19 things in it. I am supposed to find out if holding a salute is tense or just tiring, which shift is too easy and if the orchestra is too loud. The other games have lists like that as well.

I can have four games built in parallel, but I can only play them one at a time. In [Path of Leash Resistance](/projects/path-of-leash-resistance) I have a rule for this: when eight changes are waiting for me to play them, nothing else that a player would notice goes in. I didn't have a rule like that for starting new games, and now I have four of them waiting.

So the next step is to play them. If you want to help, all four are free and run in the browser. I'd especially like to know if anything in Hill to Die On made you laugh.
