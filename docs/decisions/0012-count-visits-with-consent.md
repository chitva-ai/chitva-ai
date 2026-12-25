# ADR-0012: Count visits with Google Analytics, only after a yes

Status: proposed · 2026-12-25 · Accepted when the founder merges the pull request that introduces it.

## 1. Problem

We can't tell how people find Chitváài, what they try, or where they stop before contributing. The difficulty of the games was set with simulated players ([ADR-0010](0010-games-on-the-website.md)), the home page was arranged by judgement, and nobody knows whether the path to contributing works. We want the smallest set of facts that can change a decision, without giving up what the site promises: fast, private, and working without JavaScript.

## 2. Alternatives

| Question | Options | Chosen, and why |
|---|---|---|
| Where the numbers go | Server logs; a cookieless service; our own; **Google Analytics 4 in the Firebase project we have** | GA4. Free, already registered as a web stream, and it has funnels and DebugView. The cost is that it needs consent |
| How to send them | The Firebase SDK; hand-made requests; **Google's tag, `gtag.js`** | The tag. The SDK loads the same tag for the same stream, and adds a dependency we removed once (#33). Hand-made requests rely on an undocumented format |
| When to count | Everyone; cookieless pings before an answer ("advanced" consent mode); **only after a yes** | After a yes. Before it, nothing is requested from Google at all. One rule for every country, and one that can be explained in a sentence |
| What to count | Google's automatic events; every click; **a short list, each with a question it answers** | The list: [`packages/analytics/README.md`](../../packages/analytics/README.md) |

## 3. Decision

1. **Opt in.** A small note asks once. "No thanks" and "Yes, count it" look the same. An answer lasts 180 days, on both chitvaai.com and app.chitvaai.com, and can be changed at [/privacy](https://chitvaai.com/privacy). Global Privacy Control and Do Not Track are a no, and those visitors are not asked.
2. **Never what people type, say or name.** Parameters are short, fixed lists, checked by types. Addresses lose their query, because `?round=` holds a name someone chose; only `utm_` tags stay. Referrers from other sites lose their path.
3. **It can't get in the way.** `track()` adds to a list in memory and returns. The code that sends is a separate file fetched when the browser is idle. If Google is blocked, slow or down, the list is simply not read.
4. **Production only.** Previews, forks and local copies count nothing. `chitvaai-analytics-debug` in `localStorage` turns it on anywhere, for DebugView.
5. **No advertising.** Google signals, ad storage and personalisation are off.
6. **Nothing paid, nothing more.** No BigQuery, Cloud Functions or dashboards of our own until a question needs one.

## 4. Consequences

- **We see only people who say yes.** Read the numbers as proportions and changes, not as totals. Those who agree may differ from those who don't.
- **Some people are never asked.** A game is not interrupted, nor is an artwork on the Live Art Stage, and the greeting of the day comes before the question. Someone who lands on a game and leaves is not counted.
- **ADR-0010 and ADR-0011 said games send nothing.** With a yes, they now say that a round started, how far it got and that it finished; and whether the question on /play found a game. The words typed there still never leave the device.
- **A click towards GitHub is not a contribution.** What happens there is counted there.
- **Setup of Chitanion MCP is counted, its use is not.** The server logs no arguments ([ADR-0008](0008-hosted-chitanion-mcp.md)), and that stays.
- **Google's tag ignores the settings in `gtag('config', id, { … })`,** including `debug_mode` and `cookie_expires`: with them there, our cookies lasted 400 days, not 180. It also sends a `page_view` of its own as it starts, with the whole address. Settings, and `send_page_view: false`, must be made with `gtag('set')` before `gtag('js')`. Measured on 2026-12-25; a test holds the order.
- **"Enhanced measurement" stays off in Google Analytics.** It is off for this stream (checked on 2026-12-25). Its outbound clicks send whole addresses, and "Suggest it" on /play puts the visitor's words in one; its page changes and form events would repeat ours.
