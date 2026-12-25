# `packages/analytics`: what we count, and why

A short list of events for chitvaai.com and the Map, sent to Google Analytics only for people who said yes. Why it works this way: [ADR-0012](../../docs/decisions/0012-count-visits-with-consent.md). What visitors are told: [chitvaai.com/privacy](https://chitvaai.com/privacy). Keep the two in step.

| File | Role |
|---|---|
| `events.ts` | The list, as types, and `track()`. A few bytes; safe to use anywhere |
| `analytics.ts` | The visitor's answer, Google's tag, and what is removed from addresses |
| `ask.ts` | The note that asks |

## The questions, and the events that answer them

| Question | Events |
|---|---|
| Which links and sites bring people, and where do they land? | `page_view`, and `session_start` (Google's own) |
| Which way do people take from page to page? | `link_click` |
| Does search find what they look for? | `site_search` |
| Which parts of the home page and the Map are tried? | `feature_use` |
| Does the question on /play lead to a game? How often does nothing fit? | `play_ask`, then `game_start` |
| Which level is too hard, and at which step do people stop? | `game_start`, `round_step`, `round_complete` |
| Do people who read about Chitanion MCP set it up? | `mcp_copy` |
| Do people get from the guided first run to a map of their own? At which step do they stop? | `guide_step`, then `map_turn` |
| Does the AI help? How often do people keep what it drafts, and how often does it answer nothing or fail? | `map_turn`, `map_decide` |
| Is a map worth taking away? | `map_export` |
| Where does the way to contributing break off? | `page_view` of `/contribute`, then `community_click` |

## Parameters

| Parameter | Values |
|---|---|
| `destination` | A path on chitvaai.com, `map`, or another site's name |
| `area` | Where the link was: `header`, `tab_bar`, `footer`, `palette`, or a section of the page |
| `action` | `introduce`, `suggest_idea`, `propose_work`… (`CommunityAction` in `events.ts`) |
| `feature`, `item`, `result`, `how`, `source`, `decision`, `format` | See `events.ts` |
| `game`, `way` | Ids from `site/src/games/registry.ts` |
| `step` | 1 to 5 in a round, 1 to 3 in Chitanion's guided first run |

To see a parameter in reports, register it once in Google Analytics: Admin → Custom definitions → Create custom dimension, scope *Event*.

## Add an event

1. Write down the question, and what you would do differently for each answer. No such answer, no event.
2. Add it to `Events`. Values are from a short, fixed list: never something a person typed, said or named.
3. Call `track('name', { … })` where it happens, once per thing that happened.
4. If it is a new kind of fact, say so on `/privacy` first.

## See it work

In the browser's console, on any copy of the site:

```js
localStorage.setItem('chitvaai-analytics-debug', '1')
```

Reload, say yes, and open Google Analytics → Admin → DebugView. Remove the key when you are done.
