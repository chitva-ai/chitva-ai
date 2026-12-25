# Website experience: nature, human evolution and engineering

> **Status:** v1, shipped in the `site/` source (chitvaai.com). **Scope:** the public website and its optional 2D/3D experience. Colour values and component rules stay in [`DESIGN.md`](DESIGN.md); this document says how the website uses them, and why.

**Nature inspires. Human intelligence imagines. Engineering amplifies. Optimism moves us forward.**

The website should feel like it grew out of the natural world and humanity's long, branching story, not like a conventional futuristic technology site. Organic forms meet engineering precision; individual intelligence connects and grows; technology reads as an extension of human creativity.

---

## 1. The arc of the page

The page follows one line: *celebrate where intelligence comes from, amplify what it can do, inspire what it can become.*

| Section | Role in the arc | Emotional aim |
| :--- | :--- | :--- |
| Hero | What Chitváài is, shown working on the headline's own question, with a faint organic structure and warm natural light behind it | Curiosity |
| **Origins** (new) | Where intelligence comes from: the signature exploration | Curiosity, appreciation of engineering |
| What we're building | Chitváài Map: what amplification looks like today | Excitement about human–AI collaboration |
| Our approach | Amplification, not automation | Trust |
| Our direction | Map → Graph → Studio, labelled honestly | Optimism |
| Build with us | The open path: contribute | An invitation to take part |

The Origins section sits directly after the hero so the philosophy frames the product, without delaying it: the hero still names the product and links to it. The hero's second button, **Explore with your AI**, leads to `/chitanion`, where a visitor connects the AI app they already use and asks it about Chitváài, including where they could contribute. The third, **Play a game**, leads to `/play`, where small games let a visitor feel the idea before reading about it. The contributor path itself stays one tap away in the navigation (Contribute) and in Build with us.

**The hero map** explains the product in one picture, in three numbered steps that the caption repeats in words: (1) people talk, (2) their ideas become the map, each tagged with who said it, (3) the AI suggests dashed drafts and a person decides. The example is a brainstorm on the headline's own question. Jane Doe asks "How do we amplify human intelligence?"; John Doe brings nature ("Learn from nature") and Jane brings tools ("Tools that extend thought"). The AI drafts an insight that joins the two ("Amplify by connecting", with Accept and Dismiss) and asks the question nobody had asked, which ties the brainstorm back to the second half of the headline: "How will we know life got better?". It shows the product's two powers (connecting people's ideas and spotting gaps) and its contract (drafts stay provisional until a person accepts them) in five nodes. The node kinds and the draft contract are the product's own; the conversation and names are illustrative. With motion allowed it assembles once, in that order, in under 2.5 s.

## 2. Visual language

**Organic geometry, engineering precision, natural light.** Branching forms (rivers, roots, lungs, neurons share them), networks that grow, precise trusses where a possibility becomes real, and soft warm light rather than glow or neon.

Colour comes only from the design tokens. Illustrations add *roles*, not new colours, and keep the product's core semantics (ink = human, terracotta = AI):

| Role in illustrations | Token | Why |
| :--- | :--- | :--- |
| Nature: the substrate, branching growth | `--ink-secondary` | Quiet and structural; the forms carry the "nature" meaning, so the page doesn't turn predictably green |
| Human intelligence: attention, links, what is built | `--ink-primary` | Human authorship is ink everywhere in Chitváài |
| AI proposals | `--accent-primary`, dashed | Same rule as Chitváài Map: drafts until a person decides |
| Light and life: seeds, the core of new ideas, flowing knowledge | `--accent-secondary` | Decorative warmth only (2.0:1 in light mode), never the sole carrier of meaning |
| Atmosphere | `color-mix()` washes of `--accent-secondary` / `--ink-muted` into transparency | Natural light and depth without raw colour values |

**Avoid:** dystopian, cold or excessively mechanical imagery; glowing circuitry; neon; an all-green "environmental" palette; human silhouettes; anything resembling a "march of progress".

**Motion** is calm and opt-in. Without a stated preference for motion, every state change is instant. With it: branches draw themselves in (≈750 ms, staggered by generation), elements fade in, and knowledge pulses travel along new connections three times (≈4.5 s, so no pause control is needed under WCAG 2.2.2) and then stop. Nothing loops forever, nothing flashes.

## 3. The signature exploration: Origins

**Nature → Intelligence → Imagination → Engineering → Collaboration → Evolution**, drawn as four structures that grow, connect and create something none of them could alone.

| Stage | What appears | What it says |
| :--- | :--- | :--- |
| 1 · Nature | Four branching forms, each from a seed | Simple rules, repeated, build remarkable structure |
| 2 · Intelligence | Branch tips become points of attention; near points link | Noticing and connecting |
| 3 · Imagination | Dotted paths into open space; one faces the others | Picturing what is not there yet |
| 4 · Engineering | That possibility becomes a precise truss; dashed terracotta AI proposals extend it | Making a possibility real; tools extend reach; people decide |
| 5 · Collaboration | Organic bridges between structures; knowledge pulses along them | Growing together |
| 6 · Evolution | New nodes where contributions meet, sprouting new growth; an open dashed node | More than the sum; it branches rather than climbs; the next branch is yours |

Each structure stands for one **human capability**: Curiosity, Craft, Rigour and Care. Visitors can switch any of them off. Its own structure fades to a ghost (it is still there), and every bridge and shared idea that *needed* it disappears. The status line states the result in words, for example "3 capabilities, 3 connections, 2 shared ideas", and announces it to screen readers. With all four on there are 6 connections and 5 shared ideas; the centre one needs all four.

**Why this interaction:** it makes "individual capabilities combine into emergent value" something you can test with one click, rather than a claim. Leaving Care out removes three of the five shared ideas.

**A scroll story.** Where the viewport is tall enough (32rem and up) and JavaScript runs, the six steps become a story you scroll through. Every step's text is shown, with room between steps, and the picture stays pinned: beside the text on wide screens, above it on narrow ones (with the capabilities and Play just below the picture). The step that crosses the reading line (45% down the screen when the picture is beside the text, just below the pinned picture when it is above) is the stage drawn. Scrolling is never taken over: the page only follows the visitor, except when they ask for movement. Picking a step (a click or the arrow keys) glides its text to the reading line and shows its stage at once, without flickering through the stages passed. "Play from the start" glides through all six, about 2.4 s each, and any wheel, touch, key or click elsewhere hands control straight back. Without JavaScript, or on a short screen, the explorer stays compact: one stage's text at a time.

**The open branch** at stage 6 is a way in, in both views: clicking (or tapping) it in 2D or 3D goes to "Build with us", and hovering names it ("Your branch: build with us"). It has a larger, invisible hit area that exists only once stage 6 shows it. Keyboard and screen reader users get the same destination from the visible "Add your branch" link in step 6, so the drawing itself stays a single image with no controls inside it.

## 4. 2D and 3D

**One rule: both experiences have identical content, navigation and purpose.** The text, headings, controls, links and order are the same markup. Only the renderers differ.

| | 2D (default) | 3D (opt-in) |
| :--- | :--- | :--- |
| Origins drawing | Static SVG rendered at build time (the front view) | The same elements with their depth, on a canvas; drag or use arrow keys to turn, `+`/`−` to zoom, `0` to reset |
| Controls | Native radios (stages) and checkboxes (capabilities), driven by CSS `:has()` | The same radios and checkboxes |
| Hero map | Flat | The map becomes a surface; AI drafts float above it, over a dashed outline of where they would land, until accepted |
| JavaScript needed | None (the status line, the scroll story, "Play from the start", the clickable open branch and the switch are enhancements) | A ~6.5 KB gz chunk, fetched only when chosen |

**What 3D adds, and why it is there.** The 2D drawing is literally the front view of a 3D structure; switching to 3D turns the camera so you see the depth the flat view hides: four capabilities living at different depths, bridged by collaboration. In the hero, depth carries the product's core rule: AI drafts don't settle on your map until you accept them. 3D is used in these two places only, where depth means something.

**Switching.** The header has a 2D/3D toggle (hidden below 33rem, where there is no room), the Origins figure has "View in 3D", and the command palette has it as quick action 7; all drive the same `aria-pressed` toggle. The choice is stored as `chitvaai-experience = "3d"` in `localStorage` (no entry = 2D) and applied before first paint, like the theme. The 3D view replaces the SVG only after its first frame is drawn, and repaints in the same frame on resize, so the figure is never blank; if the canvas can't start, the page returns to 2D and says so.

## 5. A programmable world

Inspired by GraphicsAI ([pj-25/graphicsAI-3D-Editor](https://github.com/pj-25/graphicsAI-3D-Editor)), an earlier open-source browser 3D editor whose generators were driven by plain, editable parameters: **make the world programmable and understandable, by people and by AI.**

- The whole drawing is grown by [`site/src/lib/growth.ts`](../../site/src/lib/growth.ts) from a small `RULES` object (seed, branching, reach, bridges…), with a seeded random generator, so the same rules always grow the same structure.
- The page prints those rules under "See the rules behind it". They are plain data: a person or an AI agent can read them, explain them and propose a change, and predict that the structure will regrow differently in both views.
- [`site/tests/growth.test.mjs`](../../site/tests/growth.test.mjs) pins the meaning, not the pixels: determinism, frame bounds, the order of the six stages, every shared idea needing at least two capabilities, the centre needing all four, ghosting versus removal, and that the 3D depth range is large enough to be worth showing.

GraphicsAI's code and dependencies (webpack, three.js, dat.gui) were not reused; only the idea was.

## 6. Honesty and science

The site's honesty rule applies to metaphors too.

- **Labelled as illustration:** "An illustration of an idea, not a scientific model." It does not simulate biology, brains or societies.
- **Claims kept to what is well established:** branching patterns recur in rivers, roots, lungs and neurons; life has been adapting for billions of years; evolution branches rather than climbing a ladder.
- **Deliberately avoided:** contested claims (for example "trees talk through fungal networks"), any literal depiction of human evolution, hierarchies of people, and "the AI evolves" framing. Human capabilities are the actors; AI appears only as dashed proposals that a person accepts or not.
- **No invented numbers:** the counts in the status line are computed from the drawing itself.

## 7. Accessibility

- Navigation on phones and tablets (below 56rem) is a tab bar fixed to the bottom of the screen, within thumb reach on every screen, with the same five links in the same order as the header (Product, Play, Foundation, MCP, Contribute); from 56rem the sticky header carries them instead. Both are built from `site/src/lib/nav.ts`, and only one "Primary" nav is ever displayed. Search stays in the header at every width. Below 26rem the header has no room for the theme button, so the theme is changed from Search; below 22rem the wordmark is hidden visually and the emblem stands alone. Tabs are at least 44×44 px, the current page is marked with `aria-current="page"` (ink colour, a bolder icon and an indicator, never colour alone), and on the home page the section being read (the one 40% down the screen) is marked the same way with `aria-current="location"`, in the bar and the header. Sections without a link of their own (Origins, Approach, Direction, Build with us) mark nothing, and the bar clears the home indicator and, in landscape, the notch (`viewport-fit=cover` plus safe-area insets). The page ends above the bar and focused elements scroll clear of it (`scroll-padding-bottom`); the Origins scroll story measures its reading line above the bar.
- **Foundation** is one place with two tabs, the Manifesto (how we build) and OCCE (how we collaborate). The tabs are links: each document keeps its address, works without JavaScript and can be shared by section. Both mark Foundation in the navigation, and changing tab is a short fade unless motion is unwelcome.
- Every long page says where you are and lets you jump: "On this page" (`SectionNav.astro`), one list with two forms. Where the layout has room for words it is a **pane**: the contents column on the Manifesto and OCCE (from 64rem), the right margin on the other pages (from 90rem). That column ends with the document, so once the contents have scrolled away they fold into the path below, and unfold when the reader comes back. Everywhere else, phones included, it is a **path**: one node per section on a thin edge, the journey on `/contribute` in miniature, in the page's gutter so it doesn't cover text. Sections behind you are darker, the one you are reading is larger, and steps inside a section are smaller. The path is ink because it shows the reader's place; terracotta stays reserved for AI. Pressing it opens the same list as a popover (Escape, a press elsewhere or following a link closes it), so the nodes themselves are never tiny targets. It is one button, at least 24px wide and 44px tall, and its links are 44px tall on touch screens. From 64rem it stands clear of the strip where macOS lays its scrollbar over the page, which otherwise takes the press just after scrolling. The section marked is the last whose top has passed the reading line: 40% down the screen on the home page, so it always agrees with the header and the tab bar, and 25% elsewhere, where sections can be short. Links and the popover work without JavaScript; only the marking needs it.
- The SVG has a `<title>` and a `<desc>` describing the whole scene; the 3D canvas has `role="img"`, a label and the same description plus keyboard instructions.
- Stages are a native radio group: arrow keys move between them, each radio's description is the stage text, and the chosen stage shows a visible focus ring. In the scroll story, choosing a stage also brings its text to the reading line; focus never moves on scroll.
- Capabilities are native checkboxes with visible labels; hovering or focusing one highlights its part of the drawing (in 2D and 3D).
- Without `:has()` support, every stage's text stays visible and the drawing shows the complete picture.
- Forced colours: the drawing maps to `CanvasText` and `Canvas`, AI drafts to `LinkText` (still dashed), decorative light and backdrops are removed, and the 3D view maps the same roles to the same system colours.
- Reduced motion: no transitions, no growth animation, no pulses, no camera flight; the 3D view opens directly at its angled view. In the scroll story, picking a step, Play and the open branch jump instead of gliding (the page's `scroll-behavior` decides).

## 8. Performance and architecture decisions

| Decision | Chosen | Alternatives considered | Why |
| :--- | :--- | :--- | :--- |
| 3D rendering | Perspective projection onto **Canvas 2D**, no dependency | three.js (on the order of 100 KB+ gzipped once its renderer is included), raw WebGL | The scene is ~250 lines and dots. Canvas 2D gives anti-aliased variable-width strokes and native dashes, so the design language (solid = human, dashed terracotta = AI) survives intact; WebGL lines are 1 px without extra geometry. Revisit if we need lighting, meshes or thousands of elements. |
| 2D rendering | **Build-time SVG**, CSS `:has()` state | Client-rendered SVG | Works with no JavaScript, crawlable, accessible, zero layout shift. |
| Rendering loop | **On demand** (frames only while something changes) | Continuous `requestAnimationFrame` | No idle CPU or battery cost; pauses off-screen. |
| Scope attributes | The two generated SVGs are style-less components styled by `.gx`-prefixed global rules | Scoped styles | Avoids ~500 `data-astro-cid-*` attributes in the HTML. |

**Budget** (`npm run budget` in `site/`, enforced in CI): home page HTML ≤ 34 KB gz (now ~33.9 KB, about 100 bytes under, so the next sizeable change to the home page needs trimming or a decision on the budget; minifying the inline scripts freed 1.1 KB on every page, which paid for "On this page"; raised from 32 KB for the phone tab bar, about 0.8 KB, which is primary navigation on every page; measure with Node 22, as CI does, because newer Node compresses smaller), inline scripts ≤ 5 KB gz, JavaScript loaded on page load ≤ 4 KB gz (now ~3.9 KB, about 50 bytes under: the Origins controller, the pronunciation button and the section marker; `/play` ~2.9 KB), any lazy chunk ≤ 12 KB gz (3D: ~6.5 KB), all JavaScript ≤ 16 KB gz (now ~15.9 KB), apart from games: a page under `/play/` has its own cap of 16 KB gz, because no other page loads it ([ADR-0010](../decisions/0010-games-on-the-website.md)). This replaces a blanket "zero JS files" guard: the principle stays (nothing needs JavaScript to read or use), and the one opt-in chunk is capped instead.

## 9. The playground (`/play`)

The hub asks one question, "What do you feel like exploring?", and answers it with a game. Why it works this way: [ADR-0011](../decisions/0011-play-hub.md).

- **One line runs through it.** The visitor's sentence is written on a line. While anything is possible the line goes on as dots; once there is an answer it is drawn, and ends in a light at the game that fits. The section for creators has the same dotted edge: a window that is still open.
- **It is always night in the windows,** as it is in the games, on the page's own paper or slate. Each has its own sky. The dots behind them are the ones Chitváài Map, a kolam and a night sky share.
- **Pictures move once.** Each is drawn by its game's own rules in under five seconds, then rests. It plays again under a pointer, when it is first scrolled to, or when it is the answer. With reduced motion it is simply finished.
- **It explains itself.** Every suggestion gives a reason. It doesn't rate or rank, and says plainly when nothing fits.
- **Accessibility:** the answer is announced once, when it is asked for, and never while someone types. Focus stays where it was. The windows move in the document as well as on the screen, so reading order follows. Without JavaScript the question is not shown and the windows are complete.

## 10. Next (hypotheses, not commitments)

- **Edit the rules live:** sliders for a few `RULES` values, and a shareable seed in the URL, so visitors can grow their own structure.
- **AI as a proposing collaborator in the scene:** an agent suggests a rule change; it appears as a dashed draft structure that a person accepts or dismisses, the same contract as Chitváài Map.
- **Contributors in the picture:** grow a branch per merged contribution (with consent), making collective intelligence literal.
- **Bring the depth idea to the product:** a spatial view of Chitváài Map where provisional AI drafts float above accepted structure.

Each would be judged by the same test as this version: does it add meaning, or only visual complexity?
