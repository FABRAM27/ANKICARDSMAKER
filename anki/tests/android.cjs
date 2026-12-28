// Run with node --test anki/tests/android.cjs. Chromium simulates the Android API.
// Reference: AnkiDroid v2.25.3, assets/scripts/js-api.js and JavaScriptTTS.kt.
// Optionally set ANKIDROID_JS_API to a local copy of that release's js-api.js
// to exercise its request serialization against the same mock Android engine.
const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
});
after(async () => browser?.close());

const read = file => fs.readFileSync(path.join(__dirname, '..', 'LL2', file), 'utf8');
const values = {
  ID: 'synthetic-secret', Deck: 'Example::Secret',
  Front: 'en-US•A “boat” | a ship', Back: 'nb-NO•En båt • et skip'
};
const cue = ['en-US', 'A “boat” | a ship', 0];
const answer = ['nb-NO', 'En båt • et skip', 0];

async function show(page, side, fields = values) {
  const html = read(side + '.html')
    .replace(/{{#(Front|Back)}}([\s\S]*?){{\/\1}}/g, '$2')
    .replace(/{{(Front|Back|ID|Deck)}}/g, (_, name) => fields[name]);
  await page.evaluate(html => {
    document.body.replaceChildren(document.createRange().createContextualFragment(html));
  }, html);
}

// As in the classic reviewer, the class is a global lexical binding, not window.AnkiDroidJS.
class AnkiDroidJS {
  static init({ version, developer }) {
    bridge.inits.push([version, Boolean(developer)]);
    return new AnkiDroidJS();
  }
  async ankiTtsSetLanguage(tag) {
    const b = window.bridge;
    b.languages.push(tag);
    if (b.hold) {
      b.hold = false;
      await new Promise(resolve => { b.release = resolve; });
    }
    b.locale = tag.replace('_', '-');
    return { success: !b.invalid, value: b.support ?? 1 };
  }
  async ankiTtsSpeak(text, queueMode) {
    const b = window.bridge;
    b.native.push([b.locale, text, queueMode]);
    b.speaking = !b.rejected;
    return { success: true, value: b.rejected ? -1 : 0 };
  }
  async ankiTtsIsSpeaking() {
    return { success: true, value: bridge.speaking };
  }
  async ankiTtsStop() {
    bridge.speaking = false;
    bridge.stops++;
    return { success: true, value: 0 };
  }
}

function mockTransport(Engine) {
  let engine;
  window.fetch = async (url, options) => {
    const { version, developer, data } = JSON.parse(options.body);
    switch (url) {
      case '/jsapi/init':
        engine = Engine.init({ version, developer });
        return Response.json({ success: true, value: true });
      case '/jsapi/ttsSetLanguage':
        return Response.json(await engine.ankiTtsSetLanguage(data));
      case '/jsapi/ttsSpeak': {
        const { text, queueMode } = JSON.parse(data);
        return Response.json(await engine.ankiTtsSpeak(text, queueMode));
      }
      case '/jsapi/ttsIsSpeaking':
        return Response.json(await engine.ankiTtsIsSpeaking());
      case '/jsapi/ttsStop':
        return Response.json(await engine.ankiTtsStop());
      default:
        throw Error('Unexpected reviewer request ' + url);
    }
  };
}
const apiSource = process.env.ANKIDROID_JS_API
  ? `(${mockTransport})(${AnkiDroidJS});\n${fs.readFileSync(process.env.ANKIDROID_JS_API, 'utf8')}`
  : AnkiDroidJS.toString();

async function reviewer(t, options = {}) {
  const page = await browser.newPage({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.setContent('<!doctype html><html class="mobile android linux js"><head>' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    read('Styling.css') + '</style></head><body class="card"></body></html>');
  await page.evaluate(options => {
    const b = window.bridge = {
      languages: [], native: [], web: [], inits: [], stops: 0, clicks: 0, ...options
    };
    document.addEventListener('click', () => b.clicks++);
    const synth = new EventTarget();
    synth.getVoices = () => [{ name: 'Test voice', lang: 'en-US', localService: true }];
    synth.cancel = () => {};
    synth.speak = u => {
      b.web.push([u.lang, u.text]);
      if (b.webFail) u.onerror({ error: 'synthesis-failed' });
      else { u.onstart(); u.onend(); }
    };
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { value: options.webSpeech ? synth : undefined });
  }, options);
  await page.addScriptTag({
    // The new study screen's JS API stub lacks init(). It should never be called.
    content: options.stub
      ? 'class AnkiDroidJS { constructor() { bridge.stubUsed = true; } }'
      : apiSource
  });
  return page;
}

const native = page => page.evaluate(() => bridge.native);
const waitForSpeech = (page, count = 1) => page.waitForFunction(n => bridge.native.length >= n, count);
const waitForStatus = page => page.waitForFunction(() => document.querySelector('.ll-status')?.innerText.trim());

test('17 languages • AnkiDroid receives clean text and the correct locale', async t => {
  const page = await reviewer(t);
  const expected = [];
  for (const { lang, front, back } of require('./languages.json')) {
    const fields = { Front: lang + '•' + front, Back: lang + '•' + back };
    for (const side of ['Front', 'Back']) {
      await show(page, side, fields);
      expected.push([lang, side === 'Front' ? front : back, 0]);
      await waitForSpeech(page, expected.length);
      assert.equal(await page.locator('.ll-flag svg:visible').count(), side === 'Front' ? 1 : 2);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
  }
  assert.equal(expected.length, 34);
  assert.deepEqual(await native(page), expected);
  assert.deepEqual(await page.evaluate(() => bridge.web), []);
});

test('AnkiDroid • exact cleaned payload, reveal, cue replay and touch stop', async t => {
  const page = await reviewer(t, { support: 2 });
  await show(page, 'Front');
  await waitForSpeech(page);
  assert.deepEqual(await native(page), [cue]);
  assert.doesNotMatch(await page.locator('.ll-card').textContent(), /En båt|synthetic-secret|Example::Secret|en-US•/);
  await show(page, 'Back');
  await waitForSpeech(page, 2);
  assert.deepEqual(await native(page), [cue, answer]);
  const play = page.locator('.ll-play');
  await play.first().tap();
  await waitForSpeech(page, 3);
  assert.deepEqual(await native(page), [cue, answer, cue]);
  await play.first().tap();
  await page.waitForFunction(() => !bridge.speaking && bridge.stops > 0);
  assert.deepEqual(await native(page), [cue, answer, cue]);
  assert.equal(await page.evaluate(() => bridge.clicks), 0);
  assert.deepEqual(await page.evaluate(() => bridge.inits[0]), ['0.0.3', true]);
});

test('AnkiDroid • late language confirmation cannot speak the old cue after reveal', async t => {
  const page = await reviewer(t, { hold: true });
  await show(page, 'Front');
  await page.waitForFunction(() => !!bridge.release);
  await show(page, 'Back');
  await page.evaluate(() => bridge.release());
  await waitForSpeech(page);
  assert.deepEqual(await native(page), [answer]);
  await page.evaluate(() => document.body.replaceChildren());
  await page.waitForFunction(() => !bridge.speaking && bridge.stops > 0);
});

test('AnkiDroid • cue replay while waiting for language data discards the pending request', async t => {
  const page = await reviewer(t, { hold: true });
  await show(page, 'Back');
  await page.waitForFunction(() => !!bridge.release);
  await page.locator('.ll-play').first().tap();
  await page.evaluate(() => bridge.release());
  await waitForSpeech(page);
  assert.deepEqual(await native(page), [cue]);
});

test('AnkiDroid • missing voice data during listening practice restores readable text', async t => {
  const page = await reviewer(t, { hold: true, support: -1 });
  await show(page, 'Front');
  await page.waitForFunction(() => !!bridge.release);
  await page.locator('input[data-pref=text]').evaluate(el => el.click());
  const text = page.locator('.ll-text');
  assert.equal(await text.isVisible(), false);
  await page.evaluate(() => bridge.release());
  await waitForStatus(page);
  assert.equal(await text.isVisible(), true);
  assert.equal(await text.innerText(), cue[1]);
  assert.deepEqual(await native(page), []);
});

for (const [scenario, options] of [
  ['missing pack', { support: -1 }], ['unsupported', { support: -2 }],
  ['unconfirmed region', { support: 0 }], ['invalid API contract', { invalid: true }],
  ['new study screen stub', { stub: true }], ['native queue rejected', { rejected: true }]
]) {
  test('AnkiDroid • ' + scenario + ' keeps the text readable', async t => {
    const page = await reviewer(t, options);
    await show(page, 'Back');
    await waitForStatus(page);
    assert.deepEqual(await native(page), options.rejected ? [answer] : []);
    assert.equal(await page.evaluate(() => !!bridge.stubUsed), false);
    assert.equal(await page.locator('.ll-row > .ll-text').last().innerText(), answer[1]);
    assert.equal(await page.locator('.ll-row > .ll-text').last().isVisible(), true);
  });
}

test('AnkiDroid • compatible Web Speech succeeds alone, incompatible voice uses native', async t => {
  const page = await reviewer(t, { webSpeech: true });
  await show(page, 'Front');
  await page.waitForFunction(() => bridge.web.length);
  assert.deepEqual(await native(page), []);
  await show(page, 'Back');
  await waitForSpeech(page);
  assert.deepEqual(await page.evaluate(() => bridge.web), [cue.slice(0, 2)]);
  assert.deepEqual(await native(page), [answer]);
});

test('AnkiDroid • pre-start browser failure falls back to a validated native locale', async t => {
  const page = await reviewer(t, { webSpeech: true, webFail: true });
  await show(page, 'Front');
  await waitForSpeech(page);
  assert.deepEqual(await page.evaluate(() => bridge.web), [cue.slice(0, 2)]);
  assert.deepEqual(await native(page), [cue]);
});
