"""Local audio tools. Musical approval is always distinct from technical validation."""

import os
import sysconfig

__version__ = "0.1.0"

# Programs that were installed beside this Python count too: FFmpeg on an Intel Mac.
# They come last, so that a program which is already on the computer goes first.
os.environ["PATH"] = os.pathsep.join(
    [os.environ.get("PATH", os.defpath), sysconfig.get_path("scripts")]
)
