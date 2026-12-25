/**
 * Google Analytics for Chitváài, through the Firebase project's own web stream.
 *
 * Nothing is loaded from Google, and no cookie of Google's is set, until the visitor says yes.
 * Google's tag is used directly: the Firebase SDK would load the same tag to the same stream,
 * with a dependency and more script. Why, and what else was considered: docs/decisions/0012.
 */
import type { Events } from './events.ts';

/** The Firebase web app's measurement ID. Public, like the rest of a Firebase web config. */
export const MEASUREMENT_ID = 'G-ZZ8LBTJG6P';

/** The visitor's answer. A cookie, so that chitvaai.com and app.chitvaai.com ask once between them. */
const COOKIE = 'chitvaai-analytics';
/** How long an answer lasts, and Google's cookies with it. After that we ask again. */
const DAYS = 180;
/** Set to '1' in localStorage to test: works on any host, and shows the events in DebugView. */
const DEBUG = 'chitvaai-analytics-debug';
const HOSTS = ['chitvaai.com', 'www.chitvaai.com', 'app.chitvaai.com'];

export type Answer = 'yes' | 'no';

const debugging = () => {
  try {
    return localStorage.getItem(DEBUG) === '1';
  } catch {
    return false;
  }
};

/** The browser already says no for them: Global Privacy Control, or its older form, Do Not Track. */
export function refusedByBrowser(nav: Navigator & { globalPrivacyControl?: boolean } = navigator): boolean {
  return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
}

/** Previews, forks and local copies are not counted. */
const countedHere = () => HOSTS.includes(location.hostname) || debugging();

export function answer(cookies = document.cookie): Answer | undefined {
  return cookies.match(/(?:^|; )chitvaai-analytics=(yes|no)(?:;|$)/)?.[1] as Answer | undefined;
}

export const mayAsk = () => countedHere() && !refusedByBrowser() && !answer();
export const mayCount = () => countedHere() && !refusedByBrowser() && answer() === 'yes';

const domain = () => (/(^|\.)chitvaai\.com$/.test(location.hostname) ? '; Domain=chitvaai.com' : '');

const CAMPAIGN = /^utm_(source|medium|campaign|content|term|id)$/;

/**
 * An address without what people put in it: a round's name (?round=) is something someone typed.
 * Campaign tags stay, because they say which of our links was followed.
 */
export function cleanLocation(href: string): string {
  const url = new URL(href);
  const kept = new URLSearchParams([...url.searchParams].filter(([key]) => CAMPAIGN.test(key)));
  return url.origin + url.pathname + (kept.size ? `?${kept}` : '');
}

/** Where they came from: the page if it was one of ours, only the site if it was not. */
export function cleanReferrer(referrer: string): string {
  if (!URL.canParse(referrer)) return '';
  const url = new URL(referrer);
  return HOSTS.includes(url.hostname) || url.host === location.host ? url.origin + url.pathname : `${url.origin}/`;
}

type Tag = Window & { dataLayer?: unknown[] } & Record<string, unknown>;

/** Google's tag reads `arguments` objects, not arrays. */
function gtag(..._: unknown[]): void {
  ((window as unknown as Tag).dataLayer ??= []).push(arguments);
}

let title: string | undefined;
let loaded = false;
let counting = false;
const seen = new Set<string>();

function send([name, params]: [keyof Events, object]): void {
  if (!counting) return;
  // The answer may have changed in another tab, or run out.
  if (!mayCount()) return stop();
  if (name === 'feature_use') {
    const key = JSON.stringify(params);
    if (seen.has(key)) return;
    seen.add(key);
  }
  event(name, params);
}

/** An event for Google's tag. While testing, marked so that it shows in DebugView. */
const event = (name: string, params: object = {}) => gtag('event', name, debugging() ? { ...params, debug_mode: true } : params);

function load(): void {
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  // All settings go in `set`, before 'js': the tag ignores the ones in `config` (ADR-0012), and would
  // send a page_view of its own, with the whole address, as it starts.
  gtag('set', {
    page_location: cleanLocation(location.href),
    page_referrer: cleanReferrer(document.referrer),
    page_title: title ?? document.title,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: DAYS * 86400,
    cookie_update: false,
  });
  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID);
  event('page_view');
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  // Blocked or offline: the page carries on, and the events wait in a list no one reads.
  document.head.append(script);
  // Back or forward to a page the browser kept as it was: nothing loads again, but it is a view.
  addEventListener('pageshow', (e) => e.persisted && counting && event('page_view'));
  document.addEventListener('visibilitychange', () => counting && !document.hidden && !mayCount() && stop());
}

function begin(): void {
  counting = true;
  (window as unknown as Tag)[`ga-disable-${MEASUREMENT_ID}`] = false;
  if (!loaded) load();
  loaded = true;
}

/** Stops at once, and removes the cookies Google's tag set. */
function stop(): void {
  counting = false;
  (window as unknown as Tag)[`ga-disable-${MEASUREMENT_ID}`] = true;
  for (const [name] of document.cookie.split('; ').map((c) => c.split('='))) {
    if (/^_ga(_|$)/.test(name)) for (const d of [domain(), '']) document.cookie = `${name}=; Max-Age=0; Path=/${d}`;
  }
}

/**
 * Call once per page. Counts if the visitor has agreed; otherwise forgets what happened so far.
 * Give `pageTitle` where the page's own title can hold something a person wrote.
 */
export function startAnalytics(pageTitle?: string): void {
  title = pageTitle;
  const waiting = window.chitvaaiEvents;
  window.chitvaaiEvents = { push: send };
  if (!mayCount()) return;
  begin();
  if (Array.isArray(waiting)) waiting.forEach(send);
}

/** Keeps the visitor's answer and acts on it. What they did before saying yes is not sent. */
export function setAnswer(choice: Answer): void {
  document.cookie = `${COOKIE}=${choice}; Max-Age=${DAYS * 86400}; Path=/; SameSite=Lax${domain()}${location.protocol === 'https:' ? '; Secure' : ''}`;
  if (mayCount()) begin();
  else stop();
}
