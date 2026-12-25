# ADR-0010: Games on the website, starting with Dawnline

Status: proposed · 2026-12-22 · Accepted when the founder merges the pull request that introduces it.

## 1. Problem

Chitváài wants people to feel what amplified thinking is like, through play, and to grow a small collection of games over time. The first one needs a home that starts instantly on any device, needs no account or server, and does not slow the rest of the website.

## 2. Alternatives

| Option | Why not, or why |
|---|---|
| Inside the Map app (`/stage` lives there) | Released by hand through AI Studio, loads React, and a visitor has to leave the website to find it |
| Its own app or subdomain | New hosting and a second design system to keep in step, for one page |
| A game engine or a UI framework | Many times the weight of the whole site, for a few hundred curves |
| **A static page on chitvaai.com, plain TypeScript and Canvas 2D** | **Chosen.** Same hosting, previews and tokens as the site; about 10 KB of script that only that page loads |

## 3. Decision

1. **One folder per game** in `site/src/games/`, one `mount(root)` function, one page under `/play/`. Shared code is extracted when a second game needs it, not before.
2. **Rules are pure and seeded.** They know nothing about time, drawing or sound. The clock calls `step`, a touch calls `weave`. The same name gives the same night, which is what a daily game needs.
3. **Levels differ in kind.** Beginner changes one gap at a time and shows the whole way ahead. Advanced mirrors every touch and shows a little of the way. Expert turns every touch around the centre and shows nothing. Levels are never described as a measure of the player.
4. **Every doorstep is proved possible when it is made.** The generator plays it with one simple touch every six steps and rejects it unless that finishes with at least 15% of the light left.
5. **Local only.** Preferences, today's count and the last result per level stay in `localStorage`. No requests, analytics, accounts or leaderboards.
6. **No terracotta.** That colour means AI, and nothing in the game is AI. The line is ink, light is saffron.
7. **A budget per game:** 16 KB of script for a page under `/play/`, outside the site's 16 KB total, because no other page loads it. (14 KB until 25 December 2026, when Pinechime got a choir: made in the browser, it takes 1.1 KB, where a recording would be a download many times that size.)

## 4. Consequences

- The game is real time. People who need longer can pause and choose *Unhurried*, which lets them see and weave the line while the light waits. The canvas can be played from the keyboard, with spoken descriptions of each gap; whether that is enjoyable with a screen reader has not been tested with anyone who uses one.
- The difficulty is calibrated with simulated players, not people. Expect to adjust `PLANS` after watching a few play.
- The inspiration, kolam, is a living practice. The game names it as its inspiration and claims no more: its patterns are generated, not traditional designs.
