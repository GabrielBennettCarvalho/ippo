"""Shrinks jmdict-simplified's common-words JSON to what ippo's word lookup needs.

Source:  https://github.com/scriptin/jmdict-simplified (jmdict-eng-common-*.json.zip)
License: CC BY-SA 4.0, from JMdict by the EDRDG (see CREDITS.md)
Usage:   python -X utf8 tools/build_dict.py path/to/jmdict-eng-common.json.zip

Each entry becomes [kanji[], kana[], senses[[pos, "gloss; gloss"]], usuallyKana].
"""
import json
import sys
import zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "dict" / "words.json"

archive = zipfile.ZipFile(sys.argv[1])
data = json.loads(archive.read(archive.namelist()[0]))
entries = []
for word in data["words"]:
    senses = [
        [" ".join(s["partOfSpeech"]), "; ".join(g["text"] for g in s["gloss"][:4])]
        for s in word["sense"][:4]
        if s["gloss"]
    ]
    if not senses:
        continue
    usually_kana = int(any("uk" in s["misc"] for s in word["sense"][:1]))
    entries.append([[k["text"] for k in word["kanji"]], [k["text"] for k in word["kana"]], senses, usually_kana])

OUT.write_text(json.dumps(entries, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{len(entries)} words, {OUT.stat().st_size / 1e6:.1f} MB")
