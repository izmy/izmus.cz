import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const component = await readFile(new URL('../src/components/ThemeInit.astro', import.meta.url), 'utf8');
const script = component.match(/<script\b[^>]*>([\s\S]*?)<\/script>/)[1];

function browser({ light = false, saved = null, blockedStorage = false, viewTransitions = false, reducedMotion = false } = {}) {
  const events = {};
  const windowEvents = {};
  let systemChange;
  const root = { dataset: {} };
  class Element {
    constructor(theme) { this.dataset = { themeChoice: theme }; this.attributes = {}; }
    closest() { return this; }
    setAttribute(key, value) { this.attributes[key] = value; }
  }
  const buttons = [new Element('solarpunk'), new Element('cyberpunk')];
  const control = { hidden: true };
  const meta = new Element();
  const system = { matches: light, addEventListener: (_, fn) => { systemChange = fn; } };
  const storage = new Map(saved === null ? [] : [['izmus-theme', saved]]);
  const transitions = [];
  runInNewContext(script, {
    Element,
    document: {
      documentElement: root,
      startViewTransition: viewTransitions ? (update) => {
        update();
        const transition = { skipped: false, skipTransition() { this.skipped = true; }, finished: Promise.resolve() };
        transitions.push(transition);
        return transition;
      } : undefined,
      querySelector: () => meta,
      querySelectorAll: (selector) => selector === '[data-theme-choice]' ? buttons : [control],
      addEventListener: (name, fn) => { events[name] = fn; },
    },
    window: {
      matchMedia: (query) => query === '(prefers-reduced-motion: reduce)' ? { matches: reducedMotion } : system,
      addEventListener: (name, fn) => { windowEvents[name] = fn; },
    },
    localStorage: {
      getItem: (key) => { if (blockedStorage) throw Error('blocked'); return storage.get(key); },
      setItem: (key, value) => { if (blockedStorage) throw Error('blocked'); storage.set(key, value); },
    },
  });
  return {
    root, buttons, control, meta, storage,
    transitions,
    ready: () => events.DOMContentLoaded(),
    click: (theme) => events.click({ target: buttons.find((button) => button.dataset.themeChoice === theme) }),
    system: (light) => { system.matches = light; systemChange(); },
    sync: (value) => windowEvents.storage({ key: 'izmus-theme', newValue: value }),
  };
}

test('system preference is applied before page content and follows system changes', () => {
  const page = browser({ light: true });
  assert.equal(page.root.dataset.theme, 'solarpunk');
  page.ready();
  assert.equal(page.control.hidden, false);
  assert.equal(page.buttons[0].attributes['aria-pressed'], 'true');
  page.system(false);
  assert.equal(page.root.dataset.theme, 'cyberpunk');
  assert.equal(page.meta.attributes.content, '#0d0914');
});

test('theme crossfades only on changes, skips interrupted transitions and respects reduced motion', () => {
  const page = browser({ light: true, viewTransitions: true });
  page.ready();
  page.click('solarpunk');
  assert.equal(page.transitions.length, 0);
  page.click('cyberpunk');
  assert.equal(page.transitions.length, 1);
  assert.equal(page.root.dataset.theme, 'cyberpunk');
  page.click('solarpunk');
  assert.equal(page.transitions.length, 2);
  assert.equal(page.transitions[0].skipped, true);
  assert.equal(page.root.dataset.theme, 'solarpunk');
  const reduced = browser({ viewTransitions: true, reducedMotion: true });
  reduced.click('solarpunk');
  assert.equal(reduced.transitions.length, 0);
  assert.equal(reduced.root.dataset.theme, 'solarpunk');
});

test('manual choice is saved, survives navigation and takes priority over the system', () => {
  const page = browser({ light: true });
  page.click('cyberpunk');
  assert.equal(page.storage.get('izmus-theme'), 'cyberpunk');
  page.system(true);
  assert.equal(page.root.dataset.theme, 'cyberpunk');
  const nextPage = browser({ light: true, saved: page.storage.get('izmus-theme') });
  assert.equal(nextPage.root.dataset.theme, 'cyberpunk');
  nextPage.sync('solarpunk');
  assert.equal(nextPage.root.dataset.theme, 'solarpunk');
});

test('blocked storage and invalid preferences do not break theme switching', () => {
  const invalid = browser({ light: true, saved: 'unexpected' });
  assert.equal(invalid.root.dataset.theme, 'solarpunk');
  const blocked = browser({ blockedStorage: true });
  blocked.click('solarpunk');
  blocked.ready();
  assert.equal(blocked.root.dataset.theme, 'solarpunk');
  assert.equal(blocked.buttons[0].attributes['aria-pressed'], 'true');
});
