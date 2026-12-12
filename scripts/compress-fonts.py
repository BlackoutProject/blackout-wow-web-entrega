"""Lossless WOFF2 packaging; keep the original glyphs, metrics and licenses."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / ".qa" / "font-tools"))
from fontTools.ttLib import TTFont

report = []
for source in sorted((root / "public" / "fonts").glob("*.ttf")):
    target = source.with_suffix(".woff2")
    font = TTFont(source)
    original_glyphs = font.getGlyphOrder()
    original_cmap = font.getBestCmap()
    font.flavor = "woff2"
    font.save(target)
    check = TTFont(target)
    assert check.getGlyphOrder() == original_glyphs
    assert check.getBestCmap() == original_cmap
    report.append({"font": source.name, "before": source.stat().st_size, "after": target.stat().st_size})
print(json.dumps(report, indent=2))
