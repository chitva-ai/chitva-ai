/**
 * Chitanion MCP: the server definition. Transport-free, so tests can connect
 * in memory; bin/chitanion-mcp.mjs serves it over stdio.
 *
 * Six read-only tools, six resources and one prompt. Every tool returns the
 * same answer twice: structuredContent for the agent, and readable text for
 * clients that show tool output to people.
 */
import { readFileSync } from 'node:fs';
import { McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import * as z from 'zod';
import {
  APP_URL, CHITVAAI_TOPICS, DOCS, GUIDE_TOPICS, MANIFESTO_TOPICS, OCCE_STANDING, OCCE_TOPICS, REPO_URL, SITE_URL, TERMS,
  explain, findSection, issue, loadDoc, openQuestions, principles, sourceOf,
  type DocId, type Explanation, type Passage, type Source,
} from './knowledge.ts';
import { shellCommands } from './markdown.ts';
import { AREAS, PATHWAYS, SIZES, freshness, loadSnapshot, tagsIn } from './opportunities.ts';
import { DEPTHS, EXPERIENCE, FAMILIARITY, GOALS, STYLES, personalize, type Journey } from './journey.ts';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

/** Loaded by clients at connection. Kept short: some clients cut it at about 2,000 characters. */
export const INSTRUCTIONS = `Chitanion helps a person understand Chitváài, find where they fit and take one meaningful step. You stay the person's agent; Chitanion gives you reviewed, cited context.

How to guide someone:
1. Start from intent. Before recommending anything, find out what they want. If they have not said, call personalize_journey with what you know: it returns the one or two questions worth asking.
2. Explain briefly, then check interest. discover_chitvaai covers why it exists, explore_manifesto how people and AI build together, explore_occe the open collaboration proposal. Use depth "brief" first and go deeper when they ask.
3. Recommend one next step, with why it fits in terms of what they told you. One, or at most three, never a catalogue.
4. Never ask twice for something they already told you. If they prefer not to share, call personalize_journey with answerNow: true.

Be truthful:
- OCCE is a proposal (RFC-0001, version 0.1). Only its first experiment is under way. Say so.
- Opportunities are a dated snapshot. Tell people to confirm on GitHub before starting.
- Do not invent opportunities, benefits or roles. Contributing brings no pay, equity or employment.
- Pass on only what the person chose to share. Do not infer personal or sensitive details. Nothing is stored.
- You can draft a comment or an introduction; the person reviews and posts it.`;

/** The recommended first message, also shown on chitvaai.com/chitanion (a site test keeps them equal). */
export const FIRST_MESSAGE =
  'I am exploring Chitváài. First, help me understand its mission and the opportunity behind OCCE. Ask about my interests, skills and what I want to accomplish before recommending a personalised contribution journey. Keep the guidance concise, explain relevant context and help me identify one meaningful next action.';

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

// ── Shared schemas ──────────────────────────────────────────────────────────

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const depth = z.enum(DEPTHS).default('standard').describe('brief: the essentials in a few sentences. standard: the full point. detailed: every subsection.');
const phrase = z.string().trim().min(1).max(120);
const phrases = z.array(phrase).max(20);

const sourceSchema = z.object({
  title: z.string(),
  url: z.string(),
  page: z.string().optional().describe('The same text on chitvaai.com'),
  asOf: z.string().optional().describe('Version or date the source states'),
});
const passageSchema = z.object({ heading: z.string(), text: z.string() });
const explanationSchema = z.object({
  topic: z.string(),
  passages: z.array(passageSchema).describe('Text from the reviewed documents, in Markdown'),
  sources: z.array(sourceSchema),
  goDeeper: z.string().describe('A useful next question or call'),
});

// ── Readable text ───────────────────────────────────────────────────────────

const cite = (sources: Source[]) =>
  sources.length ? `Sources:\n${sources.map((s) => `- ${s.title}${s.asOf ? ` (${s.asOf})` : ''}: ${s.page ?? s.url}`).join('\n')}` : '';
const passagesText = (passages: Passage[]) => passages.map((p) => `## ${p.heading}\n\n${p.text}`).join('\n\n');
const joined = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('\n\n');

function reply<T extends object>(structured: T, text: string): CallToolResult & { structuredContent: T } {
  return { content: [{ type: 'text', text }], structuredContent: structured };
}

function explanation(topic: string, { passages, sources }: Explanation, goDeeper: string) {
  return reply({ topic, passages, sources, goDeeper }, joined(passagesText(passages), cite(sources), goDeeper));
}

const wholeDoc = (id: DocId): Explanation => {
  const doc = loadDoc(id);
  return { passages: [{ heading: DOCS[id].title, text: doc.text.replace(/^# .+\n+/, '') }], sources: [sourceOf(doc)] };
};

function journeyText(j: Journey): string {
  if (j.status === 'needs_input') {
    return joined(
      'Before recommending anything, ask:',
      j.questions!.map((q) => `- ${q.ask} (for example: ${q.examples.join(', ')})`).join('\n'),
      j.guidance,
    );
  }
  const r = j.recommendation!;
  return joined(
    `# ${r.title}${r.issue ? ` (issue #${r.issue}, size ${r.size})` : ''}`,
    r.summary,
    `Why it matters: ${r.why}`,
    `Why it fits: ${r.fit.join(' ')}`,
    r.focus && `A good place to start: ${r.focus}`,
    r.mayNeedToLearn && `You may need to learn: ${r.mayNeedToLearn.join(', ')}`,
    r.note,
    `Next action: ${j.nextAction!.do}\n${j.nextAction!.where}\nDone when: ${j.nextAction!.doneWhen}`,
    j.afterThat && `After that:\n${j.afterThat.map((s) => `- ${s}`).join('\n')}`,
    j.alternatives && `Alternatives:\n${j.alternatives.map((a) => `- ${a.title}: ${a.url}`).join('\n')}`,
    j.relevantIdea && `${j.relevantIdea.title}. ${j.relevantIdea.text}`,
    j.terms,
    j.listCheckedOn,
    cite(j.sources),
    j.privacy,
  );
}

// ── The server ──────────────────────────────────────────────────────────────

export function createServer(): McpServer {
  const server = new McpServer(
    { name: 'chitanion', title: 'Chitanion', version, websiteUrl: SITE_URL },
    { instructions: INSTRUCTIONS },
  );
  registerTools(server);
  registerResources(server);
  registerPrompts(server);
  return server;
}

function registerTools(server: McpServer) {
  server.registerTool(
    'discover_chitvaai',
    {
      title: 'Discover Chitváài',
      description:
        'Explain what Chitváài is, why it exists, what works today and how it is built. Use it when someone asks about Chitváài itself, its mission, its product (Chitváài Map), its roadmap, its principles or its name. For the Manifesto or OCCE, use their own tools.',
      inputSchema: z.strictObject({
        topic: z.enum(keys(CHITVAAI_TOPICS)).default('overview').describe('What to explain. product_today covers what works now and its known limits.'),
        depth,
      }),
      outputSchema: explanationSchema,
      annotations: READ_ONLY,
    },
    async ({ topic, depth }) =>
      explanation(
        topic,
        explain(CHITVAAI_TOPICS[topic], depth),
        topic === 'product_today'
          ? `Try it: ${APP_URL}. Maps stay in the browser; text submitted for mapping is sent to the server and to Google's Gemini models.`
          : 'Ask what brought them here, then go to the part that matters to them: the product, how people and AI build together (explore_manifesto) or the collaboration proposal (explore_occe).',
      ),
  );

  server.registerTool(
    'explore_manifesto',
    {
      title: 'Explore the Agentic Agile Manifesto',
      description:
        'Read the Agentic Agile Product Development Manifesto: its conviction, eight values, ten principles and commitment. Use it for questions about how people and AI should build products together. Give principle (1 to 10) for a single principle.',
      inputSchema: z.strictObject({
        topic: z.enum([...keys(MANIFESTO_TOPICS), 'full_text']).default('overview'),
        principle: z.number().int().min(1).max(10).optional().describe('One principle by number. Overrides topic.'),
        depth,
      }),
      outputSchema: explanationSchema,
      annotations: READ_ONLY,
    },
    async ({ topic, principle, depth }) => {
      if (principle !== undefined) {
        const doc = loadDoc('manifesto');
        const p = principles(doc).find((x) => x.number === principle);
        if (!p) throw new Error(`The manifesto has no principle ${principle}.`);
        return explanation(
          `principle ${principle}`,
          { passages: [{ heading: `${p.number}. ${p.title}`, text: p.text }], sources: [sourceOf(doc, p.section)] },
          `How Chitváài practises each principle today, with evidence: ${SITE_URL}/manifesto#practice-heading`,
        );
      }
      if (topic === 'full_text') return explanation(topic, wholeDoc('manifesto'), 'Ask which value or principle they would challenge.');
      if (topic === 'overview' && depth !== 'detailed') {
        // Values in full and principles by name: the shape of the document at a glance.
        const doc = loadDoc('manifesto');
        const conviction = explain(MANIFESTO_TOPICS.overview.slice(0, 1), 'brief');
        const values = findSection(doc, 'Our values');
        return explanation(
          topic,
          {
            passages: [
              ...conviction.passages,
              { heading: values.title, text: values.full },
              { heading: 'Our principles', text: principles(doc).map((p) => `${p.number}. ${p.title}`).join('\n') },
            ],
            sources: [sourceOf(doc)],
          },
          'Ask which of these matches or contradicts how they work today, then open that principle by number.',
        );
      }
      return explanation(topic, explain(MANIFESTO_TOPICS[topic], depth), 'The manifesto is version 0.1 and open to challenge in a Governance discussion.');
    },
  );

  server.registerTool(
    'explore_occe',
    {
      title: 'Explore OCCE',
      description:
        'Explain the Open Collaboration Community Exchange (OCCE, RFC-0001): the opportunity behind it, how contributions and value exchange are proposed to work, its governance, limits and open questions. Every answer states what is under way and what is only proposed; pass that on.',
      inputSchema: z.strictObject({ topic: z.enum([...keys(OCCE_TOPICS), 'full_text']).default('overview'), depth }),
      outputSchema: explanationSchema.extend({
        standing: z.object({ status: z.string(), underWay: z.string(), notYet: z.string() }).describe('What is real today and what is proposed'),
        openQuestions: z.array(z.object({ id: z.string(), topic: z.string(), question: z.string() })).optional(),
      }),
      annotations: READ_ONLY,
    },
    async ({ topic, depth }) => {
      const found = topic === 'full_text' ? wholeDoc('rfc') : explain(OCCE_TOPICS[topic], depth);
      const goDeeper =
        topic === 'open_questions'
          ? 'Ask which question their own experience speaks to. Answers belong in a Governance discussion.'
          : 'Ask what they could bring, or what they would need, for an exchange like this to be worth their time.';
      return reply(
        { topic, ...found, goDeeper, standing: OCCE_STANDING, ...(topic === 'open_questions' && { openQuestions: openQuestions() }) },
        joined(
          `Status: ${OCCE_STANDING.status}. Under way: ${OCCE_STANDING.underWay} Not yet: ${OCCE_STANDING.notYet}`,
          passagesText(found.passages),
          cite(found.sources),
          goDeeper,
        ),
      );
    },
  );

  server.registerTool(
    'discover_opportunities',
    {
      title: 'Discover opportunities',
      description:
        'List real, scoped contribution opportunities (GitHub issues) and the standing ways to take part without code. Use it when someone wants to browse or filter. To recommend something to a particular person, use personalize_journey instead.',
      inputSchema: z.strictObject({
        skills: phrases.optional().describe('Keep work that uses any of these, in the person’s words, for example ["React", "accessibility"]'),
        areas: z.array(z.enum(AREAS)).max(AREAS.length).optional(),
        maxSize: z.enum(SIZES).optional().describe('S: small. M: medium. L: large.'),
        goodFirstIssue: z.boolean().optional().describe('true: only issues marked as good first issues'),
      }),
      outputSchema: z.object({
        opportunities: z.array(
          z.object({
            issue: z.number(),
            title: z.string(),
            url: z.string(),
            area: z.enum(AREAS),
            size: z.enum(SIZES),
            goodFirstIssue: z.boolean(),
            availability: z.enum(['open', 'needs_decision', 'in_review']),
            summary: z.string(),
            why: z.string(),
            skills: z.array(z.string()),
            doneWhen: z.string(),
            note: z.string().optional(),
          }),
        ),
        waysInWithoutAnIssue: z.array(z.object({ title: z.string(), area: z.enum(AREAS), summary: z.string(), url: z.string() })),
        message: z.string().optional(),
        freshness: z.object({ checkedOn: z.string(), ageDays: z.number(), stale: z.boolean(), confirm: z.string(), liveList: z.string() }),
        terms: z.string(),
      }),
      annotations: READ_ONLY,
    },
    async ({ skills, areas, maxSize, goodFirstIssue }) => {
      const snapshot = loadSnapshot();
      const wanted = tagsIn(skills ?? []);
      const unknownSkills = !!skills?.length && wanted.size === 0;
      const fits = (item: { tags: string[]; area: (typeof AREAS)[number] }) =>
        (!wanted.size || item.tags.some((t) => wanted.has(t))) && (!areas?.length || areas.includes(item.area));
      const order = { open: 0, needs_decision: 1, in_review: 2 };
      const opportunities = unknownSkills
        ? []
        : snapshot.opportunities
            .filter((o) => fits(o) && (!maxSize || SIZES.indexOf(o.size) <= SIZES.indexOf(maxSize)) && (!goodFirstIssue || o.goodFirstIssue))
            .sort((a, b) => order[a.availability] - order[b.availability])
            .map(({ number, tags: _tags, ...o }) => ({ issue: number, url: issue(number), ...o }));
      const ways = PATHWAYS.filter((p) => p.id !== 'read_foundations' && (unknownSkills || !wanted.size || fits(p) || p.id === 'introduce_yourself') && (!areas?.length || areas.includes(p.area)))
        .map(({ title, area, summary, url }) => ({ title, area, summary, url }));
      const message = opportunities.length
        ? undefined
        : 'No scoped issue matches. That is a fact about the list, not about the person: suggest one of the ways in below, or proposing new work in Ideas. Do not invent an opportunity.';
      const fresh = freshness(snapshot.checkedOn);
      const label = { open: 'open', needs_decision: 'needs a decision first', in_review: 'already in review, do not start' };
      return reply(
        { opportunities, waysInWithoutAnIssue: ways, ...(message && { message }), freshness: fresh, terms: TERMS },
        joined(
          message,
          opportunities.map((o) => `- #${o.issue} ${o.title} [${o.size}, ${label[o.availability]}${o.goodFirstIssue ? ', good first issue' : ''}]\n  ${o.summary}\n  Skills: ${o.skills.join(', ')}. ${o.url}${o.note ? `\n  ${o.note}` : ''}`).join('\n'),
          ways.length && `Ways in without an issue:\n${ways.map((w) => `- ${w.title}: ${w.summary} ${w.url}`).join('\n')}` || undefined,
          fresh.confirm,
          TERMS,
        ),
      );
    },
  );

  server.registerTool(
    'get_contributor_guide',
    {
      title: 'Get the contributor guide',
      description:
        'Practical how-to for contributing: first steps, local setup with commands, claiming and delivering work, the quality gate, sign-off, working with AI agents, where conversations happen, and what contributors do and do not get. Use it once someone is ready to act or asks how something works.',
      inputSchema: z.strictObject({ topic: z.enum(keys(GUIDE_TOPICS)).default('start'), depth }),
      outputSchema: explanationSchema.extend({
        commands: z.array(z.string()).optional().describe('Shell commands from this part of the guide, in order'),
      }),
      annotations: READ_ONLY,
    },
    async ({ topic, depth }) => {
      // A shortened how-to loses steps, so a brief guide is still complete for its first section.
      const refs = GUIDE_TOPICS[topic];
      const found = explain(depth === 'brief' ? refs.slice(0, 1) : refs, depth === 'brief' ? 'standard' : depth);
      const commands = shellCommands(found.passages.map((p) => p.text).join('\n\n'));
      const goDeeper =
        topic === 'setup'
          ? 'Replace <your-fork> with the person’s GitHub username after they fork the repository. The setup is done when http://localhost:3000 opens; npm run doctor explains anything that is wrong.'
          : `The whole guide: ${REPO_URL}/blob/main/CONTRIBUTING.md`;
      return reply(
        { topic, ...found, goDeeper, ...(commands.length && { commands }) },
        joined(passagesText(found.passages), cite(found.sources), goDeeper),
      );
    },
  );

  server.registerTool(
    'personalize_journey',
    {
      title: 'Personalise a contribution journey',
      description:
        'Turn what a person has chosen to share into one recommendation and one next action. Call it with whatever you already know; if the intention is missing it returns the question to ask instead of a recommendation. Every field is optional and used only for this answer. Use the person’s own words, and do not fill in anything they did not say.',
      inputSchema: z.strictObject({
        intention: z.string().trim().min(1).max(500).optional().describe('What the person said they want to accomplish, in their words. Leave it out if they have not said; do not write one for them.'),
        goal: z.enum(GOALS).optional().describe('Your reading of their intention, sent together with it. contribute: do real work. shape_foundations: challenge or improve the Manifesto or OCCE. bring_idea: a problem or proposal.'),
        skills: phrases.optional().describe('What they do well, for example ["React", "facilitation"]'),
        interests: phrases.optional().describe('What they enjoy or want to learn'),
        experience: z.enum(EXPERIENCE).optional().describe('With open source'),
        familiarity: z.enum(FAMILIARITY).optional().describe('With Chitváài'),
        collaborationStyle: z.enum(STYLES).optional().describe('guided: clear, small steps. independent: own something end to end. together: pair or discuss.'),
        areas: z.array(z.enum(AREAS)).max(AREAS.length).optional().describe('Areas they asked for'),
        guidanceDepth: z.enum(DEPTHS).optional(),
        answerNow: z.boolean().optional().describe('true when they prefer not to share more. Returns a general starting point without asking.'),
      }),
      outputSchema: z.object({
        status: z.enum(['needs_input', 'ready']),
        basedOn: z.record(z.string(), z.union([z.string(), z.array(z.string())])).describe('Exactly what was used. Do not ask for these again.'),
        questions: z.array(z.object({ about: z.string(), ask: z.string(), examples: z.array(z.string()) })).optional(),
        recommendation: z
          .object({
            title: z.string(),
            url: z.string(),
            summary: z.string(),
            why: z.string(),
            fit: z.array(z.string()),
            kind: z.enum(['opportunity', 'pathway']),
            issue: z.number().optional(),
            size: z.string().optional(),
            needsDecisionFirst: z.boolean().optional(),
            mayNeedToLearn: z.array(z.string()).optional(),
            focus: z.string().optional(),
            note: z.string().optional(),
          })
          .optional(),
        nextAction: z.object({ do: z.string(), where: z.string(), doneWhen: z.string() }).optional(),
        afterThat: z.array(z.string()).optional(),
        alternatives: z.array(z.object({ title: z.string(), url: z.string(), summary: z.string() })).optional(),
        relevantIdea: z.object({ title: z.string(), text: z.string() }).optional(),
        terms: z.string().optional(),
        listCheckedOn: z.string().optional(),
        sources: z.array(sourceSchema),
        guidance: z.string(),
        privacy: z.string(),
      }),
      annotations: READ_ONLY,
    },
    async (input) => {
      const journey = personalize(input);
      return reply(journey, journeyText(journey));
    },
  );
}

function registerResources(server: McpServer) {
  const markdown = (uri: URL, text: string) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text }] });
  const fromTopics = (title: string, refs: Parameters<typeof explain>[0]) => {
    const found = explain(refs, 'detailed');
    return joined(`# ${title}`, passagesText(found.passages), cite(found.sources));
  };
  const whole = (id: DocId) => {
    const doc = loadDoc(id);
    return joined(doc.text, cite([sourceOf(doc)]));
  };
  const add = (name: string, uri: string, title: string, description: string, read: () => string) =>
    server.registerResource(name, uri, { title, description, mimeType: 'text/markdown' }, async (u) => markdown(u, read()));

  add('mission', 'chitvaai://mission', 'Mission and vision', 'Why Chitváài exists, what it is and what it is not.', () =>
    fromTopics('Chitváài: mission and vision', [...CHITVAAI_TOPICS.mission, ...CHITVAAI_TOPICS.what_it_is_not]));
  add('manifesto', 'chitvaai://manifesto', 'Agentic Agile Manifesto', 'The full Agentic Agile Product Development Manifesto.', () => whole('manifesto'));
  add('occe-rfc-0001', 'chitvaai://occe/rfc-0001', 'OCCE: RFC-0001', 'The full RFC for the Open Collaboration Community Exchange. Proposed, version 0.1.', () => whole('rfc'));
  add('contribution-principles', 'chitvaai://contribution/principles', 'Contribution principles', 'How contributions are agreed, attributed and recognised, and what is not offered.', () =>
    fromTopics('Contribution principles', [...GUIDE_TOPICS.recognition_and_terms, ...OCCE_TOPICS.principles, ...GUIDE_TOPICS.working_with_ai]));
  add('onboarding', 'chitvaai://contribution/onboarding', 'Contributor onboarding', 'First steps, local setup and how to deliver work.', () =>
    fromTopics('Contributor onboarding', [...GUIDE_TOPICS.start, ...GUIDE_TOPICS.setup, ...GUIDE_TOPICS.deliver_work]));

  server.registerResource(
    'opportunities',
    'chitvaai://opportunities',
    { title: 'Available opportunities', description: 'Scoped contribution opportunities, as a dated snapshot of GitHub issues.', mimeType: 'application/json' },
    async (uri) => {
      const { checkedOn, opportunities } = loadSnapshot();
      const body = { freshness: freshness(checkedOn), opportunities: opportunities.map(({ tags: _tags, ...o }) => ({ ...o, url: issue(o.number) })) };
      return { contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(body, null, 2) }] };
    },
  );
}

function registerPrompts(server: McpServer) {
  server.registerPrompt(
    'start',
    {
      title: 'Start exploring Chitváài',
      description: 'Begin with what you want. Your agent explains the essentials, asks about you, then suggests one next step.',
      argsSchema: z.object({
        about_me: z.string().trim().max(500).optional().describe('Optional: what you want, do well or enjoy, in your own words'),
      }),
    },
    ({ about_me }) => ({
      description: 'An intent-first introduction to Chitváài',
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: about_me
              ? `${FIRST_MESSAGE}\n\nAbout me, so you need not ask again: ${about_me}`
              : FIRST_MESSAGE,
          },
        },
      ],
    }),
  );
}
