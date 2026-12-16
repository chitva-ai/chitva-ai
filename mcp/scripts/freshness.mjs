// npm run freshness (maintainers): compare knowledge/opportunities.json with the
// open issues labelled "opportunity" on GitHub. It only reads public data and
// changes nothing. The server itself never uses the network.
import { readFileSync } from 'node:fs';

const API = 'https://api.github.com/repos/chitva-ai/chitva-ai/issues?labels=opportunity&state=open&per_page=100';
const { checkedOn, opportunities } = JSON.parse(readFileSync(new URL('../knowledge/opportunities.json', import.meta.url), 'utf8'));

const res = await fetch(API, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15_000) });
if (!res.ok) {
  console.error(`GitHub answered ${res.status}. Try again later.`);
  process.exit(2);
}
const found = await res.json();
if (found.length === 100) {
  console.error('GitHub returned a full page of 100, so there may be more. Add paging to this script before relying on it.');
  process.exit(2);
}
const live = new Map(found.filter((i) => !i.pull_request).map((i) => [i.number, i]));
const listed = new Map(opportunities.map((o) => [o.number, o]));

const notes = [];
for (const [n, o] of listed) {
  const issue = live.get(n);
  if (!issue) notes.push(`#${n} "${o.title}" is no longer open: remove it.`);
  else {
    if (issue.assignees.length && o.availability !== 'in_review') notes.push(`#${n} is assigned: mark it in_review or remove it.`);
    const first = issue.labels.some((l) => l.name === 'good first issue');
    if (first !== o.goodFirstIssue) notes.push(`#${n} goodFirstIssue should be ${first}.`);
  }
}
for (const [n, i] of live) if (!listed.has(n)) notes.push(`#${n} "${i.title}" is missing: add it.`);

if (notes.length) {
  console.log(`Snapshot of ${checkedOn} differs from GitHub:\n${notes.map((s) => `- ${s}`).join('\n')}`);
  process.exit(1);
}
console.log(`Snapshot of ${checkedOn} matches GitHub (${live.size} open opportunities). Also check for open pull requests that close one, then update checkedOn.`);
