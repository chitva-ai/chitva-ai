// npm run demo: the whole journey through a real MCP connection, as an agent
// would drive it. The person here is an example; pass your own words to try it:
//   npm run demo -- "I want to help with testing" "Python, test automation"
import { requireReady } from '../bin/preflight.mjs';

requireReady();
const { openChitanion } = await import('./client.mjs');
const [intention = 'I want to contribute to something meaningful and work in the open', skills = 'React, accessibility'] = process.argv.slice(2);

const client = await openChitanion();
let step = 0;
const call = async (why, name, args) => {
  const result = await client.callTool({ name, arguments: args });
  console.log(`\n${'─'.repeat(78)}\n${(step += 1)}. ${why}\n   ${name} ${JSON.stringify(args)}\n${'─'.repeat(78)}\n${result.content[0].text}`);
  if (result.isError) process.exitCode = 1;
  return result.structuredContent;
};

console.log(`Connected to ${client.getServerVersion().title} ${client.getServerVersion().version} over ${process.env.CHITANION_URL ?? 'stdio'} (MCP ${client.getNegotiatedProtocolVersion()})`);
await call('Explain Chitváài', 'discover_chitvaai', { depth: 'brief' });
await call('Explore the Manifesto', 'explore_manifesto', { principle: 2 });
await call('Explore OCCE, and the opportunity behind it', 'explore_occe', { depth: 'brief' });
await call('Intent first: nothing is recommended before the person has said what they want', 'personalize_journey', {});
const journey = await call('The person shares an intention and what they bring', 'personalize_journey', {
  intention,
  skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
});
await call('Follow the setup guide', 'get_contributor_guide', { topic: 'setup', depth: 'brief' });
if (journey?.nextAction) console.log(`\nOne next action: ${journey.nextAction.do}\n${journey.nextAction.where}`);
await client.close();
