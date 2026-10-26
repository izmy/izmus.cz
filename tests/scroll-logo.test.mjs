import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const component = await readFile(new URL('../src/components/FloatingLogo.astro', import.meta.url), 'utf8');
const script = component.match(/<script\b[^>]*>([\s\S]*?)<\/script>/)[1];

function browser({ reduced = false, scroll = 0 } = {}) {
  const events = {};
  const frames = new Map();
  const animations = [];
  let nextFrame = 0;
  let reads = 0;
  let motionChange;
  const classes = () => {
    const values = new Set();
    return {
      add: (name) => values.add(name),
      toggle: (name, enabled) => enabled ? values.add(name) : values.delete(name),
      contains: (name) => values.has(name),
    };
  };
  const root = { clientWidth: 390 };
  const motion = { matches: reduced, addEventListener: (_, callback) => { motionChange = callback; } };
  const window = {
    scrollY: scroll,
    matchMedia: () => motion,
    addEventListener: (name, callback) => { events[name] = callback; },
  };
  const normalRect = () => ({ width: root.clientWidth - 32, height: (root.clientWidth - 32) * .112, left: 16, top: 72 - window.scrollY });
  const title = {
    classList: classes(),
    querySelector: () => logo,
    getBoundingClientRect: () => { reads++; return normalRect(); },
  };
  const logo = {
    classList: classes(),
    style: { removeProperty(key) { delete this[key]; } },
    getBoundingClientRect: () => title.classList.contains('logo-is-floating')
      ? { width: 148, height: 148 * .112, left: (root.clientWidth - 148) / 2, top: 22 }
      : normalRect(),
    animate: (keyframes, options) => {
      const animation = { keyframes, options, cancel() { this.cancelled = true; } };
      animations.push(animation);
      return animation;
    },
  };
  runInNewContext(script, {
    window,
    document: { documentElement: root, querySelector: () => title },
    requestAnimationFrame: (callback) => { frames.set(++nextFrame, callback); return nextFrame; },
  });
  return {
    logo, title, root, frames, animations,
    reads: () => reads,
    scroll: (value) => { window.scrollY = value; events.scroll(); },
    resize: () => events.resize(),
    motion: (value) => { motion.matches = value; motionChange(); },
    flush: () => { const pending = [...frames.values()]; frames.clear(); pending.forEach((callback) => callback()); },
  };
}

test('logo scrolls normally until only 24 pixels remain, then animates once', () => {
  const page = browser();
  page.scroll(50);
  page.flush();
  assert(!page.title.classList.contains('logo-is-floating'));
  assert.equal(page.logo.style.transform, undefined);
  assert.equal(page.animations.length, 0);
  page.scroll(110);
  page.flush();
  assert(page.title.classList.contains('logo-is-floating'));
  assert.equal(page.animations.length, 1);
  assert.equal(page.animations[0].options.duration, 280);
  assert.match(page.logo.style.transform, /translate3d\(121px, 22px, 0\)/);
  page.scroll(500);
  page.scroll(700);
  assert.equal(page.frames.size, 1);
  page.flush();
  assert.equal(page.animations.length, 1);
  assert.equal(page.frames.size, 0);
});

test('threshold hysteresis avoids flicker and returning up restores normal layout', () => {
  const page = browser();
  page.scroll(110);
  page.flush();
  page.scroll(85);
  page.flush();
  assert.equal(page.animations.length, 1);
  page.scroll(60);
  page.flush();
  assert(!page.title.classList.contains('logo-is-floating'));
  assert.equal(page.logo.style.transform, undefined);
  assert.equal(page.logo.style.width, undefined);
  assert.equal(page.animations.length, 2);
  assert.equal(page.animations[1].keyframes[1].transform, 'none');
});

test('height-only resizing does not remeasure; rotation updates the compact position', () => {
  const page = browser({ scroll: 500 });
  assert.equal(page.reads(), 1);
  page.resize();
  page.resize();
  assert.equal(page.frames.size, 0);
  page.root.clientWidth = 844;
  page.resize();
  page.flush();
  assert.equal(page.reads(), 2);
  assert.equal(page.logo.style.width, '812px');
  assert.match(page.logo.style.transform, /translate3d\(348px, 22px, 0\)/);
  assert.equal(page.animations.length, 0);
});

test('restored scroll positions and reduced motion work without an entry animation', () => {
  const restored = browser({ scroll: 500 });
  assert(restored.logo.classList.contains('is-mini'));
  assert.equal(restored.animations.length, 0);
  const reduced = browser({ reduced: true });
  reduced.scroll(500);
  reduced.flush();
  assert(reduced.logo.classList.contains('is-mini'));
  assert.equal(reduced.animations.length, 0);
  reduced.scroll(0);
  reduced.flush();
  assert.equal(reduced.logo.style.transform, undefined);
});
