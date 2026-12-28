"""Offline Anki import smoke test. Install anki==26.11 and run with Python 3.12.

Pass an optional path to the original Bokmål lesson directory. Only the three
sample records per file are imported. No existing collection is opened.
"""

import argparse
import csv
import html
import json
import tempfile
from importlib.metadata import version
from pathlib import Path

from anki.collection import Collection
from anki.import_export_pb2 import CsvMetadata, ImportCsvRequest
from anki.scheduler.v3 import CardAnswer

ROOT = Path(__file__).resolve().parents[1]
TYPES = {"Questions": "LL1", "Vocabulary": "LL2", "Examples": "LL2"}
SYNTHETIC = {
    "Questions": [
        ["demo•q1", "Which form is plural?", "<b>Books.</b><br>Compare <i>book</i>.", "Demo::Questions::01"],
        ["demo•q2", "How many sides?", "<b>Two.</b>", "Demo::Questions::01"],
        ["demo•q3", "Choose A | B", "Option B", "Demo::Questions::02"],
    ],
    "Vocabulary": [
        ["demo•w1", "en-US•sea", "nb-NO•hav", "Demo::Vocabulary::EN-NB"],
        ["demo•w2", "en-US•island", "nb-NO•øy", "Demo::Vocabulary::EN-NB"],
        ["demo•w3", "nb-NO•hav", "en-US•sea", "Demo::Vocabulary::NB-EN"],
    ],
    "Examples": [
        ["demo•x1", "en-US•It is cold.", "nb-NO•Det er kaldt.", "Demo::Examples::01"],
        ["demo•x2", 'en-US•Say "A | B".', 'nb-NO•Si "A | B".', "Demo::Examples::02"],
        ["demo•x3", "en-US•Use <a> & <b>.", "nb-NO•Bruk <a> & <b>.", "Demo::Examples::02"],
    ],
}


def write_rows(path, rows):
    name = TYPES[path.stem]
    with path.open("w", encoding="utf-8", newline="") as out:
        out.write(f"#separator:Pipe\n#html:{str(name == 'LL1').lower()}\n#notetype:{name}\n#deck column:4\n")
        csv.writer(out, delimiter="|", lineterminator="\n").writerows(rows)


def prepare(directory, source=None):
    samples = {}
    for stem in TYPES:
        path = directory / f"{stem}.txt"
        if source is None:
            write_rows(path, SYNTHETIC[stem])
        else:
            # Preserve header bytes and each selected CSV record, including
            # quoting and line endings. A record can span physical lines.
            lines = (source / path.name).read_bytes().decode("utf-8").splitlines(keepends=True)
            selected = lines[:4]
            reader = csv.reader(lines[4:], delimiter="|", strict=True)
            start = 4
            for i in range(3):
                row = next(reader)
                if stem == "Vocabulary" and i == 2:
                    while not row[3].endswith("::NB-EN"):
                        start = 4 + reader.line_num
                        row = next(reader)
                end = 4 + reader.line_num
                selected.extend(lines[start:end])
                start = end
            path.write_bytes("".join(selected).encode("utf-8"))
        with path.open(encoding="utf-8", newline="") as f:
            for _ in range(4):
                next(f)
            samples[stem] = list(csv.reader(f, delimiter="|", strict=True))
        assert len(samples[stem]) == 3 and all(len(row) == 4 for row in samples[stem])
    words = samples["Vocabulary"]
    assert words[0][1:3] == [words[2][2], words[2][1]]
    return samples


def install(col):
    models = col.models
    for name in ("LL1", "LL2"):
        model = models.new(name)
        for field in ("ID", "Front", "Back"):
            models.add_field(model, models.new_field(field))
        template = models.new_template("Card 1")
        template["qfmt"] = (ROOT / name / "Front.html").read_text(encoding="utf-8")
        template["afmt"] = (ROOT / name / "Back.html").read_text(encoding="utf-8")
        model["css"] = (ROOT / name / "Styling.css").read_text(encoding="utf-8")
        models.add_template(model, template)
        models.add_dict(model)


def import_file(col, path):
    meta = col.get_csv_metadata(str(path), None)
    assert meta.delimiter == CsvMetadata.PIPE and meta.deck_column == 4
    assert meta.is_html == (TYPES[path.stem] == "LL1")
    assert meta.global_notetype.id == col.models.by_name(TYPES[path.stem])["id"]
    assert list(meta.global_notetype.field_columns) == [1, 2, 3] and not meta.guid_column
    meta.dupe_resolution = CsvMetadata.UPDATE
    meta.match_scope = CsvMetadata.NOTETYPE
    return col.import_csv(ImportCsvRequest(path=str(path), metadata=meta)).log


def check(col, directory, samples):
    install(col)
    for stem in TYPES:
        log = import_file(col, directory / f"{stem}.txt")
        assert len(log.new) == 3

    expected = {
        key: (TYPES[name], front, back, deck)
        for name, rows in samples.items()
        for key, front, back, deck in rows
    }
    assert len(expected) == len(col.find_notes("")) == len(col.find_cards("")) == 9
    for nid in col.find_notes(""):
        note = col.get_note(nid)
        key = note["ID"]
        kind, front, back, deck = expected.pop(key)
        assert note.guid != key and note.note_type()["name"] == kind
        assert note.keys() == ["ID", "Front", "Back"]
        values = note.fields[1:]
        if kind == "LL2":
            values = [html.unescape(field) for field in values]
        assert values == [front, back]
        card, = note.cards()
        assert col.decks.name(card.did) == deck
        question, answer = card.question(), card.answer()
        assert note["Front"] in question and note["Back"] not in question
        assert note["Front"] in answer and note["Back"] in answer
        assert key not in question + answer and deck not in question + answer
        assert not card.question_av_tags() and not card.answer_av_tags()

    # Review a vocabulary note, then compare Anki's stored scheduling data
    # and complete review log after both imports.
    col.decks.select(col.decks.id_for_name(samples["Vocabulary"][0][3]))
    queued = col.sched.get_queued_cards().cards[0]
    card = col.get_card(queued.card.id)
    card.start_timer()
    response = col.sched.build_answer(card=card, states=queued.states, rating=CardAnswer.GOOD)
    col.sched.answer_card(response)
    assert col.get_card(card.id).reps == 1
    cards = col.db.all("SELECT * FROM cards ORDER BY id")
    reviews = col.db.all("SELECT * FROM revlog ORDER BY id")
    assert len(reviews) == 1 and reviews[0][1] == card.id

    for stem in TYPES:
        log = import_file(col, directory / f"{stem}.txt")
        assert len(log.duplicate) == 3

    path = directory / "Vocabulary.txt"
    original = card.note()
    row = next(row for row in samples["Vocabulary"] if row[0] == original["ID"])
    corrected = [row[0], row[1], row[2] + "!", row[3]]
    write_rows(path, [corrected])
    log = import_file(col, path)
    assert len(log.first_field_match) == 1 and log.first_field_match[0].id.nid == original.id
    updated = col.get_note(original.id)
    assert updated.guid == original.guid
    assert [html.unescape(field) for field in updated.fields] == corrected[:3]
    assert len(col.find_notes("")) == 9
    assert col.db.all("SELECT * FROM cards ORDER BY id") == cards
    assert col.db.all("SELECT * FROM revlog ORDER BY id") == reviews


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lesson", nargs="?", type=Path)
    parser.add_argument(
        "--sample-json", type=Path, metavar="PATH",
        help="Write the nine rows to a private file outside the repository for layout.cjs.",
    )
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        samples = prepare(directory, args.lesson)
        if args.sample_json:
            args.sample_json.write_text(json.dumps(samples, ensure_ascii=False), encoding="utf-8")
        col = Collection(str(directory / "collection.anki2"))
        try:
            check(col, directory, samples)
        finally:
            col.close()
    print(
        f"Anki {version('anki')} ({'lesson sample' if args.lesson else 'synthetic'}) passed. "
        "9 notes, 9 cards, 18 faces, 1 review, 9 unchanged, 1 corrected. "
        "Deck assignments, scheduling and review history preserved."
    )
