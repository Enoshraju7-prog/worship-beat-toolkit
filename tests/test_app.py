"""Load the actual local UI and use its buttons the way a person does."""

import json
from pathlib import Path
import shutil
import sys

import pytest

pytest.importorskip("streamlit")
from streamlit.testing.v1 import AppTest
from worship_beats.project import is_approved, load_project, save_json

APP = Path(__file__).resolve().parents[1] / "src/worship_beats/app.py"


def start():
    """Open the app. The very first start takes long on a slow Mac, so there is time."""
    return AppTest.from_file(str(APP), default_timeout=180).run()


@pytest.fixture
def opened(project, monkeypatch):
    """The app with the test project open, and the path of that project."""
    p, path = project
    p["source"]["master"] = p["stem"]
    save_json(path, p)
    monkeypatch.setattr(sys, "argv", [str(APP), str(path)])
    app = start()
    assert not app.exception
    return app, path


@pytest.fixture
def second(opened):
    """The path of another song: the same settings, but in a folder of its own."""
    path = opened[1]
    other = path.parent / "second" / "project.json"
    shutil.copytree(path.parent / "stems", other.parent / "stems")
    p = load_project(path)
    p["name"] = "Second song"
    save_json(other, p)
    return other


def open_song(app, path):
    app.sidebar.text_input[0].set_value(str(path)).run()
    assert not app.exception
    assert app.subheader[0].value == load_project(path)["name"]


def click(app, label):
    next(b for b in app.button if b.label.startswith(label)).click().run()
    assert not app.exception


def note(app):
    return next(t for t in app.text_input if t.label == "Listening review note")


def tick(app):
    app.checkbox[0].check()
    note(app).set_value("Software test with a synthetic sound.").run()


def approve(app):
    tick(app)
    click(app, "Approve selection")


def may_approve(app):
    return not next(b for b in app.button if b.label.startswith("Approve")).disabled


def pack(app):
    """The folder of the pack that the page offers, or None."""
    label = "Latest generated pack: "
    texts = [m.value for m in app.markdown if m.value.startswith(label)]
    assert bool(texts) == bool(app.get("download_button"))
    return Path(texts[0].removeprefix(label)) if texts else None


def identities(fields):
    """Streamlit keeps what is in a field for as long as its identity is the same."""
    return {field.proto.id for field in fields}


def shift_box(app):
    return next(n for n in app.number_input if n.label.startswith("Shift all"))


def starts(path):
    return [pad["source_start"] for pad in load_project(path)["pads"]]


def moved(values, seconds):
    return pytest.approx([value + seconds for value in values])


def test_app_opens_empty(monkeypatch):
    monkeypatch.setattr(sys, "argv", [str(APP)])
    app = start()
    assert not app.exception
    assert app.title[0].value == "Worship Beat Toolkit"


def test_app_loads_project_and_builds_draft(opened):
    app, path = opened
    click(app, "Build listening previews")
    assert list((path.parent / "exports").glob("*/WORSHIP_BEATS.rmxl"))


def test_saving_adds_the_shift_once(opened):
    app, path = opened
    before = starts(path)
    shift_box(app).set_value(0.05)
    click(app, "Save edits")
    assert starts(path) == moved(before, 0.05)
    assert shift_box(app).value == 0
    assert [m.value for m in app.success] == ["Saved. All pads moved by +0.05 seconds."]
    click(app, "Save edits")
    assert starts(path) == moved(before, 0.05)
    assert [m.value for m in app.success] == ["Saved."]


def test_approving_adds_the_shift_once(opened):
    app, path = opened
    before = starts(path)
    shift_box(app).set_value(-0.3)
    approve(app)
    assert starts(path) == moved(before, -0.3)
    assert shift_box(app).value == 0
    assert "Approved export complete" in app.success[0].value
    assert "moved by -0.3 seconds" in app.success[0].value
    assert list((path.parent / "exports").glob("*/WORSHIP_BEATS.rmxl"))
    click(app, "Save edits")
    assert starts(path) == moved(before, -0.3)
    assert is_approved(load_project(path)), "a save without changes keeps the approval"


def test_failed_export_after_approval_does_not_repeat_the_shift(opened, monkeypatch):
    app, path = opened
    before = starts(path)

    def fail(*args, **kwargs):
        raise RuntimeError("disk full")

    monkeypatch.setattr("worship_beats.render.export_project", fail)
    shift_box(app).set_value(0.05)
    approve(app)
    assert "disk full" in app.error[0].value
    assert not app.success
    assert starts(path) == moved(before, 0.05)
    assert shift_box(app).value == 0
    click(app, "Approve selection")
    assert starts(path) == moved(before, 0.05)


def test_previews_use_the_shift_without_saving_it(opened):
    app, path = opened
    before = starts(path)
    shift_box(app).set_value(0.05)
    click(app, "Build listening previews")
    assert starts(path) == before
    assert shift_box(app).value == 0.05
    manifest = next((path.parent / "exports").glob("*/manifest.json")).read_text()
    assert [pad["source_start_seconds"] for pad in json.loads(manifest)] == moved(
        before, 0.05
    )


def test_a_refused_save_keeps_the_shift(opened):
    app, path = opened
    before = starts(path)
    shift_box(app).set_value(-100.0)
    click(app, "Save edits")
    assert app.error and not app.success
    assert starts(path) == before
    assert shift_box(app).value == -100


def test_another_project_opens_with_an_empty_shift(opened):
    app, path = opened
    other = path.with_name("other.json")
    save_json(other, load_project(path))
    shift_box(app).set_value(0.05).run()
    app.sidebar.text_input[0].set_value(str(other)).run()
    assert shift_box(app).value == 0
    click(app, "Save edits")
    assert starts(other) == starts(path)


def test_each_song_offers_its_own_pack(opened, second):
    app, first = opened
    click(app, "Build listening previews")
    first_pack = pack(app)
    assert first_pack.parent == first.parent / "exports"
    open_song(app, second)
    assert pack(app) is None
    click(app, "Build listening previews")
    assert pack(app).parent == second.parent / "exports"
    open_song(app, first)
    assert pack(app) == first_pack


def test_a_tick_does_not_approve_the_next_song(opened, second):
    app, first = opened
    tick(app)
    assert may_approve(app)
    open_song(app, second)
    assert not may_approve(app)
    assert not app.checkbox[0].value and note(app).value == ""
    open_song(app, first)
    assert not may_approve(app)


def test_unsaved_changes_do_not_reach_the_next_song(opened, second):
    app, first = opened
    saved = load_project(second)
    review = [n for n in app.number_input if n.label != "Starting BPM (0 = propose)"]
    for box in review[1:]:
        box.set_value(box.value + 1)
    for box in app.text_area:
        box.set_value("[1]")
    app.run()
    tables = identities(app.dataframe)
    assert len(tables) == 2
    open_song(app, second)
    assert not tables & identities(app.dataframe)
    click(app, "Save edits")
    assert [m.value for m in app.success] == ["Saved."]
    assert load_project(second) == saved


def test_the_next_song_can_be_prepared_in_the_same_page(opened, second, monkeypatch):
    app, first = opened
    click(app, "Build listening previews")
    tick(app)
    uploader = identities(app.get("file_uploader"))
    monkeypatch.setattr("worship_beats.pipeline.prepare", lambda *a, **k: second)
    link = next(t for t in app.text_input if t.label.startswith("YouTube link"))
    link.set_value("second-song.wav")
    click(app, "Prepare draft")
    assert app.subheader[0].value == "Second song"
    assert pack(app) is None and not may_approve(app)
    assert not uploader & identities(app.get("file_uploader")), "an old file would win"


def test_the_page_follows_a_file_that_was_changed_elsewhere(opened):
    app, path = opened
    p = load_project(path)
    p["target_bpm"] = 90.0
    p["columns"][1] = [2, 0, 0, 0, 0, 0]
    save_json(path, p)
    click(app, "Save edits")
    assert load_project(path) == p, "old values from the page must not go into the file"
