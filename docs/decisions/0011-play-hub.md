# ADR-0011: The Play Hub, and how games are found

Status: proposed · 2026-12-23 · Accepted when the founder merges the pull request that introduces it.

## 1. Problem

[ADR-0010](0010-games-on-the-website.md) gave each game a page. With two games, a visitor who finishes one has nowhere to go, the home page can only point at one of them, and nothing tells people that they could make one. `/play` should help someone find a game that fits their mood, show the games well, take in new ones without a redesign, and lead from playing to creating.

## 2. Alternatives

| Question | Options | Chosen, and why |
|---|---|---|
| How to understand "something calm, I have five minutes" | An AI call; a questionnaire; tag filters; **a list of words on the device** | Words. Instant, free, private, and every answer is a reason a person wrote. It misses unusual phrasing, and says so instead of guessing |
| What a wish leads to | A game; **a way into a game** | A way in. Two games are two answers, but their levels and free play are eight, and "calm" and "a challenge" can lead to different doors of the same game |
| Where game facts live | In each page; a CMS; **one typed list, `site/src/games/registry.ts`** | The list. The hub, discovery and the command palette read it, and tests hold it to the pages |
| How a game is pictured | Screenshots; video; the live game in a frame; **SVG drawn at build time by the game's own rules** | SVG. A few KB, sharp at any size, always true to the game, and still when motion is unwelcome |
| Creating | An editor; accounts and publishing; **three real steps that exist today** | Name a round, bring an idea, build one. An editor is marked Exploring until it exists |

## 3. Decision

1. **One question, never required.** "I feel like …" takes free text or a suggestion. The windows below it work without it, and without JavaScript.
2. **Answers are explained.** Each way into a game lists what it is good for, best first, each with a sentence. A mood without an honest reason is left out. Unknown wishes get "No game here does that yet" and a way to suggest one.
3. **The question is remembered, not the person.** `localStorage` keeps the last words and which ways in were opened, so a returning visitor is not asked again and sees something new first. Nothing is sent. No ratings, rankings, streaks or counts.
4. **A suggestion opens the game's title screen with the way in marked** (`/play/wheelsong#free`), and does not start it. Sound needs a tap anyway, and the visitor stays in charge.
5. **A game is data plus a folder.** One entry in the registry, a `Preview.astro`, a page. The hub's script reads each game from its own window in the HTML, so it does not grow with the collection.
6. **Creation follows [Gameholic](https://github.com/pj-25/Gameholic):** a game brings only its own rules, and the platform does the rest. [The guide](../../site/src/games/README.md) says how.
7. **Play is in the navigation, and the Manifesto and OCCE share one link, Foundation.** A phone has room for five links ([`nav.test.mjs`](../../site/tests/nav.test.mjs)), and playing is a main way into Chitváài, not a side door. The two documents are one mission, so they are now two tabs of one part of the site. The tabs are links between two pages, not one page that hides half of itself: `/manifesto` and `/occe` keep their addresses and section links, which Chitanion MCP and other sites use, and each stays within the page budget.

## 4. Consequences

- **Named rounds had to become the same for everyone.** An address with a name counted the rounds a player had already finished that day, so two friends could get different ones. Named rounds are now counted apart.
- **A round is called a round.** The games called it a night, which the hub then had to explain. It suits Dawnline, a game about the hours before sunrise, but says nothing in Wheelsong or in the next game. Shared words have to fit every game, and a game's own world stays in its scenery. Players now see "round" everywhere, and addresses use `?round=name`. `?night=name` still works, and the code and saved progress keep the old word, so nobody loses their place.
- **English only.** The words in `discover.ts` are English, and so is the site. Another language needs its own list.
- **We don't learn what people ask for**, because the words are never sent. (Since [ADR-0012](0012-count-visits-with-consent.md) we learn, from people who agree, whether a game fitted.) What we hear is what people choose to suggest.
- **Budgets are nearly full.** All JavaScript outside games is 15.9 of 16 KB. The home page has under 0.2 KB of HTML left, and each game adds about 0.05 KB to every page through the palette, so the third or fourth game will need a trim there.
- **A larger collection will need more.** The page was tried with six games. Past about a dozen, it will want grouping, which the moods already provide.
