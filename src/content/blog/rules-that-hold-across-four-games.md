---
title: "I went looking for a software factory and built a to-do list"
description: Four games, several coding agents and about 15 minutes a day to play what they make. What it took to keep one set of rules true across all of them.
date: 2026-12-22
tags: [ai, agents, workflow, tooling]
project: path-of-leash-resistance
draft: true
---

Path of Leash Resistance started as one 2D game. There are four now: the original, a 3D sequel in Godot, a round-based spinoff for Roblox called Leash Party, and the 3D walk on this site. Coding agents do most of the typing, usually a different one in each repository, and they don't talk to each other.

I had been reading about AI coding harnesses and software factories, and my suspicion was that most of them come down to a folder of Markdown files with somebody's preferences in it. I asked one of my agents whether I should build one, or whether I had misunderstood the whole thing. The answer was that I was half right, and the wrong half was the interesting one.

## A rule in a file is a suggestion

The games share a dog, a logo, a palette and a voice, and those rules lived in a file called `SERIES.md`, copied into each repository. Within days the copies had drifted. The Roblox game still had an older description of Millie, and Tofu the cat wasn't in it at all. The sequel's main branch had no copy.

Nobody broke a rule on purpose. The files simply had no way to notice they were out of date.

So the copies are gone. One private repository now holds the rules, the plan for all four games, and a short status page for each, and every game points there. That fixes the drift between copies. It does nothing about whether anyone follows what the file says.

## The half that isn't Markdown

What holds a project together is the part that works when an agent forgets to read. I already had a fair amount of it without calling it anything:

- Commits that credit a tool are rejected by a check in three of the four repositories.
- A bot plays all 55 walks of the original game and reports anyone stuck inside something solid.
- In the sequel, a pull request has to show its spec, its tests and its proof, or say why one is missing.

The new piece is a script that runs twice a day and reads all four repositories. It checks what a machine can check: whether a game still points at the shared rules, whether a copy has crept back in, who the commits are by, whether something I'm asked to play comes with instructions.

The first run found four open pull requests, across three games, whose descriptions credited the tool that wrote them. That is against a rule every one of those games had in writing. It also accused a fifth commit, wrongly: the co-author it had caught was me.

## Rules have to be allowed to change

A rule changed in one place changes nothing in the other three. Now the rules file carries a date, and each game's status page says which date it follows. When a rule changes, every game that hasn't gone through the change shows up on the list until it has.

I also didn't want four games flattened into one. Only a few rules are fixed for everybody: who decides, how commits and pull requests work, and what stays private. The rest are defaults. A game that has a reason to do something its own way writes down one line saying so, and that settles it.

## Fifteen minutes

The most useful thing in all of this is the plainest. Agents can produce changes much faster than I can play them, and I have about 15 minutes a day for that, for four games together. On the day I wrote this, the sequel alone had ten open pull requests.

A factory that made more of them would have made my problem worse. What I needed was to know which one to open first. So the same script writes a list: what to play next, as many as fit in 15 minutes, oldest first; what only needs a yes or no; and the few questions that only I can answer. Whatever is broken or unfinished stays with the agents and off my list.

## Is it a harness?

I suppose so. It is some Markdown, a script of about 240 lines, and a scheduled job. If you are wondering whether you need one, these are the two questions I ended up using. Does it catch something that has really gone wrong? Does it save you time you don't have? If it does neither, it's another file for an agent to skip.
