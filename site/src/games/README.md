# Making a game for the playground

[chitvaai.com/play](https://chitvaai.com/play) is a small collection of games that make you curious about how something works. A game brings its own rules, drawing and words. The playground gives it a window, helps people find it, and puts it on every device without an install.

You don't need to know the rest of this repository. You need one good rule, some TypeScript, and [`CONTRIBUTING.md`](../../../CONTRIBUTING.md) before you open a pull request. No code? [Bring the idea](https://github.com/chitva-ai/chitva-ai/discussions/new?category=ideas) instead.

## Start with a rule

Every game here grew from something small enough to say in one breath:

- **Dawnline:** two lines meet between the dots, and either cross or turn back.
- **Wheelsong:** one wheel rides on the rim of another.
- **Pinechime:** lifting a bell lets it change places with the one it hangs from.

A good rule is easy to try and surprising to follow. Play with it on paper or in a scrap file first. Then [share it](https://github.com/chitva-ai/chitva-ai/discussions/new?category=ideas) before building much: someone may help, or see further.

## What makes it a Chitváài game

- **It starts in seconds**, with touch, mouse or keyboard. No sign-up.
- **It respects the player.** No scores against others, streaks, timers that nag, or ads. It never claims to make anyone smarter.
- **What it says is true.** If it teaches, a test proves it.
- **It is comfortable for everyone.** It can be paused and muted, holds still when someone prefers reduced motion, and never relies on colour or sound alone.
- **It shares the common words.** One go is a **round** in every game, so people know what "Another round" and "Play a round called…" mean wherever they are. Your game's own world (a night, a garden, a tide) belongs in its scenery.
- **It stays on the device.** No requests, no tracking. What it remembers is in `localStorage`.

## The parts

| Part | What it is |
|---|---|
| `src/games/<id>/` | Your game. `mount(root)` starts it. Keep the rules in their own file, free of drawing and time, so they can be tested |
| [`src/games/shared.ts`](shared.ts) | Already written for you: the round's name from the address, random numbers that are the same for the same name, and today's date |
| `src/games/<id>/Preview.astro` | Its picture in the window: a `<div class="sky">` for the background and an `<svg>`, drawn at build time from your own rules if you can |
| `src/pages/play/<id>.astro` | Its page: `BaseLayout` with `immersive`, and a title screen. Each way in is a button with an `id`, and a `:target` style that marks it "start here" when the hub sends someone to it |
| An entry in [`registry.ts`](registry.ts) | Name, hook, what it explores, how long it takes, and its ways in. This is all the hub, its question and the command palette need. Add it last: the newest game leads on the hub |
| `tests/<id>.test.mjs` | What must stay true about your rules |
| `public/og-<id>.jpg` | A 1200×630 card for when it is shared. The page passes it to `BaseLayout` as `card={{ src, alt }}`. A `video` (a silent MP4) is optional: see `/play` |
| `public/sitemap.xml` | Its address, added when the game goes live and not before (a test checks) |

Dawnline is a good one to read: `weave.ts` (the mathematics), `night.ts` (the levels), `paint.ts` (the drawing), `game.ts` (the clock and the screens).

### The entry

`status: 'draft'` keeps a game out of the hub while you work: only people with its address find it. Change it to `'live'` when it is ready, and add its address to the sitemap.

`ways` are the doors into your game, such as levels. For each, say what it is **good for**, best first, and why, in a sentence the visitor will read:

```ts
{ id: 'free', play: 'Play Wheelsong freely', good: [['calm', 'No stars to reach and nothing to lose. Just wheels, light and sound.']] }
```

Leave out any mood you can't give an honest reason for. The moods, and the words people use for them, are in [`discover.ts`](discover.ts).

### The picture

The window adds the class `draw` when the picture should play, and takes it off and on again to replay it. Without the class it must be finished and still. Put motion inside `@media (prefers-reduced-motion: no-preference)`, end it within five seconds, and start every `id` with your game's initials, because all the pictures share one page.

## Check it

See it at http://localhost:4321/play. This keeps running until you stop it:

```sh
cd site
npm run dev
```

Then stop it, or open a second terminal in `site`, and check everything:

```sh
npm run check && npm test && npm run build && npm run budget
```

`npm test` tells you if a part is missing. `npm run budget` allows a game 14 KB of compressed script, which is plenty: every game here fits. Colours come from the design tokens ([`DESIGN.md`](../../../docs/design/DESIGN.md)), and terracotta is kept for AI.
