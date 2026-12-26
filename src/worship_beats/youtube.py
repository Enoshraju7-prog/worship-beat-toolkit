"""What a YouTube link needs, and what went wrong when a download fails."""

from __future__ import annotations
import importlib.util
import re
import shutil
import sysconfig


def find_deno() -> str | None:
    """Look where yt-dlp looks: beside this Python first, then on the PATH."""
    beside_python = shutil.which("deno", path=sysconfig.get_path("scripts"))
    return beside_python or shutil.which("deno")


def missing_parts() -> list[str]:
    """Name the missing parts that only YouTube links need. Local files work without."""
    parts = {
        "yt-dlp": importlib.util.find_spec("yt_dlp"),
        "yt-dlp-ejs": importlib.util.find_spec("yt_dlp_ejs"),
        "Deno": find_deno(),
    }
    return [name for name, found in parts.items() if not found]


def failure(exc: Exception) -> str:
    """Give yt-dlp's reason in one line, without colour codes and command-line advice."""
    reason = re.sub(r"\x1b\[[0-9;]*m", "", str(exc)).strip().split("\n")[0]
    reason = re.sub(r"^(ERROR: )?(\[[\w:]+\] [\w-]+: )?", "", reason)
    reason = re.split(r"; please report this issue|\. Use --", reason)[0].rstrip(". ")
    if reason == "Requested format is not available":
        reason = "YouTube refused to give the sound of this video"
    text = f"YouTube download unavailable: {reason or type(exc).__name__}. "
    missing = missing_parts()
    if missing:
        text += (
            f"Missing on this computer: {', '.join(missing)}. Run the setup script again, "
            "or: .venv/bin/python -m pip install -U 'yt-dlp[default,deno]'. "
        )
    return text + (
        "Supply an authorized local audio/video file; no access-control bypass is attempted."
    )
