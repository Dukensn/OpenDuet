#!/usr/bin/env python3
"""Build the smoke-test request for the Openjutsu endpoint (5 s at 480p).

    python3 make-test-input.py SOURCE.mp4 CHARACTER.(png|jpg) OUT.json

The test media used so far:
- source: Pexels video 10373924 by RODNAE Productions (Pexels licence: free to use and modify),
  mirrored at huggingface.co/datasets/cj-mills/pexels-object-tracking-test-videos;
- character: a fictional cartoon character generated with FLUX.1 Schnell (Apache 2.0), so no
  real person's likeness is used.

The clip gets a silent audio track: H3 follows the source's audio timing, and this clip has none.
Needs ffmpeg on PATH.
"""

import base64
import json
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SECONDS = 5.0
RESOLUTION = 480


def main() -> None:
    source, character, out = (Path(a) for a in sys.argv[1:4])
    with tempfile.TemporaryDirectory() as tmp:
        clip = Path(tmp) / "source.mp4"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(source),
             "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
             "-t", str(SECONDS + 0.5), "-map", "0:v:0", "-map", "1:a:0",
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
             "-c:a", "aac", "-shortest", str(clip)],
            check=True,
        )
        ref = Path(tmp) / "reference.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(character), str(ref)], check=True)

        graph = json.loads((HERE.parent / "workflow" / "swap.api.json").read_text())
        graph["30"]["inputs"]["file"] = "source.mp4"
        graph["9"]["inputs"]["image"] = "reference.png"
        graph["trim"]["inputs"].update(start_time=0, duration=SECONDS)
        graph["31"]["inputs"].update(resolution=RESOLUTION, duration_seconds=SECONDS)
        graph["801"]["inputs"].update(
            prompt="Replace the selected person in <Video 1> with the character in <Picture 1>. "
            "Preserve the source performance, scene and audio timing.",
            seed=7,
        )
        # No first-frame anchor, as swap.ts does when none is given.
        for node in ("anchor_image", "anchor_fit"):
            graph.pop(node, None)
        graph["803"]["inputs"].pop("anchor", None)
        graph["803"]["inputs"]["use_anchor"] = False

        payload = {
            "input": {
                "workflow": graph,
                "images": [
                    {"name": "source.mp4", "image": base64.b64encode(clip.read_bytes()).decode()},
                    {"name": "reference.png", "image": base64.b64encode(ref.read_bytes()).decode()},
                ],
            }
        }
    out.write_text(json.dumps(payload))
    print(f"{out}: {out.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
