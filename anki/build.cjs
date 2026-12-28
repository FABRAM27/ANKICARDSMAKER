// From the repository root: node anki/build.cjs [--check]
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "src", file), "utf8");
require("../js/languages.js");
require("../js/voice.js");
const { languages, createVoiceTools } = globalThis.AnkiMaker;
const runtime = require("./src/runtime.cjs");
const player = require("./src/player.cjs");

// Only registry data and source code go in scripts. Anki substitutes plain text
// into normal elements, even on clients that execute no JavaScript.
const script = `(${runtime})(\n  ${JSON.stringify(Object.values(languages), null, 2)},\n  (${createVoiceTools})(),\n  ${player}\n);`.replace(/<\//g, "<\\/");
if (script.includes("{{")) throw Error("Unexpected Anki replacement in script");

function row(field) {
  const kind = field === "Front" ? "cue" : "answer";
  return `  {{#${field}}}<div class="ll-row ll-${kind}">
    <div class="ll-text" dir="auto">{{${field}}}</div>
  </div>{{/${field}}}`;
}
function face(type, reveal) {
  const parts = [`<section class="ll-card ${type.toLowerCase()}${reveal ? " ll-revealed" : ""}">`, row("Front")];
  if (reveal) parts.push(row("Back"));
  if (type === "LL2") {
    parts.push('  <div class="ll-prefs" role="group" aria-label="Card preferences" hidden>');
    for (const label of ["Flags", "Text", "Autoplay"]) {
      parts.push(`    <label class="tappable">${label}<input type="checkbox" role="switch" data-pref="${label.toLowerCase()}" checked></label>`);
    }
    parts.push('  </div>', '  <div class="ll-status" role="status" aria-live="polite" aria-atomic="true"></div>');
  }
  parts.push("</section>");
  if (type === "LL2") parts.push("<script>", script, "</script>");
  return parts.join("\n") + "\n";
}

for (const type of ["LL1", "LL2"]) {
  const dir = path.join(__dirname, type);
  const outputs = {
    "Front.html": face(type, false),
    "Back.html": face(type, true),
    "Styling.css": read("common.css") + (type === "LL2" ? "\n" + read("controls.css") : "")
  };
  for (const [name, code] of Object.entries(outputs)) {
    const file = path.join(dir, name);
    if (process.argv.includes("--check")) {
      if (fs.readFileSync(file, "utf8") !== code) throw Error("Regenerate " + file);
    } else {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, code);
    }
  }
}
