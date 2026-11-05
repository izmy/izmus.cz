import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';

const component = await readFile(new URL('../src/components/ArticleShare.astro', import.meta.url), 'utf8');
const script = stripTypeScriptTypes(component.match(/<script>([\s\S]*?)<\/script>/)[1]);
function setup(navigator) {
  const listeners = {};
  const copy = { hidden: true, dataset: { tooltip: 'Kopírovat odkaz' }, addEventListener: (name, fn) => { listeners[name] = fn; }, click: () => listeners.click() };
  const status = { textContent: '' };
  const input = { focused: false, selected: false, focus() { this.focused = true; }, select() { this.selected = true; } };
  const fallback = { hidden: true, querySelector: () => input };
  const elements = { '[data-share-copy]': copy, '.share-status': status, '.share-fallback': fallback };
  const panel = { hidden: true, dataset: { title: 'Český článek', url: 'https://izmus.cz/test/' }, querySelector: (s) => elements[s] };
  let reset;
  runInNewContext(script, { document: { querySelectorAll: () => [panel] }, navigator, Error, setTimeout: (fn) => { reset = fn; return 1; }, clearTimeout() {} });
  return { panel, copy, status, fallback, input, reset: () => reset(), leave: (pointerType) => listeners.pointerleave({ pointerType }) };
}

test('copy works without native sharing and reports success only after writing the canonical URL', async () => {
  let copied;
  const ui = setup({ clipboard: { writeText: async (url) => { copied = url; } } });
  assert.equal(ui.copy.hidden, false);
  await ui.copy.click();
  assert.equal(copied, 'https://izmus.cz/test/');
  assert.equal(ui.status.textContent, 'Zkopírováno');
  assert.equal(ui.copy.dataset.tooltip, 'Zkopírováno');
  assert.equal(ui.copy.dataset.copied, 'true');
  ui.leave('touch');
  assert.equal(ui.copy.dataset.copied, 'true');
  ui.leave('mouse');
  assert.equal(ui.copy.dataset.copied, undefined);
  ui.reset();
  assert.equal(ui.copy.dataset.tooltip, 'Kopírovat odkaz');
  assert.equal(ui.copy.dataset.copied, undefined);
});

test('blocked or unavailable clipboard exposes a selected URL for manual copying', async () => {
  for (const navigator of [{}, { clipboard: { writeText: async () => { throw Error('Denied'); } } }]) {
    const ui = setup(navigator);
    await ui.copy.click();
    assert.equal(ui.fallback.hidden, false);
    assert.equal(ui.input.focused && ui.input.selected, true);
    assert.notEqual(ui.status.textContent, 'Zkopírováno');
  }
});
