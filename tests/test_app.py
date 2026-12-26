"""Load the actual local UI and use its buttons the way a person does."""

import json
from pathlib import Path
import sys

import pytest

pytest.importorskip("streamlit")
from streamlit.testing.v1 import AppTest
from worship_beats.project import is_approved, load_project, save_json

APP = Path(__file__).resolve().parents[1] / "src/worship_beats/app.py"


@pytest.fixture
def opened(project, monkeypatch):
    """The app with the test project open, and the path of that project."""
    p, path = project
    p["source"]["master"] = p["stem"]
    save_json(path, p)
    monkeypatch.setattr(sys, "argv", [str(APP), str(path)])
    app = AppTest.from_file(str(APP)).run(timeout=30)
    assert not app.exception
    return app, path


def click(app, label):
    next(b for b in app.button if b.label.startswith(label)).click().run(timeout=60)
    assert not app.exception


def approve(app):
    app.checkbox[0].check()
    note = next(t for t in app.text_input if t.label == "Listening review note")
    note.set_value("Software test with a synthetic sound.").run(timeout=30)
    click(app, "Approve selection")


def shift_box(app):
    return next(n for n in app.number_input if n.label.startswith("Shift all"))


def starts(path):
    return [pad["source_start"] for pad in load_project(path)["pads"]]


def moved(values, seconds):
    return pytest.approx([value + seconds for value in values])


def test_app_opens_empty(monkeypatch):
    monkeypatch.setattr(sys, "argv", [str(APP)])
    app = AppTest.from_file(str(APP)).run(timeout=30)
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
    shift_box(app).set_value(0.05).run(timeout=30)
    app.sidebar.text_input[0].set_value(str(other)).run(timeout=30)
    assert shift_box(app).value == 0
    click(app, "Save edits")
    assert starts(other) == starts(path)
