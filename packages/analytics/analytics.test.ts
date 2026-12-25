import assert from 'node:assert/strict';
import test from 'node:test';
import { MEASUREMENT_ID, answer, cleanLocation, cleanReferrer, refusedByBrowser } from './analytics.ts';
import { track } from './events.ts';

/** Just enough of a browser page. Each visit gets a fresh copy of the module, as a page load does. */
async function visit({ url = 'https://chitvaai.com/', cookies = '', referrer = '', gpc = false, debug = false, before = () => {} } = {}) {
  const jar = new Map(cookies.split('; ').filter(Boolean).map((c) => c.split('=') as [string, string]));
  const listeners: Record<string, ((e: object) => void)[]> = {};
  const listen = (type: string, fn: (e: object) => void) => (listeners[type] ??= []).push(fn);
  const scripts: { src: string }[] = [];
  const written: string[] = [];
  const window = { chitvaaiEvents: undefined, dataLayer: undefined as IArguments[] | undefined } as Record<string, unknown>;
  Object.assign(globalThis, {
    window,
    location: new URL(url),
    localStorage: { getItem: (key: string) => (debug && key === 'chitvaai-analytics-debug' ? '1' : null) },
    addEventListener: listen,
    document: {
      title: 'A page',
      referrer,
      hidden: false,
      addEventListener: listen,
      createElement: () => ({}),
      head: { append: (s: { src: string }) => scripts.push(s) },
      get cookie() {
        return [...jar].map((c) => c.join('=')).join('; ');
      },
      set cookie(line: string) {
        written.push(line);
        const [name, value] = line.split(';')[0].split('=');
        if (/Max-Age=0/.test(line)) jar.delete(name);
        else jar.set(name, value);
      },
    },
  });
  Object.defineProperty(globalThis, 'navigator', { value: { globalPrivacyControl: gpc }, configurable: true });
  before();
  const analytics = (await import(`./analytics.ts?visit=${Math.random()}`)) as typeof import('./analytics.ts');
  const calls = () => ((window.dataLayer as IArguments[]) ?? []).map((a) => [...a]);
  const views = () => calls().filter(([kind, name]) => kind === 'event' && name === 'page_view').length;
  const events = () => calls().filter(([kind, name]) => kind === 'event' && name !== 'page_view').map(([, name, params]) => [name, params]);
  return { analytics, scripts, written, calls, views, events, jar, window, fire: (type: string, e: object) => listeners[type]?.forEach((fn) => fn(e)) };
}

const start = { game: 'dawnline', way: 'beginner' };

test('nothing is loaded and nothing is kept until the visitor says yes', async () => {
  for (const cookies of ['', 'chitvaai-analytics=no', 'chitvaai-analytics=maybe']) {
    const v = await visit({ cookies, before: () => track('game_start', start) });
    v.analytics.startAnalytics();
    track('game_start', start);
    assert.deepEqual([v.scripts, v.calls(), v.written], [[], [], []], cookies);
  }
});

test('with a yes: one clean page_view, with every setting made before the tag starts', async () => {
  const v = await visit({ cookies: 'chitvaai-analytics=yes', url: 'https://chitvaai.com/play/dawnline?round=Grandma&utm_source=linkedin#expert', referrer: 'https://chitvaai.com/play?said=calm' });
  v.analytics.startAnalytics();
  const calls = v.calls();
  assert.deepEqual(calls.map(([kind]) => kind), ['consent', 'set', 'js', 'config', 'event']);
  assert.deepEqual(calls[0][2], { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  const { page_location, page_referrer, page_title, send_page_view, cookie_expires } = calls[1][1];
  assert.deepEqual([page_location, page_referrer, page_title], ['https://chitvaai.com/play/dawnline?utm_source=linkedin', 'https://chitvaai.com/play', 'A page']);
  assert.deepEqual([send_page_view, cookie_expires], [false, 180 * 86400], '/privacy promises 180 days');
  assert.deepEqual(calls[3], ['config', MEASUREMENT_ID], 'the tag ignores settings given here');
  assert.deepEqual(calls[4], ['event', 'page_view', {}], 'no debug_mode: false would count as debugging too');
  assert.equal(v.scripts.length, 1);
  assert.ok(!JSON.stringify(calls).includes('Grandma'));
});

test('a page can give its own title, where the real one may hold what a person wrote', async () => {
  const v = await visit({ cookies: 'chitvaai-analytics=yes', url: 'https://app.chitvaai.com/stage' });
  v.analytics.startAnalytics('Live Art Stage');
  assert.equal(v.calls()[1][1].page_title, 'Live Art Stage');
});

test('what happened while the page was loading is sent once, in order', async () => {
  const v = await visit({ cookies: 'chitvaai-analytics=yes', before: () => track('game_start', start) });
  v.analytics.startAnalytics();
  track('round_step', { ...start, step: 1 });
  assert.deepEqual(v.events(), [['game_start', start], ['round_step', { ...start, step: 1 }]]);
});

test('saying yes counts from then on, not what came before', async () => {
  const v = await visit({ before: () => track('game_start', start) });
  v.analytics.startAnalytics();
  assert.equal(v.analytics.mayAsk(), true);
  track('game_start', start);
  v.analytics.setAnswer('yes');
  track('round_complete', start);
  assert.deepEqual(v.events(), [['round_complete', start]]);
  assert.equal(v.analytics.mayAsk(), false);
  assert.match(v.written[0], /^chitvaai-analytics=yes; Max-Age=15552000; Path=\/; SameSite=Lax; Domain=chitvaai\.com; Secure$/);
});

test('saying no later stops at once and removes the cookies; yes again resumes without a second tag', async () => {
  const v = await visit({ cookies: 'chitvaai-analytics=yes; _ga=GA1.1.1.1; _ga_ZZ8LBTJG6P=GS2.1; other=1' });
  v.analytics.startAnalytics();
  v.analytics.setAnswer('no');
  track('game_start', start);
  assert.deepEqual(v.events(), []);
  assert.deepEqual([...v.jar.keys()], ['chitvaai-analytics', 'other']);
  assert.equal(v.window[`ga-disable-${MEASUREMENT_ID}`], true);
  v.analytics.setAnswer('yes');
  track('game_start', start);
  assert.equal(v.window[`ga-disable-${MEASUREMENT_ID}`], false);
  assert.deepEqual([v.events().length, v.scripts.length], [1, 1]);
});

test('an answer changed in another tab is noticed', async () => {
  const v = await visit({ cookies: 'chitvaai-analytics=yes; _ga=1' });
  v.analytics.startAnalytics();
  v.jar.set('chitvaai-analytics', 'no');
  v.fire('visibilitychange', {});
  assert.equal(v.jar.has('_ga'), false);
  track('game_start', start);
  assert.deepEqual(v.events(), []);
});

test('trying the same thing twice on a page counts once; playing twice counts twice', async () => {
  const v = await visit({ cookies: 'chitvaai-analytics=yes' });
  v.analytics.startAnalytics();
  for (let i = 0; i < 3; i++) track('feature_use', { feature: 'origins' });
  track('feature_use', { feature: '3d_view' });
  for (let i = 0; i < 2; i++) track('game_start', start);
  assert.deepEqual(v.events().map(([name]) => name), ['feature_use', 'feature_use', 'game_start', 'game_start']);
});

test('coming back to a kept page is a view; a first showing is not a second one', async () => {
  const v = await visit({ cookies: 'chitvaai-analytics=yes' });
  v.analytics.startAnalytics();
  v.fire('pageshow', { persisted: false });
  assert.equal(v.views(), 1);
  v.fire('pageshow', { persisted: true });
  assert.equal(v.views(), 2);
});

test('previews, forks and local copies are neither asked nor counted, unless someone is testing', async () => {
  for (const url of ['https://chitva-ai--pr-1-abc.web.app/', 'http://localhost:4321/', 'https://notchitvaai.com/', 'https://chitva.ai.studio/']) {
    const v = await visit({ url, cookies: 'chitvaai-analytics=yes' });
    v.analytics.startAnalytics();
    assert.equal(v.scripts.length, 0, url);
    assert.equal((await visit({ url })).analytics.mayAsk(), false, url);
  }
  const v = await visit({ url: 'http://localhost:4321/', cookies: 'chitvaai-analytics=yes', debug: true });
  v.analytics.startAnalytics();
  assert.deepEqual(v.calls()[4], ['event', 'page_view', { debug_mode: true }]);
});

test('a browser that says no is believed, and not asked', async () => {
  assert.equal(refusedByBrowser({ doNotTrack: '1' } as Navigator), true);
  const v = await visit({ cookies: 'chitvaai-analytics=yes', gpc: true });
  v.analytics.startAnalytics();
  assert.deepEqual([v.scripts, v.analytics.mayAsk()], [[], false]);
});

test('addresses lose what people put in them', async () => {
  await visit();
  assert.equal(cleanLocation('https://chitvaai.com/play?round=x&fbclid=1#create'), 'https://chitvaai.com/play');
  assert.equal(cleanLocation('https://chitvaai.com/?utm_source=a&utm_medium=b&utm_evil=c'), 'https://chitvaai.com/?utm_source=a&utm_medium=b');
  assert.equal(cleanReferrer('https://www.google.com/search?q=secret'), 'https://www.google.com/');
  assert.equal(cleanReferrer('https://app.chitvaai.com/stage?x=1'), 'https://app.chitvaai.com/stage');
  assert.equal(cleanReferrer(''), '');
  assert.equal(answer('a=1; chitvaai-analytics=yes'), 'yes');
  assert.equal(answer('not-chitvaai-analytics=yes'), undefined);
});
