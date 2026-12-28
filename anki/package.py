"""Create a portable kit from checked-in exports. Run from the repository root."""
import json
import subprocess
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parent
target = Path(sys.argv[1]) if len(sys.argv) > 1 else root.parent / "test-artifacts"
target.mkdir(exist_ok=True, parents=True)
subprocess.run(["node", str(root / "build.cjs"), "--check"], check=True)

templates = {
    kind: {file: (root / kind / file).read_text(encoding="utf-8")
           for file in ("Front.html", "Back.html", "Styling.css")}
    for kind in ("LL1", "LL2")
}
source = (root / "src/preview.html").read_text(encoding="utf-8")
# Keep script end tags in the copied code inert until inserted into the preview.
encoded = json.dumps(templates, ensure_ascii=False).replace("<", r"\u003c")
examples = (root / "tests/languages.json").read_text(encoding="utf-8")
source = source.replace("__SAMPLES__", examples.strip().replace("<", r"\u003c"))
preview = target / "Copy-and-preview.html"
preview.write_text(source.replace("__EXPORTS__", encoded), encoding="utf-8")

dest = target / "LL1-LL2-Anki.zip"
with ZipFile(dest, "w", compression=ZIP_DEFLATED) as kit:
    kit.write(preview, "anki/" + preview.name)
    for name in ("README.md", "VERIFICATION.md"):
        kit.write(root / name, "anki/" + name)
    for kind, files in templates.items():
        for file in files:
            kit.write(root / kind / file, f"anki/{kind}/{file}")
    for name in ("_GoogleFont.ttf", "_GoogleFont-Italic.ttf", "OFL.txt"):
        kit.write(root / "media" / name, "anki/media/" + name)
    for name in ("import_check.py", "speech.cjs", "android.cjs", "layout.cjs", "languages.json"):
        kit.write(root / "tests" / name, "anki/tests/" + name)

with ZipFile(dest) as kit:
    assert kit.testzip() is None
    for kind, files in templates.items():
        for file, code in files.items():
            assert kit.read(f"anki/{kind}/{file}").decode("utf-8") == code
print(dest.resolve())
