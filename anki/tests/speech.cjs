// Run with node --test anki/tests/speech.cjs. No Anki profile or audio device
// is used. Chromium executes the actual exported files in a reused document.
const { test, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const read = (type, file) => fs.readFileSync(path.join(__dirname, '..', type, file), 'utf8');
const voice = (lang, name = lang, localService = true, extra) =>
  ({ lang, name, localService, voiceURI: name, ...extra });
const en = voice('en-US'), nb = voice('nb-NO');
const cloud = voice('en-US', 'Ava Natural', false);
let browser, page, errors;
after(async () => browser?.close());
beforeEach(async () => {
  browser ??= await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
  page = await browser.newPage();
  page.setDefaultTimeout(2500);
  errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // A non-opaque origin enables real browser storage. Never use the network.
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html',
    body: '<!doctype html><style></style><body class="card">' }));
  await page.goto('https://review.test/');
  await page.clock.install({ time: new Date('2026-01-01T00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'));
  await page.evaluate(() => {
    window.mock = { voices: [], outcomes: [], calls: [], cancelled: [], reads: 0, bubbled: 0 };
    document.body.addEventListener('click', () => mock.bubbled++);
    const synth = Object.assign(new EventTarget(), {
      getVoices() {
        mock.reads++;
        if (mock.broken) throw Error('No inventory');
        return mock.voices;
      },
      speak(u) {
        if (mock.active) mock.overlap = true;
        mock.calls.push(u);
        const outcome = mock.outcomes.shift() || 'ok';
        if (outcome === 'throw') throw Error('Engine failure');
        mock.active = u;
        if (outcome === 'hang') return;
        // Even a cancelled request may send a late event.
        setTimeout(() => {
          if (mock.active === u && outcome !== 'playing') mock.active = null;
          if (outcome === 'ok' || outcome === 'playing') {
            u.onstart?.();
            if (outcome === 'ok') u.onend?.();
          } else u.onerror?.({ error: outcome });
        }, 1);
      },
      cancel() {
        if (mock.active) mock.cancelled.push(mock.active.text);
        mock.active = null;
      }
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  });
});
afterEach(async () => {
  const overlap = await page.evaluate(() => mock.overlap);
  await page.close();
  assert.ok(!overlap, 'Attempted to overlap utterances');
  assert.deepEqual(errors, []);
});

function configure(voices, ...outcomes) {
  return page.evaluate(options => { Object.assign(mock, options); }, { voices, outcomes });
}
const tick = ms => page.clock.runFor(ms);
const calls = () => page.evaluate(() => mock.calls.map(u => [u.text, u.lang, u.voice?.name]));
const tap = index => page.evaluate(i => document.querySelectorAll('.ll-play')[i].click(), index);
const textVisible = () => page.locator('.ll-text').first().isVisible();
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

async function show(Front, Back, type = 'LL2', delay = 100) {
  const fields = type === 'LL2' ? { Front: escape(Front), Back: escape(Back || '') } : { Front, Back };
  const html = read(type, Back === undefined ? 'Front.html' : 'Back.html')
    .replace(/{{#(Front|Back)}}([\s\S]*?){{\/\1}}/g, (_, name, body) => fields[name] ? body : '')
    .replace(/{{(Front|Back)}}/g, (_, name) => fields[name]);
  await page.evaluate(({ html, css }) => {
    document.querySelector('style').textContent = css;
    document.body.replaceChildren(document.createRange().createContextualFragment(html));
  }, { html, css: read(type, 'Styling.css') });
  if (delay) await tick(delay);
}

test('LL1 renders formatting without initializing speech on either side', async () => {
  await configure([en, nb]);
  await show('Singular?', undefined, 'LL1');
  await show('Singular?', '<b>Yes.</b><br>One <i>person</i>.', 'LL1');
  assert.equal(await page.locator('b').innerText(), 'Yes.');
  assert.equal(await page.locator('i').innerText(), 'person');
  assert.equal(await page.locator('br').count(), 1);
  assert.equal(await page.locator('script, button, svg, audio').count(), 0);
  assert.equal(await page.evaluate(() => mock.reads), 0);
  assert.deepEqual(await calls(), []);
});

test('each direction speaks only the newly revealed text, and replay is independent', async () => {
  await configure([en, nb]);
  const first = ['Hello!', 'en-US', 'en-US'], second = ['Hallo!', 'nb-NO', 'nb-NO'];
  for (const [a, b] of [[first, second], [second, first]]) {
    const cue = a[1] + '•' + a[0], answer = b[1] + '•' + b[0];
    await show(cue);
    await show(cue, answer);
    await tap(0); await tick(50);
    await tap(1); await tick(50);
    assert.deepEqual(await calls(), [a, b, a, b]);
    await page.evaluate(() => { mock.calls = []; });
  }
  assert.equal(await page.evaluate(() => mock.bubbled), 0);
});

test('17 languages • one card each, both faces, flags, direction and best voice', async () => {
  const samples = require('./languages.json');
  assert.equal(new Set(samples.map(s => s.lang)).size, 17);
  const inventory = samples.flatMap(({lang}) => [
    voice(lang, 'Local standard'), voice(lang, 'Enhanced'),
    voice(lang, 'Unavailable Neural', true, { installed: false }),
    voice(lang, 'Paid Natural', true, { paidOnly: true }),
    voice(lang, 'Online (Natural)', false)
  ]);
  await configure(inventory);
  const expected = [], flags = new Set();
  for (const { name, lang, front, back } of samples) {
    const cue = lang + '•' + front;
    for (const reveal of [false, true]) {
      await show(cue, reveal ? lang + '•' + back : undefined);
      const rows = await page.locator('.ll-row').evaluateAll(elements => elements.map(row => {
        const text = row.querySelector('.ll-text'), flag = row.querySelector('.ll-flag svg');
        const play = row.querySelector('.ll-play');
        return { lang: row.lang, text: text.innerText, direction: getComputedStyle(text).direction,
          label: play.getAttribute('aria-label'), flag: flag.outerHTML,
          fits: flag.getBoundingClientRect().width > 0 && play.offsetWidth >= 44 &&
            text.scrollWidth <= text.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth };
      }));
      assert.deepEqual(rows.map(row => row.text), reveal ? [front, back] : [front], name);
      for (const row of rows) {
        assert.equal(row.lang, lang);
        assert.equal(row.direction, lang === 'ar-SA' ? 'rtl' : 'ltr');
        assert.equal(row.label, 'Play ' + name);
        assert.equal(row.fits, true, name);
        assert.equal(row.flag, rows[0].flag);
        flags.add(row.flag);
      }
      expected.push([reveal ? back : front, lang, 'Online (Natural)']);
    }
  }
  assert.equal(flags.size, 17);
  assert.deepEqual(await calls(), expected);
});

test('all 18 locales on either side, including identical Icelandic and Bokmål content', async () => {
  const samples = {
    'sv-SE': 'Tack!', 'da-DK': 'Tak!', 'fi-FI': 'Kiitos!', 'is-IS': 'Takk!', 'nb-NO': 'Takk!',
    'en-US': 'Thanks!', 'en-GB': 'Thanks!', 'es-MX': '¡Gracias!', 'es-ES': '¡Gracias!',
    'pt-BR': 'Obrigado!', 'pt-PT': 'Obrigado!', 'fr-FR': 'Merci !', 'de-DE': 'Danke!',
    'it-IT': 'Grazie!', 'zh-CN': '谢谢！', 'ja-JP': 'ありがとう！', 'ko-KR': '감사합니다!', 'ru-RU': 'Спасибо!'
  };
  await configure(Object.keys(samples).map(tag => voice(tag)));
  const expected = [];
  for (const [tag, word] of Object.entries(samples)) {
    const field = tag + '•' + word;
    await show(field);
    await show(tag === 'en-US' ? 'nb-NO•Hei' : 'en-US•Hi', field);
    expected.push([word, tag, tag], [word, tag, tag]);
  }
  assert.deepEqual(await calls(), expected);
});

test('en on either LL2 face uses US English and leaves explicit UK English intact', async () => {
  const phrase = 'a flexible bag for carrying things';
  const english = 'en•' + phrase;
  await configure([voice('en-GB'), en]);
  await show(english);
  assert.equal(await page.locator('.ll-row').getAttribute('lang'), 'en-US');
  const usFlag = await page.locator('.ll-flag').innerHTML();
  await show('en-GB•a bag', english);
  assert.deepEqual(await calls(), [[phrase, 'en-US', 'en-US'], [phrase, 'en-US', 'en-US']]);
  assert.equal(await page.locator('.ll-answer .ll-text').innerText(), phrase);
  assert.equal(await page.locator('.ll-cue').getAttribute('lang'), 'en-GB');
  assert.notEqual(await page.locator('.ll-cue .ll-flag').innerHTML(), usFlag);
  assert.equal(await page.locator('.ll-answer .ll-flag').innerHTML(), usFlag);
});

test('literal content, later bullets, locale normalization and Bokmål aliases', async () => {
  const literal = '“Æ Ø Å” | <b>text</b> & </script> • "more"';
  await configure([voice('NO_no', 'Finn')]);
  for (const prefix of ['nb', 'no', 'no-NO', 'NB_no']) await show(prefix + '•' + literal);
  assert.deepEqual(await calls(), Array(4).fill([literal, 'nb-NO', 'Finn']));
  assert.equal(await page.locator('.ll-text').innerText(), literal);
});

test('quality, requested region, local availability, hint, then stable order', async () => {
  const cases = [
    ['en-GB', [voice('en-GB', 'Enhanced'), cloud], cloud],
    ['en-GB', [cloud, voice('en-GB', 'Neural', false)], voice('en-GB', 'Neural')],
    ['es-ES', [voice('es-ES'), voice('es-MX', 'Enhanced')], voice('es-MX', 'Enhanced')],
    ['pt-PT', [voice('pt-BR'), voice('pt-PT')], voice('pt-PT')],
    ['en-US', [voice('en-US', 'Ava Online', false), en], en],
    ['en-US', [en, voice('en-US', 'Emma'), voice('en-US', 'Ava')], voice('en-US', 'Ava')],
    ['en-US', [en, voice('en-US', 'Better', true, { quality: 'enhanced' })], voice('en-US', 'Better')],
    ['en-US', [voice('en-US', 'Z'), voice('en-US', 'A')], voice('en-US', 'Z')],
    ['en-US', [voice('en-US', 'Natural', true, { installed: false }),
      voice('en-US', 'Neural', true, { paidOnly: true }), en], en]
  ];
  for (const [requested, inventory, best] of cases) {
    await configure(inventory);
    await show(requested + '•Test');
    assert.deepEqual((await calls()).at(-1), ['Test', best.lang, best.name]);
  }
  assert.equal((await calls()).length, cases.length);
});

test('wrong languages, unsupported regions and missing tags do not guess a voice', async () => {
  await configure([voice('nb-NO', 'Finn')]);
  await show('is-IS•Takk!', undefined, 'LL2', 1200);
  assert.equal(await page.locator('.ll-text').innerText(), 'Takk!');
  assert.match(await page.locator('[role=status]').textContent(), /Icelandic/i);
  for (const field of ['fi-FI•Kiitos!', 'nn-NO•Takk!', 'zz-ZZ•Hello', 'Hello']) {
    await show(field, undefined, 'LL2', 1200);
    assert.ok(await textVisible());
  }
  await configure([voice('nn-NO'), voice('en-AU'), voice('es-AR'), voice('pt-AO')]);
  for (const tag of ['nb-NO', 'en-US', 'es-MX', 'pt-BR']) await show(tag + '•Test', undefined, 'LL2', 1200);
  assert.deepEqual(await calls(), []);
});

test('paint precedes discovery, late voices wake once, expired requests stay silent', async () => {
  await show('en-US•One', undefined, 'LL2', 0);
  assert.equal(await page.locator('.ll-text').innerText(), 'One');
  assert.equal(await page.evaluate(() => mock.reads), 0);
  await tick(350);
  const notify = () => page.evaluate(() => speechSynthesis.dispatchEvent(new Event('voiceschanged')));
  await configure([en]);
  await notify(); await notify(); await tick(50);
  assert.deepEqual(await calls(), [['One', 'en-US', 'en-US']]);
  await show('nb-NO•To', undefined, 'LL2', 1100);
  await configure([en, nb]);
  await notify(); await tick(200);
  assert.equal((await calls()).length, 1);
  await tap(0); await tick(50);
  assert.deepEqual((await calls())[1], ['To', 'nb-NO', 'nb-NO']);
});

test('a pre-start remote error prioritizes a local retry, offline skips remote', async () => {
  await configure([cloud, voice('en-US', 'Jenny Natural', false), voice('en-GB', 'Ryan Neural', false), en], 'network');
  await show('en-US•Retry', undefined, 'LL2', 500);
  await page.context().setOffline(true);
  await show('en-US•Offline');
  assert.deepEqual(await calls(), [['Retry', 'en-US', cloud.name], ['Retry', 'en-US', en.name],
    ['Offline', 'en-US', en.name]]);
});

test('3.5 second startup timeout and at most three distinct attempts', async () => {
  await configure([en, en, voice('en-US', 'B'), voice('en-US', 'C'), voice('en-US', 'D')], 'hang', 'throw', 'network');
  await show('en-US•Wait', undefined, 'LL2', 3490);
  assert.equal((await calls()).length, 1);
  await tick(2500);
  assert.deepEqual(await calls(), ['en-US', 'B', 'C'].map(name => ['Wait', 'en-US', name]));
  assert.ok(await textVisible());
  assert.equal(await page.locator('.ll-play').getAttribute('aria-pressed'), 'false');
});

test('blocked autoplay leaves one immediately usable play button', async () => {
  await configure([cloud, en], 'not-allowed');
  await show('en-US•Tap');
  assert.match(await page.locator('.ll-play').getAttribute('aria-label'), /play/i);
  await tap(0); await tick(1500);
  assert.deepEqual(await calls(), Array(2).fill(['Tap', 'en-US', cloud.name]));
});

test('duplicate initialization and a silently blocked autoplay do not queue obsolete speech', async () => {
  await configure([en], 'hang');
  await show('en-US•First');
  await page.evaluate(() => {
    const script = document.querySelector('script');
    const copy = document.createElement('script');
    copy.textContent = script.textContent;
    script.replaceWith(copy);
  });
  await tick(100);
  assert.equal((await calls()).length, 1);
  await tap(0); await tick(5000);
  assert.deepEqual(await page.evaluate(() => mock.cancelled), ['First']);
  assert.deepEqual(await calls(), Array(2).fill(['First', 'en-US', en.name]));
});

test('tapping the cue during answer discovery supersedes the pending request', async () => {
  await configure([en]);
  await show('en-US•Cue', 'nb-NO•Svar');
  await tap(0); await tick(50);
  await configure([en, nb]);
  await page.evaluate(() => speechSynthesis.dispatchEvent(new Event('voiceschanged')));
  await tick(1500);
  assert.deepEqual(await calls(), [['Cue', 'en-US', en.name]]);
});

test('autoplay can be disabled while manual replay keeps working', async () => {
  await configure([en, nb]);
  await show('en-US•Hey');
  await page.evaluate(() => document.querySelector('[data-pref=autoplay]').click());
  await show('en-US•Hey', 'nb-NO•Hei');
  assert.equal((await calls()).length, 1);
  await tap(1); await tick(100);
  assert.deepEqual((await calls())[1], ['Hei', 'nb-NO', 'nb-NO']);
});

test('disabled storage, broken discovery and missing speech API keep text readable', async () => {
  await page.evaluate(() => {
    for (const key of ['sessionStorage', 'localStorage']) {
      Object.defineProperty(window, key, { get() { throw Error('Denied'); } });
    }
  });
  await configure([en]);
  await show('en-US•Words');
  await page.evaluate(() => document.querySelector('[data-pref=text]').click());
  assert.equal(await textVisible(), false);
  await page.evaluate(() => { mock.broken = true; });
  await tap(0); await tick(1500);
  assert.ok(await textVisible());
  await page.evaluate(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }));
  await show('en-US•Readable', undefined, 'LL2', 1500);
  assert.ok(await textVisible());
  assert.deepEqual(await calls(), [['Words', 'en-US', 'en-US']]);
});

test('rapid replay, Stop, reveal and navigation invalidate stale callbacks', async () => {
  await configure([en, nb, cloud], 'playing', 'playing', 'playing', 'playing');
  await show('en-US•One');
  await show('en-US•One', 'nb-NO•En');
  await tap(0); await tick(10);
  await tap(0); await tick(10); // Explicit stop
  assert.equal(await page.locator('.ll-play[aria-pressed=true]').count(), 0);
  await tap(1); await tick(10);
  await page.evaluate(() => {
    for (const old of mock.calls.slice(0, -1)) {
      old.onerror?.({ error: 'network' });
      old.onend?.();
    }
  });
  await tick(100);
  assert.equal(await page.locator('.ll-play').last().getAttribute('aria-pressed'), 'true');
  await show('New question?', undefined, 'LL1');
  await page.evaluate(() => mock.calls.at(-1).onerror?.({ error: 'network' }));
  await tick(5000);
  assert.deepEqual(await page.evaluate(() => mock.cancelled), ['One', 'En', 'One', 'En']);
  assert.deepEqual(await calls(), Array(2).fill([['One', 'en-US', cloud.name], ['En', 'nb-NO', nb.name]]).flat());
  assert.equal(await page.evaluate(() => mock.bubbled), 0);
});


test('an exposed client autoplay restriction still permits manual playback', async () => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'getAutoplayPolicy', {value: () => 'disallowed'});
  });
  await configure([en]);
  await show('en-US•Listen');
  assert.deepEqual(await calls(), []);
  await tap(0); await tick(50);
  assert.deepEqual(await calls(), [['Listen', 'en-US', 'en-US']]);
});
