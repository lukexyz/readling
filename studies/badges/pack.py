"""Pack the playable stage collections."""
import io
import tomllib
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DIST = ROOT / "dist"
FAMILIES = ("oak", "poppy", "moth", "book", "compass")


def badge_webp(key):
    with Image.open(ROOT / "assets/videos/badge-studies" / (key + ".png")) as image:
        assert image.mode == "RGBA" and image.size == (384, 384), key
        box = image.getchannel("A").getbbox()
        assert box and min(box[0], box[1], 384-box[2], 384-box[3]) >= 4, key
        buffer = io.BytesIO()
        image.save(buffer, "WEBP", quality=91, method=6, alpha_quality=100)
        return buffer.getvalue()


output = DIST / "assets/badges"
output.mkdir(parents=True, exist_ok=True)
with (DIST / "words.toml").open("rb") as source:
    sets = set(FAMILIES)
    sets.update(stage["badges"] for stage in tomllib.load(source)["stages"] if "badges" in stage)
for family in sorted(sets):
    for level in range(1, 6):
        key = f"{family}-{level}"
        (output / (key + ".webp")).write_bytes(badge_webp(key))
print(f"Packed {len(sets)*5} game badges in {output}")
