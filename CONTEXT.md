# AnkiCardsMaker — Project Context

This document explains the purpose, design decisions, functionality, and development boundaries of the current Anki template generator. Start here when returning to the project or handing it to another developer or AI. For operating instructions see [README.md](README.md); for implementation checks and limitations see [VERIFICATION.md](VERIFICATION.md).

## 1. Purpose and scope

The project began with a custom multilingual Anki card and a browser version of that visual design. Maintaining permanent, hand-written templates for every language combination became repetitive. The generator replaces that repetitive work with a reusable configuration: arrange fields, select languages and sides, generate complete templates, and paste them into Anki.

Anki remains the learning system. It owns the actual note content, decks, scheduling, synchronization and review history. AnkiCardsMaker owns the presentation, template code generation and card interaction. It does not create learning content, rename fields in Anki, import notes, or replace Anki's reviewer.

The original [CONTEXT](CONTEXT), [FRONTCARD](FRONTCARD), [BACKCARD](BACKCARD), and [STYLE](STYLE) are retained as design history. The original six-field card, including its fixed field numbers, and the separate historical list-parser concept are not the required structure of the configurable generator. Where the earlier specifications differ from the current design, use this document and the generator's current behavior for continuing work.

## 2. Design priorities

- Preserve a minimal, responsive visual identity: centered content, circular black playback controls, round language flags, white rounded text containers, restrained neutral colors and unobtrusive visibility switches. Use the colored gradient for active switches, not as decoration everywhere.
- Prefer small, targeted changes over redesigns or unnecessary refactoring. Preserve working behavior, especially speech and visibility, unless the requested change requires otherwise.
- Keep the browser application lightweight: HTML, CSS and JavaScript, no backend, account, API credentials, required remote assets or build step for generation.
- Make operations intuitive and accessible on desktop and mobile, including touch, mouse and keyboard.
- Generate full, independently pasteable HTML/JavaScript and CSS, not fragments that depend on the editor or instructions to reuse omitted sections.
- Treat speech quality as important, but never at the cost of basic card readability or unsupported claims about playback.

## 3. Core workflow and configuration

Open `index.html` in a browser. The editor presents an ordered vertical list of fields. Each has an exact Anki field name, language selector, Front/Back/Supplementary assignments, reorder controls and removal. Adding a field appends it without changing the others. Stable field IDs preserve settings on rename and reorder. Several independent fields may use the same language.

A new configuration and explicit reset must use this exact preset:

| Field | Front | Back | Supplementary |
| --- | --- | --- | --- |
| English | Yes | Yes | No |
| Spanish | No | Yes | No |

Saved configurations reopen as saved, not reset to this preset. The list is the shared ordering for both sides; the sides independently include their checked fields. A field assigned to neither side remains editable but is omitted from the output. Back-only content must not exist in the front template, even if visually hidden.

Supplementary fields provide optional hints, grammar, example context or other supporting text. They can belong to either or both sides, need no language, and omit automatic speech controls and flags. A single supplementary visibility group controls them. Ordinary language rows automatically get their respective flag and playback control.

Configuration validation identifies missing or duplicate names, invalid Anki field names, missing required languages and empty side assignments before generation. The user must create matching fields in their Anki note type; changing a name here does not change Anki.

## 4. Generation and card behavior

Generate produces three complete outputs:

1. **FRONT SIDE** → Anki Front Template.
2. **BACK SIDE** → Anki Back Template.
3. **STYLE** → Anki Styling.

Each has **See** to inspect full formatted source and **Copy** to copy only the code. Copy errors have a manual fallback; dialogs support keyboard navigation, Escape and focus restoration. Editing a configuration invalidates the previous outputs until regeneration. The field checklist identifies the exact references the note type needs.

The generated card uses exact field placeholders, conditional sections and relevant native Anki TTS expressions. Existing supported Anki content formatting is preserved. Empty fields and visually empty markup must not leave orphaned flags, switches, buttons or rows. Shared card code is included in each generated side so the exported templates work independently of the generator.

Field assignment and display preferences are separate. Assignment specifies which content exists on a side; display switches only change the visibility of that content. Switches mean **ON = visible, OFF = hidden**, with these defaults:

- Flags: visible.
- Language text: visible.
- Supplementary information: hidden.

Display settings are shared between sides of the same configuration where applicable. They are namespaced by configuration identity so independent templates do not interfere. Regeneration retains the identity; reset creates a new one. Storage failures must not prevent card use.

## 5. Supported languages and speech strategy

The initial version intentionally supports exactly eleven languages. The user selects a language, not its regional profile. Maintain one source of truth for flags, locales, aliases and voice preferences in [js/languages.js](js/languages.js).

| Language | Primary browser locale | Regional fallback | Native Anki locale |
| --- | --- | --- | --- |
| English | en-US | en-GB | en_US |
| Spanish | es-MX | es-ES | es_MX |
| Portuguese | pt-BR | pt-PT | pt_BR |
| French | fr-FR | — | fr_FR |
| Italian | it-IT | — | it_IT |
| German | de-DE | — | de_DE |
| Norwegian (Bokmål) | nb-NO | — | nb_NO |
| Russian | ru-RU | — | ru_RU |
| Chinese (Mandarin) | zh-CN | — | zh_CN |
| Japanese | ja-JP | — | ja_JP |
| Korean | ko-KR | — | ko_KR |

The original goal was to obtain better natural speech without generating and attaching audio files for each note. Browser speech (particularly where Microsoft Edge exposes natural voices) is the primary practical route, with native Anki replay as a fallback where supported.

Quality and regional preference are distinct. Prefer natural/neural primary, natural/neural regional fallback, generic primary, then generic regional fallback. Within each tier prefer an exposed system voice over a remote voice, then use known voice-name preferences to break ties. An online label alone does not prove natural quality. Only choose voices the actual client exposes; Windows Narrator voice installation is not proof of accessibility from Chromium or Anki. Native Anki TTS is a separate route, not necessarily generic quality.

Handle missing APIs, delayed enumeration, empty lists, startup/network errors and cancellations. Keep retries bounded and avoid duplicate playback or stale callbacks. Report a meaningful status and selected voice when known. A request to replay native Anki audio is not confirmation that it was audible. JavaScript cannot reliably monitor or cancel that native playback. Remote voices may require a connection; the generator itself does not.

Do not introduce Azure, a speech API account or embedded credentials as a default solution. Keep the card readable if speech is unavailable.

## 6. Persistence and portability

The current configuration automatically saves locally, including incomplete edits, and can be exported/imported in versioned JSON. The JSON contains field IDs, names, order, languages, side and supplementary assignments, and configuration identity, not note content. A JSON backup intentionally preserves identity. Import validates the format and allows incomplete drafts to be edited; version 1 supports up to 200 fields. Local browser storage may be unavailable on certain file origins or in private browsing, so JSON is the portable backup.

Flags are embedded vectors. Optional font media in Anki can improve typography; system fonts maintain readability without those files. Generation needs no network access once the app files are available.

## 7. Source map

| Source | Responsibility |
| --- | --- |
| `index.html`, `app.css`, `js/app.js` | Editor, ordering, controls, output dialogs, clipboard and persistence |
| `js/config.js` | Preset, field/configuration identity, validation, movement and JSON format |
| `js/languages.js`, `js/voice.js` | Central language metadata and capability-aware speech selection |
| `js/templates.js`, `js/card-runtime.js`, `js/card-style.js` | Template generation, self-contained card behavior, shared styling |
| `tests/` | Existing configuration, generation and browser checks |
| `FRONTCARD`, `BACKCARD`, `STYLE`, `CONTEXT` | Original references, preserved rather than treated as the new default |

Make changes at the appropriate source component rather than manually editing generated copies. Keep the editor and generated cards separate, and avoid introducing a second language or card behavior registry.

## 8. Verification boundaries and future work

Existing verification is recorded separately in [VERIFICATION.md](VERIFICATION.md). At the original generator release, the core and browser suites passed, including exported cards rendered with simulated Anki values and controlled speech APIs. That does not establish real-client template compatibility or audible Windows/Anki speech. Actual Anki Desktop, AnkiWeb and mobile playback, platform voice exposure, and direct file opening in a normal local browser were not verified by that implementation run.

When future functional changes are requested, preserve the behavior described above and check the actual exported result, not merely the editor. Do not claim that a speech request, simulated replay or browser check proves real-client playback. A custom-language editor, Undo, a visual preview and any integrations are outside the original first-version requirements. If a preview is introduced later, render the actual generated templates with sample values so it cannot diverge from the export.

This document records the project's design and shipped approach; it is not a new feature specification or a new test report.
