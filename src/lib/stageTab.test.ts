import assert from 'node:assert/strict';
import test from 'node:test';
import { openStageTab, STAGE_TAB } from './stageTab';

const ORIGIN = 'https://app.example';
const STAGE = `${ORIGIN}/stage`;
const MAP = `${ORIGIN}/`;

interface FakeTab {
  closed: boolean;
  focused: number;
  replaced: string;
  location: { href: string; replace(url: string): void };
  focus(): void;
}

function fakeTab(href: string): FakeTab {
  const tab: FakeTab = {
    closed: false,
    focused: 0,
    replaced: '',
    location: {
      href,
      replace(url: string) {
        tab.replaced = url;
        tab.location.href = url;
      },
    },
    focus() {
      tab.focused++;
    },
  };
  return tab;
}

/**
 * A browser like the real one: asking for a named tab that doesn't exist opens a
 * blank one with that name; `_blank` opens the address; blocked pop-ups give null.
 */
function fakeBrowser({ named = null as FakeTab | null, blocked = false } = {}) {
  const calls: Array<[string, string]> = [];
  const opened: FakeTab[] = [];
  const browser = {
    calls,
    opened,
    get named() {
      return named;
    },
    win: {
      location: { origin: ORIGIN, href: MAP },
      open(url: string, target: string) {
        calls.push([url, target]);
        if (blocked) return null;
        if (target === STAGE_TAB && named && !named.closed) return named;
        const tab = fakeTab(url || 'about:blank');
        opened.push(tab);
        if (target === STAGE_TAB) named = tab;
        return tab;
      },
    },
  };
  return browser;
}

/** Runs one open (or several) in `browser`, then closes its tabs, so the next test starts clean. */
function inBrowser(browser: ReturnType<typeof fakeBrowser>, run: () => void) {
  const g = globalThis as { window?: unknown };
  const previous = g.window;
  g.window = browser.win;
  try {
    run();
  } finally {
    g.window = previous;
    for (const tab of [...browser.opened, browser.named]) if (tab) tab.closed = true;
  }
}

test('the first open loads the stage in a new named tab', () => {
  const browser = fakeBrowser();
  inBrowser(browser, openStageTab);
  assert.deepEqual(browser.calls, [['', STAGE_TAB]]);
  assert.equal(browser.opened[0]!.replaced, STAGE);
});

test('an open stage tab is focused, not reloaded or duplicated', () => {
  const browser = fakeBrowser({ named: fakeTab(STAGE) });
  inBrowser(browser, openStageTab);
  assert.equal(browser.named!.focused, 1);
  assert.equal(browser.named!.replaced, '');
  assert.equal(browser.calls.length, 1);
});

test('a stage tab that went back to the map is never navigated away', () => {
  const browser = fakeBrowser({ named: fakeTab(MAP) });
  inBrowser(browser, openStageTab);
  assert.equal(browser.named!.replaced, '');
  assert.deepEqual(browser.calls[1], [STAGE, '_blank']);
});

test('the tab that replaced it is reused by later opens', () => {
  const browser = fakeBrowser({ named: fakeTab(MAP) });
  inBrowser(browser, () => {
    openStageTab();
    openStageTab();
    openStageTab();
  });
  assert.equal(browser.opened.length, 1, 'one replacement, not one per open');
  assert.equal(browser.opened[0]!.focused, 2);
  assert.equal(browser.named!.replaced, '', 'the map tab is still never navigated away');
});

test('a replacement that was closed, or left the stage, is not reused', () => {
  const browser = fakeBrowser({ named: fakeTab(MAP) });
  inBrowser(browser, () => {
    openStageTab();
    browser.opened[0]!.closed = true;
    openStageTab();
    browser.opened[1]!.location.href = MAP;
    openStageTab();
  });
  assert.equal(browser.opened.length, 3);
  assert.equal(browser.opened[1]!.replaced, '', 'a replacement that went back to the map is left alone');
});

test('refused pop-ups never navigate this tab', () => {
  const browser = fakeBrowser({ blocked: true });
  inBrowser(browser, openStageTab);
  assert.deepEqual(browser.calls, [['', STAGE_TAB], [STAGE, '_blank']]);
  assert.equal(browser.win.location.href, MAP);
});
