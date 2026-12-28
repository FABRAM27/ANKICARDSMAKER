# LL1 and LL2 verification

## 17-language update

**One card per language, 17 cards total.** The same synthetic question and response pairs in [languages.json](tests/languages.json) were reused across checks. Both sides use the same language so each voice and flag is exercised on the front and on reveal. No original lesson was imported for this update. LL1 and both stylesheets are unchanged.

| Check | Result |
| --- | --- |
| Anki Desktop 26.11, Linux, QtWebEngine 6.140.1, disposable profile | All 34 faces passed. Verified visible content, 17 distinct flag designs, locale, direction, controls and horizontal fit. Polish diacritics and right-to-left Arabic with vowel marks rendered correctly. The reviewer exposed zero voices and showed readable fallbacks. |
| Google Chrome 159.0.8154.112 and Microsoft Edge 155.0.4283.62, headless Linux | Each passed 17 cards using exported LL2 code. Mock inventories proved that available natural voices came before local generic and enhanced voices. Paid-only and uninstalled candidates were excluded. Both real browser inventories were empty. |
| AnkiDroid v2.25.3 JavaScript client, simulated native transport in Chromium at 360 px | All 34 requests delivered the correct locale and cleaned text with queue flush. Buttons and flags rendered. No Android hardware was connected. |
| Generator and voice ranking | All 17 core tests passed, including aliases, fixed-field TTS tags, quality metadata and separate regional priorities. |

**Listening limits.** No real speaker or pronunciation was verified on Windows or Android. A browser preview uses that browser’s own voices. A separate reviewer may expose different ones. The Android JavaScript API can confirm locale support but cannot list or rank individual native voices.

To rerun just the 17-card sample in the extracted kit, install Playwright and set `CHROMIUM_PATH` to the desired browser executable. Optionally set `ANKIDROID_JS_API` to the official JavaScript file linked below. Run from the directory that contains `anki/`.

```sh
node --test --test-name-pattern="17 languages" anki/tests/speech.cjs anki/tests/android.cjs
```

The Saudi flag uses adapted [Circle Flags artwork](https://github.com/HatScripts/circle-flags/blob/gh-pages/flags/sa.svg) by HatScripts. Its MIT notice is embedded with the SVG. All flags work offline.

## Original Norwegian release checks

The following results describe the earlier 15-language release and its original suites.

**Nine real notes, 18 faces.** Three unchanged Norwegian Bokmål lesson 01 rows were selected from each of Questions, Vocabulary and Examples. Vocabulary included the first reciprocal pair. This was a sample by request. The full lesson, all reciprocal pairs and all leaf decks were not tested. Original files stayed outside the repository and release. Public tests and previews use synthetic content.

### Imports and review

- Anki 26.11’s CSV importer ran twice in separate disposable collections, once with the private sample and once with synthetic rows. It read the original four headers, including the HTML and deck settings. The sample kept the exact three fields, IDs, values and four destination decks. Each run created nine notes and nine cards. No sync or learner profile was used.
- All nine front and back templates were evaluated by Anki. No front referenced the answer. No face exposed the ID or deck. Neither template produced an Anki audio tag. The desktop reviewer itself receives the two sides separately for preloading. Only the current face appeared in the study area.
- After one Good review, reimport found nine unchanged notes. One edited answer in a temporary copy matched the original first field. Exactly one note changed. The same Anki GUID, all nine card records, deck assignments and full review log survived unchanged.
- The Linux reviewer displayed **I → jeg** and **jeg → I** with the corresponding buttons, flags and language tags. The theory answer had bold **Dere.** and italic *du*. LL1 has no script, flag or audio control. Manual Play stayed on the question. All 18 faces fit a 1050 × 695 CSS pixel reviewer. Google Sans loaded. The legacy font lookup can return a harmless missing-file message in Anki’s log.
- The desktop stylesheet initially overrode circular buttons. The final light and night checks showed 54 × 54 px buttons with 50% radius and a 3 px keyboard outline. Autoplay off persisted on reveal and subsequent cards. Synthetic reviewer checks used both themes.

### Evidence by client

No listening test established audible playback or pronunciation. Browser runs used the exported files in isolated pages, outside a signed-in AnkiWeb session.

| Environment | Inventory and selection | Rendering, fallback and listening |
| --- | --- | --- |
| Real Anki Desktop 26.11, Debian 13 x86-64, safe mode, offscreen Qt 6.12.1, QtWebEngine 6.140.1 / Chromium 140 | Web Speech present, zero voices, none selected | All sampled faces passed. Six English and six Norwegian unavailable notices, text readable. Six silent LL1 faces. No safe dynamic native route. No audio heard. |
| Edge 155.0.4283.62 on Linux, headless, browser simulation | Real API returned zero voices, including zero Natural voices | Readable Norwegian fallback. Layout and simulated payload checks passed. No audio heard. |
| Firefox 162.0.1 on Linux, headless, browser simulation | Real API returned zero voices | Readable Norwegian fallback. Layout and simulated payload checks passed. No audio heard. |
| Chromium 156.0.8078.79 on Linux, headless, browser simulation | Real API returned zero voices | Readable Norwegian fallback. Layout and simulated payload checks passed. No audio heard. |
| Chromium, mocked Web Speech | Synthetic inventories covered 18 locales. For example, a failed remote Ava Natural selected a compatible local English voice next. | Exact text, locale, voice, retry and cancellation assertions passed. No real synthesis. |
| Simulated AnkiDroid classic API 0.0.3 in Chromium, plus the v2.25.3 JavaScript client over a mock transport | No native voice list or engine name exposed. Simulated country support accepted, missing and unconfirmed packs rejected. | Exact locale, cleaned text and queue flush verified. No Android audio. |
| AnkiWeb on Edge and another browser, Windows 11 Anki Desktop, Galaxy A26 on Android 16, Android emulator | Untested on these clients. Inventory and selected voice unknown. | Rendering, native availability, autoplay, gesture handling and listening still require device checks. |

The ZIP was extracted and its six template files compared with the generated sources. In the preview helper, all six clipboard results matched those files exactly. The manual selection fallback, reverse direction, reveal, night mode and 320 px layout were checked. The managed Chromium policy blocked direct file navigation, so the helper was tested using local Playwright route fulfillment.

### Speech and compatibility

- LL2 reads each rendered field as text, splits only once and uses the requested flag and language, even when a compatible regional voice wins. Supplied names only break ties. Natural or neural voices precede enhanced voices, then standard ones. Only the US/UK, Mexico/Spain and Brazil/Portugal pairs can substitute regions. Bokmål aliases are accepted. Nynorsk is separate.
- Covered English, Bokmål, Swedish, Danish, Finnish, Icelandic, Spanish, Portuguese, French, Italian, German, Russian, Mandarin, Japanese and Korean on both sides. The two identical Nordic **Takk!** strings selected different languages. Icelandic stayed readable and silent with only Norwegian available. A Norwegian voice called Finn could not speak Finnish.
- The Web Speech checks included the one-second discovery limit, late inventories, offline filtering, three distinct attempts, 3.5-second start limit, a local retry after remote failure, blocked autoplay, rapid taps, duplicate scripts and changing cards while speaking. No default-language guess or raw-field TTS is used. Anki’s fixed-language field tags would include the stored prefix. A browser, OS or installed voice name alone cannot prove reviewer access.
- The classic AnkiDroid route requires a functioning `AnkiDroidJS.init` and valid responses in Study. It accepts language-and-country or exact support (1 or 2), then requests the cleaned string with queue mode 0. Startup, stopping and stale locale responses were simulated. The API cannot identify a particular voice, prove audio output or report if the system engine uses a network. The newer study screen’s stub lacks the classic interface. If neither route works, text stays readable.
- Each of three browsers passed 40 offline layout cases across widths 320, 360, 390, 412 and 1024 px, rotated dimensions, light/night themes, enlarged text at 160% and missing fonts. Preview checks loaded the bundled fonts. Tests included Nordic letters, long tokens, quotes, pipes, later bullets, escaped markup, empty rows, unknown tags, unavailable storage, switch persistence and keyboard replay.
- **Script-disabled limitation.** A separate test withheld execution. The study text remained readable, including the raw prefix. No LL2 controls or speech were available. There is no safe way to remove arbitrary prefixes using only plain three-field Anki substitutions. When only speech fails, prefixes are removed as usual.
- **On a target device**, use the [setup checklist](README.md). Test both directions, both replay buttons and Stop, switch cards during playback, then check the Icelandic and Norwegian examples with one language pack missing. Confirm that no cue or prior card starts after a tap. Compare the actual pronunciation and volume, including offline.

## Full repository checks

Use the repository root, Node 24, Playwright 1.66.1 and Chromium. The import test uses Python 3.12 with `anki==26.11`. Install test dependencies in an isolated environment. None are needed for study.

```sh
node anki/build.cjs --check
node --test tests/core.test.cjs
node tests/browser.cjs
node --test anki/tests/speech.cjs anki/tests/android.cjs
node anki/tests/layout.cjs
python anki/tests/import_check.py
python anki/package.py
```

The original suites passed 16 tests and 15 browser scenarios. The standalone speech and Android suites passed 16 and 12 tests respectively. The Android suite also passed all 12 with `ANKIDROID_JS_API` pointing to the official v2.25.3 `js-api.js` and simulated native transport. The stub check intentionally uses a stub in both runs.

The ZIP includes the four standalone test scripts. Use `CHROMIUM_PATH` to choose an executable, or `FIREFOX=1` with the Playwright Firefox build for layout. By default the tests use synthetic data. For the same private sample, pass the lesson directory to `import_check.py` and optionally `--sample-json /private/sample.json`, then point `SAMPLE_JSON` at that file for the layout check. Keep that file outside the repository. Only synthetic previews are saved.

## Implementation references

The fixed-field editor in `js/templates.js` uses a configured profile per field and static native tags. LL2 instead embeds the shared language registry in `js/languages.js` and voice policy in `js/voice.js`, with one course runtime for both faces. LL1 shares the layout source only. In the repository, edit `anki/src/` and run `node anki/build.cjs` to regenerate all six files.

- [Anki text imports](https://docs.ankiweb.net/importing/text-files.html), [field replacement and speech](https://docs.ankiweb.net/templates/fields.html), [styling and JavaScript](https://docs.ankiweb.net/templates/styling.html)
- [AnkiDroid JavaScript client](https://github.com/ankidroid/Anki-Android/blob/v2.25.3/AnkiDroid/src/main/assets/scripts/js-api.js), [Android TTS implementation](https://github.com/ankidroid/Anki-Android/blob/v2.25.3/AnkiDroid/src/main/java/com/ichi2/anki/JavaScriptTTS.kt), [new reviewer](https://github.com/ankidroid/Anki-Android/blob/v2.25.3/AnkiDroid/src/main/assets/scripts/ankidroid-reviewer.js)
- [AnkiCardsMaker context](https://github.com/FABRAM27/ANKICARDSMAKER/blob/main/CONTEXT.md), [Bellasprak preferred voices](https://github.com/FABRAM27/BELLASPRAK/blob/main/docs/voices.md), Universal Language Curriculum Deliverable Standard v2.0 §§6–8
