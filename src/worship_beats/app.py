"""Streamlit UI. All processing stays local; Terminal shows model-level progress."""

from __future__ import annotations
from pathlib import Path
import json
import sys
import numpy as np
import pandas as pd
import streamlit as st
from worship_beats.project import (
    load_project,
    save_json,
    approve,
    validate_project,
    resolve_asset,
)
from worship_beats.pipeline import prepare
from worship_beats.render import export_project
from worship_beats.audio import time_seconds

st.set_page_config(page_title="Worship Beat Toolkit", layout="wide")
st.title("Worship Beat Toolkit")
st.caption(
    "Prepare → listen and adjust → export. Local processing; no Codex or paid API required."
)
st.info(
    "Automatic timing and fill labels are proposals, not proof of musical correctness. Only one complete drum pad should play at a time."
)
default = sys.argv[1] if len(sys.argv) > 1 else ""
path = st.sidebar.text_input(
    "Project JSON to review", value=st.session_state.get("project_path", default)
)
with st.expander("Prepare a new song", expanded=not bool(path)):
    url = st.text_input("YouTube link or local media path")
    upload = st.file_uploader(
        "Or upload audio/video",
        type=["wav", "mp3", "m4a", "flac", "aif", "aiff", "webm", "mp4", "mov"],
        # Empty again after each prepared song: an upload is used instead of the link.
        key=f"upload {st.session_state.get('project_path')}",
    )
    job = st.text_input("New/resumable job folder", value="jobs/my-song")
    col1, col2, col3 = st.columns(3)
    start = col1.text_input("Start (seconds / mm:ss / hh:mm:ss)", value="0")
    end = col2.text_input("End (blank = source end)")
    bpm = col3.number_input("Starting BPM (0 = propose)", 0.0, 300.0, 0.0, 0.1)
    pulses = st.number_input("Sampler pulses per cycle (not notation meter)", 1, 16, 4)
    mode = st.selectbox("Output audio", ["drums", "instrumental"])
    shifts = st.selectbox(
        "Separation quality/time", ["1 shift — standard", "2 shifts — slower averaging"]
    )
    if st.button("Prepare draft", type="primary"):
        try:
            source = url
            if upload:
                folder = Path(job).expanduser().resolve()
                folder.mkdir(parents=True, exist_ok=True)
                name = Path(upload.name).name
                dest = folder / ("uploaded_" + name)
                if dest.exists():
                    raise FileExistsError(
                        "Upload already exists; use the local file path or a different job."
                    )
                dest.write_bytes(upload.getbuffer())
                source = str(dest)
            if not source:
                raise ValueError("Choose a source.")
            with st.status("Preparing…", expanded=True) as status:
                project = prepare(
                    source,
                    Path(job),
                    time_seconds(start),
                    time_seconds(end) if end else None,
                    bpm or None,
                    pulses,
                    mode,
                    False,
                    int(shifts[0]),
                    progress=st.write,
                )
                status.update(label="Draft ready", state="complete")
            st.session_state["project_path"] = str(project)
            st.rerun()
        except Exception as exc:
            st.error(str(exc))

if not path:
    st.write("Choose a song above, or enter an existing project.json in the sidebar.")
    st.stop()
try:
    project_file = Path(path).expanduser().resolve()
    p = load_project(project_file)
except Exception as exc:
    st.error(str(exc))
    st.stop()
# What the page remembers about this song and no other: how often it was saved, its latest
# pack, and what the last click did (shown at its button). The dict is changed in place:
# Streamlit can stop a run wherever st.session_state itself changes.
song = st.session_state.setdefault(f"song {project_file}", {"saves": 0})
done = song.pop("done", {})
saved_state = hash(json.dumps(p))


def field(name):
    """The key of an edit field. A field with a new key starts again from project.json:
    for every other song, and whenever the file has changed."""
    return f"{name} {project_file} {saved_state}"


st.subheader(p["name"])
st.caption(
    "Source timing is relative to the selected excerpt. Originals and stems are retained in the job folder."
)
analysis = (
    json.loads((project_file.parent / p["analysis_file"]).read_text())
    if p.get("analysis_file") and (project_file.parent / p["analysis_file"]).exists()
    else {}
)
for warning in analysis.get("warnings", []):
    st.warning(warning)
if analysis.get("tempo_candidates"):
    with st.expander("Tempo candidates and local timing diagnostics"):
        st.dataframe(pd.DataFrame(analysis["tempo_candidates"]), hide_index=True)
        st.dataframe(pd.DataFrame(analysis.get("local_grids", [])), hide_index=True)
features = project_file.parent / "features.npz"
if features.exists():
    z = np.load(features)
    t = z["times"]
    e = z["energy"]
    st.line_chart(
        pd.DataFrame(e[:, ::8].T, index=t[::8], columns=["Low", "Mid", "High"]),
        height=170,
    )
with st.expander("Listen to source excerpt and separated audio"):
    st.audio(str(resolve_asset(project_file, p["source"]["master"])))
    st.audio(str(resolve_asset(project_file, p["stem"])))
c1, c2, c3 = st.columns(3)
new_bpm = c1.number_input(
    "Project BPM", 20.0, 300.0, float(p["target_bpm"]), 0.1, key=field("bpm")
)
new_pulses = c2.number_input(
    "Pulses per cycle", 1, 16, int(p["pulses_per_cycle"]), key=field("pulses")
)
new_phase = c3.number_input(
    "Analysis phase (seconds)",
    0.0,
    value=float(p["grid"]["phase_seconds"]),
    step=0.005,
    format="%.6f",
    key=field("phase"),
)
st.caption(
    "Per-pad source_start controls the actual cut. Changing the analysis phase alone does not move existing pads; use the shift control below."
)
shift = st.number_input(
    "Shift all existing pad starts by seconds",
    value=0.0,
    step=0.005,
    format="%.6f",
    key=f"shift {project_file} {song['saves']}",
    help="Added once to every pad when you save or approve. Then this box goes back to 0. "
    "Listening previews use the shift too, but do not save it.",
)
st.write(
    "Edit numbered pads: section, role, source boundary, local cycle period, length and mode. Delete unwanted rows; add only genuine source patterns."
)
table = st.data_editor(
    pd.DataFrame(p["pads"]),
    num_rows="dynamic",
    hide_index=True,
    use_container_width=True,
    column_config={
        "mode": st.column_config.SelectboxColumn(options=["Loop", "One Shot"])
    },
    key=field("pads"),
)
st.write("Placement: rows run top to bottom; columns are vertical. Use 0 for empty.")
layout = st.data_editor(
    pd.DataFrame({f"Column {i + 1}": c for i, c in enumerate(p["columns"])}),
    hide_index=True,
    key=field("layout"),
)
sections = st.text_area(
    "Section landmarks JSON (labels plus source times; optional)",
    json.dumps(p.get("sections", []), ensure_ascii=False, indent=2),
    key=field("sections"),
)
routes = st.text_area(
    "Source-adjacent routes JSON", json.dumps(p.get("routes", [])), key=field("routes")
)
pairs = st.text_area(
    "Separate-fill / combined-fill pairs JSON",
    json.dumps(p.get("fill_pairs", [])),
    key=field("pairs"),
)
demos = st.text_area(
    "Demo sequences JSON", json.dumps(p.get("demos", {}), indent=2), key=field("demos")
)


def edited():
    q = json.loads(json.dumps(p))
    q.update(target_bpm=new_bpm, pulses_per_cycle=int(new_pulses))
    q["grid"]["phase_seconds"] = new_phase
    q["pads"] = json.loads(table.to_json(orient="records"))
    for item in q["pads"]:
        if float(item["number"]) != int(item["number"]) or float(item["cycles"]) != int(
            item["cycles"]
        ):
            raise ValueError("Pad numbers and cycles must be whole numbers.")
        item["number"] = int(item["number"])
        item["cycles"] = int(item["cycles"])
        # Rounded, so that a later save without changes cannot alter the number and
        # with it the approval (the table keeps 10 decimals).
        item["source_start"] = round(float(item["source_start"]) + shift, 9)
    q["columns"] = []
    for c in layout:
        values = layout[c].fillna(0)
        if any(float(v) != int(v) for v in values):
            raise ValueError("Layout values must be whole pad numbers or 0.")
        q["columns"].append([int(v) for v in values])
    q["sections"] = json.loads(sections)
    q["routes"] = json.loads(routes)
    q["fill_pairs"] = json.loads(pairs)
    q["demos"] = json.loads(demos)
    validate_project(q)
    return q


def save(q):
    """Write project.json, empty the shift box and say what was done."""
    save_json(project_file, q)
    song["saves"] += 1
    return "Saved." + (f" All pads moved by {shift:+g} seconds." if shift else "")


if st.button("Save edits (invalidates earlier approval when selection changes)"):
    try:
        song["done"] = {"saved": save(edited())}
        st.rerun()
    except Exception as exc:
        st.error(str(exc))
if "saved" in done:
    st.success(done["saved"])
if st.button("Build listening previews / draft pack"):
    try:
        q = edited()
        song["pack"] = str(export_project(q, project_file, draft=True))
    except Exception as exc:
        st.error(str(exc))
result = song.get("pack")
if result:
    st.write("Latest generated pack: " + result)
    for f in sorted((Path(result) / "LISTEN_FIRST_DO_NOT_IMPORT").glob("*.wav")):
        st.write(f.stem)
        st.audio(str(f), loop=False)
    files = sorted(Path(result).glob("[0-9][0-9].wav"))
    if files:
        f = st.selectbox(
            "Audition one pad repeatedly", files, format_func=lambda v: v.name
        )
        st.audio(str(f), loop=True)
checked = st.checkbox(
    "I listened to repeated loops and transition demos and approve these exact settings.",
    key=f"listened {project_file}",
)
note = st.text_input("Listening review note", key=f"note {project_file}")
if st.button("Approve selection and export final pack", disabled=not checked):
    try:
        q = edited()
        approve(q, note)
        text = save(q)
        try:
            song["pack"] = str(export_project(q, project_file))
            text += " Approved export complete. Test on your actual Remixlive device."
            song["done"] = {"approved": text}
        except Exception as exc:
            song["done"] = {"failed": f"{text} The export failed: {exc}"}
        st.rerun()
    except Exception as exc:
        st.error(str(exc))
if "approved" in done:
    st.success(done["approved"])
if "failed" in done:
    st.error(done["failed"])
if result:
    for name in ("WORSHIP_BEATS.rmxl", "NUMBERED_WAV_PACK.zip", "START_HERE.txt"):
        f = Path(result) / name
        if f.exists():
            st.download_button("Download " + name, f.read_bytes(), file_name=name)
st.caption(
    "Editing anything after approval invalidates it. Musical quality, desktop round-trip and iPhone/iPad verification are separate checks."
)
