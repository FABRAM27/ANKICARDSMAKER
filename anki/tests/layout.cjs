// Playwright renders the exported HTML and CSS with only synthetic data.
// Optional SAMPLE_JSON is produced by import_check.py outside the repository.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { chromium, firefox } = require("playwright");
const folder = path.join(__dirname, "..");
const output = path.join(folder, "..", "test-artifacts", "anki");
const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const theory = ["LL1", "Which pronoun means “we” in Bokmål?", "<b>Vi.</b><br>For example, <i>vi leser</i> means “we read.”"];
const example = ["LL2", "en-US•The sky is blue.", "nb-NO•Himmelen er blå."];
const word = ["LL2", "en-US•Moonlight", "nb-NO•Måneskinn"];
const nordic = "Æ Ø Å Ä Ö Þ Ð æ ø å ä ö þ ð";
const long = "“A | B”, <tag> & text • " + nordic + " – a fairly long sentence with a very long word. " + "å".repeat(60);
const read = (type, file) => fs.readFileSync(path.join(folder, type, file), "utf8");

function markup([type, Front, Back]) {
  const fields = type === "LL2" ? { Front: escape(Front), Back: escape(Back || "") } : { Front, Back };
  const source = read(type, Back === undefined ? "Front.html" : "Back.html");
  assert.doesNotMatch(source, /{{[^}]*?(?:ID|Deck|FrontSide|tts\s)/);
  if (Back === undefined) assert.doesNotMatch(source, /{{[^}]*?Back/);
  if (type === "LL1") assert.doesNotMatch(source, /<script|<button|<audio|<svg|speechSynthesis/);
  return source.replace(/{{#(Front|Back)}}([\s\S]*?){{\/\1}}/g, (_, key, contents) => fields[key] ? contents : "")
    .replace(/{{(Front|Back)}}/g, (_, key) => fields[key]);
}

async function run() {
  const engine = process.env.FIREFOX ? firefox : chromium;
  const browser = await engine.launch({ executablePath: engine === firefox ? undefined :
    process.env.CHROMIUM_PATH || "/usr/bin/chromium" });
  fs.mkdirSync(output, { recursive: true });
  const logs = [];
  try {
    const page = await browser.newPage();
    page.on("pageerror", e => logs.push(e.message));
    const fonts = [];
    await page.route("**/*", route => {
      const name = new URL(route.request().url()).pathname.slice(1);
      if (!name) return route.fulfill({ contentType: "text/html",
        body: '<!doctype html><meta charset="utf-8"><style></style><body class="card"></body>' });
      if (["_GoogleFont.ttf", "_GoogleFont-Italic.ttf"].includes(name)) {
        fonts.push(name);
        return route.fulfill({ path: path.join(folder, "media", name), contentType: "font/ttf" });
      }
      return route.abort();
    });
    await page.goto("https://review.test/");
    await page.evaluate(() => {
      window.calls = [];
      const voices = ["en-US", "nb-NO", "en-GB", "fi-FI", "sv-SE", "da-DK", "is-IS"].map(lang =>
        ({ lang, name: lang, localService: true }));
      Object.defineProperty(window, "speechSynthesis", { value: {
        getVoices: () => voices,
        speak(u) { calls.push([u.text, u.lang]); u.onstart(); u.onend(); },
        cancel() {}
      } });
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    });

    async function render(data, mode = "", zoom = 1, missing = false, noScript = false) {
      let css = read(data[0], "Styling.css");
      if (missing) css = css.replace(/url\("[^"]+"\)/g, 'url("missing.ttf")');
      const html = markup(data);
      await page.evaluate(async ({ html, css, mode, zoom, noScript }) => {
        document.documentElement.style.fontSize = 100 * zoom + "%";
        document.querySelector("style").textContent = css;
        document.body.className = "card " + mode;
        if (noScript) document.body.innerHTML = html;
        else document.body.replaceChildren(document.createRange().createContextualFragment(html));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        await document.fonts.ready;
      }, { html, css, mode, zoom, noScript });
    }
    async function fit() {
      const problems = await page.evaluate(() => {
        const problems = [];
        if (document.documentElement.scrollWidth > innerWidth) problems.push("horizontal scroll");
        for (const el of document.querySelectorAll(".ll-row, .ll-text, .ll-play, .ll-prefs label")) {
          const r = el.getBoundingClientRect();
          if (r.left < -0.1 || r.right > innerWidth + 0.1 || !r.height || el.scrollWidth > el.clientWidth + 1)
            problems.push([el.className, innerWidth, r.left, r.right, r.height, el.scrollWidth, el.clientWidth]);
          if (el.matches("button,label") && (r.width < 44 || r.height < 44))
            problems.push("undersized control");
        }
        for (const row of document.querySelectorAll(".ll-row")) {
          const rects = Array.from(row.children, el => el.getBoundingClientRect()).filter(r => r.width);
          for (const r of rects) {
            if (rects.some(p => p !== r && p.left < r.right && p.right > r.left &&
              p.top < r.bottom && p.bottom > r.top)) problems.push("overlap");
          }
        }
        return problems;
      });

      assert.deepEqual(problems, []);
    }
    for (const [name, data, width, height, mode] of [
      ["LL2-phone", word, 390, 700, ""],
      ["LL2-desktop", example, 1024, 640, ""],
      ["LL2-night", example, 360, 640, "nightMode"],
      ["LL1-desktop", theory, 1024, 640, ""],
      ["LL1-phone", theory, 390, 700, "nightMode"],
      ["LL2-front", word.slice(0, 2), 390, 700, ""]
    ]) {
      await page.setViewportSize({ width, height });
      await render(data, mode);
      await fit();
      await page.screenshot({ path: path.join(output, name + ".png") });
    }
    assert.ok(fonts.includes("_GoogleFont.ttf") && fonts.includes("_GoogleFont-Italic.ttf"));
    await page.context().setOffline(true);
    let count = 0;
    for (const [width, height] of [[320,568], [360,740], [390,844], [412,915], [1024,640]]) {
      for (const [w,h] of [[width,height],[height,width]]) {
        await page.setViewportSize({ width:w, height:h });
        for (const mode of ["", "nightMode"]) {
          for (const data of [theory, ["LL2", "en-US•" + long, "nb-NO•" + nordic]]) {
            await render(data, mode, 1.6, true);
            await fit();
            if (data[0] === "LL2") assert.equal(await page.locator(".ll-text").first().textContent(), long);
            count++;
          }
        }
      }
    }
    console.log(browser.version(), count, "offline layout cases and six previews passed");
    await render(["LL2", "nb-NO•", "fi-FI•Kiitos!"]);
    assert.equal(await page.locator(".ll-row").count(), 1);
    await render(["LL2", "xx-ZZ•Unknown", "Missing prefix"]);
    assert.deepEqual(await page.locator(".ll-text").allTextContents(), ["Unknown", "Missing prefix"]);
    assert.equal(await page.locator(".ll-play, .ll-prefs:visible").count(), 0);
    await render(example, "", 1, false, true);
    assert.equal(await page.locator(".ll-play, .ll-prefs:visible").count(), 0);
    assert.deepEqual(await page.locator(".ll-text").allInnerTexts(), example.slice(1));
    await render(example);
    await page.locator("[data-pref=flags]").click();
    assert.equal(await page.locator(".ll-flag:visible").count(), 0);
    await render(word);
    assert.equal(await page.locator(".ll-flag:visible").count(), 0);
    await page.locator("[data-pref=flags]").click();
    const button = page.locator(".ll-play").first();
    await button.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    assert.deepEqual(await page.evaluate(() => calls.slice(-2)), [["Moonlight","en-US"],["Moonlight","en-US"]]);
    await render(["LL2", "en-US•Hi", "en-GB•Hi"]);
    const flags = await page.locator(".ll-flag").evaluateAll(nodes => nodes.map(n => n.innerHTML));
    assert.notEqual(flags[0], flags[1]);

    if (process.env.SAMPLE_JSON) {
      const sample = JSON.parse(fs.readFileSync(process.env.SAMPLE_JSON, "utf8"));
      for (const [name, rows] of Object.entries(sample)) {
        assert.equal(rows.length, 3);
        for (const [id, front, back, deck] of rows) {
          const type = name === "Questions" ? "LL1" : "LL2";
          for (const data of [[type, front], [type, front, back]]) {
            await page.evaluate(() => { calls.length = 0; });
            await render(data);
            await fit();
            const expected = data.slice(1).map(value => type === "LL1" ?
              value.replace(/<br>/g, "\n").replace(/<[^>]+>/g,"") : value.slice(value.indexOf("•")+1));
            assert.deepEqual(await page.locator(".ll-text").allInnerTexts(), expected);
            const text = await page.locator(".ll-card").innerText();
            assert.ok(!text.includes(id) && !text.includes(deck) && !text.includes("•"));
            const field = data.at(-1);
            assert.deepEqual(await page.evaluate(() => calls), type === "LL1" ? [] :
              [[expected.at(-1), field.split("•")[0]]]);
            if (type === "LL1" && data.length === 3 && back.includes("<b>")) {
              assert.ok(await page.locator(".ll-answer b").count());
              if (back.includes("<i>")) assert.ok(await page.locator(".ll-answer i").count());
            }
          }
        }
      }
      console.log("Three per file, 18 faces, exact rendered content and mock requests passed");
    }
    assert.deepEqual(logs, []);
    console.log("Empty fields, unknown prefixes, scripts disabled, flag preferences, keyboard and regional flags passed");
  } finally { await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
