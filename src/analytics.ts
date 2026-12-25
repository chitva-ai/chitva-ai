/**
 * Visit statistics for the Map and the Live Art Stage, for people who say yes (ADR-0012).
 * main.tsx fetches this file once the app is up, and nothing in the app waits for it.
 * An answer given on chitvaai.com counts here too, and the other way round.
 */
import { startAnalytics } from '../packages/analytics/analytics';
import { askToCount } from '../packages/analytics/ask';

const stage = /^\/stage\/?$/.test(location.pathname);
// The stage puts the session's title, which a person wrote, in the page's own.
startAnalytics(stage ? 'Live Art Stage · Chitváài' : undefined);
// Not over an artwork in the making. On the Map, above the canvas toolbar.
if (!stage) askToCount('https://chitvaai.com/privacy', '3.75rem');
