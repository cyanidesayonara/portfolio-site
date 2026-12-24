---
title: "My bots could win with the sound off"
description: "Check 1, 2 is a game about fixing a live show by ear. Its first version could be finished in silence, and the second passed every check while I couldn't tell the instruments apart."
date: 2026-12-24
tags: [web-audio, audio, testing, game-design, threejs]
project: check-1-2
draft: true
---

[Check 1, 2](/projects/check-1-2) is a small browser game where you are the roadie. A band plays, something breaks in the middle of the song, and you find the fault, fix it and get off the stage before anyone notices you. Then the singer takes the credit.

It rests on one idea: the song is real audio in separate tracks, one per musician. Pull the bass player's cable and the bass is gone from the song. You are supposed to fix the show by listening to it.

It took two tries before that was true.

## Four shows out of four, in silence

Before I played it, scripted players did. They go through the real controls, so they can work through a whole show and report what happened. One group played with the song switched off.

They finished four shows out of four, and the singer's ego, which is what you are there to protect, was still full at the end.

Nothing was broken. The game was just too helpful. A mixing desk on screen, red lights, signs and prompts named every fault, so there was nothing left to listen for. It was a game about sound that you could play with your eyes.

The next version hid the desk during the show. A track now goes silent, crackles or turns dull, the band keeps miming, and the singer blames somebody innocent. If you walk up to an amp you hear more of it, and a line check before the song lets you hear each player alone.

The scripted players went back in, three shows each:

| Player | Shows finished |
| --- | --- |
| Right the first time 9 times in 10 | 3 of 3 |
| Right 6 times in 10 | 2 of 3 |
| Guesses at random | 0 of 3 |

Now the listening decided who won. There was even a check on whether a missing track could be heard at all, by measuring how much the mix changes without it. The keys and the accordion turned out to be buried, so the mix was redone to bring them up.

## Then I played it

It was a lot of fun, and also very hard, for a reason no check had mentioned. I could hear that something had dropped out. I couldn't tell what it was, because every instrument sounded like the same cheap synthesizer.

Every part was synthesized, so that was close to the truth. The check had asked whether a track was loud enough to be missed. It never asked whether anyone could name it.

## Asking a machine what it hears

The same notes were arranged again on free recordings of real instruments. To keep the problem from coming back unnoticed, a new check plays each track alone to YAMNet, a model trained to name sounds, and writes down its best guess:

| Track | Synthesized | Recorded |
| --- | --- | --- |
| Drums | Drum machine | Percussion, drum kit |
| Bass | Synthesizer | Bass guitar |
| Guitar | Synthesizer | Plucked string, guitar |
| Accordion | Ringtone | Accordion |
| Harmonica | Violin | Harmonica |
| Keytar | Air horn | Trumpet |

The accordion had been a ringtone. The keytar is a synthesizer in real life too, so it may keep its trumpet.

Another check compared the recordings with the score and found the lowest bass notes two thirds of a semitone sharp. That is corrected now.

When I played it again it sounded much better, and the difficulty felt fine.

## What the checks are for

Both mistakes had the same shape. The scripted players answered exactly what they were asked, and the question was a little off. "Can the show be finished?" is a different question from "do you need to listen to finish it?", and "is it loud enough?" is different from "do you know what it is?"

I still want the machines to go first. They play more shows than I ever will, and they are how I know that guessing at random no longer gets you through. But the check that asks what an instrument sounds like only exists because a person sat down, listened and couldn't tell.

The game is young, and the name is a working title. You can [play it in the browser](https://cyanidesayonara.github.io/check-1-2/), and headphones help: on a phone's speaker the bass almost disappears. It can also read a song of your own, split into tracks with [stemma](/projects/stemma), although that part needs more testing with real songs.
