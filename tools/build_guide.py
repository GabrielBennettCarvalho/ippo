"""Turns the single-page copy of Tae Kim's grammar guide into one JSON file per lesson.

Source:  https://kenrick95.github.io/itazuraneko/grammar/taekim.html
License: CC BY-NC-SA 3.0 US (the output keeps that license, see CREDITS.md)
Usage:   python -X utf8 tools/build_guide.py path/to/taekim.html
         python -X utf8 tools/build_guide.py --sentences    only picks the test sentences again, from the lessons made before

Only a short list of plain tags is kept; scripts, styles and attributes are dropped.
"""
import html
import json
import re
import sys
from difflib import SequenceMatcher
from html.parser import HTMLParser
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "web" / "data" / "guide"
VOID = {"br", "hr", "img"}
KEEP = {"p", "ul", "li", "table", "caption", "tr", "th", "td", "strong", "em", "h4"}
JP = r"\u3000-\u30ff\u3400-\u9fff\uff00-\uffef"
CHAPTERS = {
    "The Writing System": "Writing system",
    "Basic Grammatical Structures": "Basic grammar",
    "Essential Grammar": "Essential grammar",
    "Special Expressions": "Special expressions",
    "Advanced Topics": "Advanced topics",
}
SKIP = {"Before you start", "Chapter Overview", "Misc."}


class Node:
    def __init__(self, tag, attrs=None):
        self.tag, self.attrs, self.kids = tag, dict(attrs or {}), []

    def text(self):
        return "".join(k if isinstance(k, str) else k.text() for k in self.kids)

    def find(self, tag):
        return [k for k in self.kids if isinstance(k, Node) and k.tag == tag]


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        if tag in {"li", "tr", "td", "th", "p"}:  # close what the source forgot to close
            while self.stack[-1].tag == tag:
                self.stack.pop()
        self.stack[-1].kids.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].kids.append(Node(tag, attrs))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].kids.append(data)


def squash(s):
    """Undo the source's hard line wraps, including ones inside words and Japanese text."""
    s = re.sub(r"(?<=\w-)\s*\n\s*(?=\w)", "", s)
    s = re.sub(rf"(?<=[{JP}])\s*\n\s*(?=[{JP}])", "", s)
    return re.sub(r"\s+", " ", s)


def plain(node):
    return squash(node.text()).strip()


def japanese_share(s):
    letters = re.findall(r"\w", s)
    return len(re.findall(rf"[{JP}]", s)) / len(letters) if letters else 0


def render(node):
    if isinstance(node, str):
        return html.escape(squash(node), quote=False)
    inner = "".join(render(k) for k in node.kids)
    classes = node.attrs.get("class", "").split()
    if node.tag == "br":
        return "<br>"
    if node.tag == "a":
        href = node.attrs.get("href", "")
        if "dojg/" in href:  # links into a separate, copyrighted dictionary
            return ""
        if re.match(r"https?://", href):
            return f'<a href="{html.escape(href)}" target="_blank" rel="noopener noreferrer">{inner}</a>'
        return inner
    if node.tag == "span":
        if "strike" in classes:
            return f"<s>{inner}</s>"
        if "colour" in classes or "colour2" in classes:
            return f"<mark>{inner}</mark>"
        return inner
    if node.tag == "b":
        return f"<strong>{inner}</strong>"
    if node.tag in KEEP:
        if not inner.strip() and node.tag not in {"td", "th"}:
            return ""
        attrs = "".join(
            f' {k}="{int(node.attrs[k])}"' for k in ("colspan", "rowspan") if node.attrs.get(k, "").isdigit()
        )
        out = f"<{node.tag}{attrs}>{inner.strip()}</{node.tag}>"
        return f'<div class="scroll">{out}</div>' if node.tag == "table" else out
    return inner


VOCAB = re.compile(r"^(?:\d+\.\s*)?(?P<word>[^【(–]+?)\s*(?:【(?P<read>[^】]+)】)?\s*(?P<kind>\([^)]*\))?\s*[–-]\s*(?P<mean>.+)$")


taught = {}  # word → [reading, meaning], in the order the guide teaches them


def first_reading(s):
    return re.sub(r"^\d\)\s*", "", re.split(r"[;；／/]", s)[0]).strip()


def vocab_list(ul):
    rows = []
    for li in ul.find("li"):
        m = VOCAB.match(plain(li))
        if not m:
            rows.append(f"<li><span>{html.escape(plain(li), quote=False)}</span></li>")
            continue
        reading = (m["read"] or "").replace("・", "")
        for word in re.split(r"[／/]", m["word"]):
            if "～" not in word and "~" not in word:
                taught.setdefault(word.strip(), [first_reading(reading), m["mean"].strip()])
        kind = f" <small>{html.escape(m['kind'].strip('()'))}</small>" if m["kind"] else ""
        rows.append(
            f"<li><b>{html.escape(m['word'])}</b><i>{html.escape(reading)}</i>"
            f"<span>{html.escape(m['mean'], quote=False)}{kind}</span></li>"
        )
    return f'<ul class="vocab">{"".join(rows)}</ul>'


def example_list(ul):
    """Lists in the guide alternate a Japanese line with its translation."""
    rows = []
    for li in ul.kids:
        if isinstance(li, Node) and li.tag == "ul":  # a list directly inside a list
            rows.append(f"<li>{example_list(li)}</li>")
            continue
        if not isinstance(li, Node) or li.tag != "li":
            continue
        body = render(li)
        if not body or li.find("ul"):
            rows.append(body)
            continue
        kind = "ja" if japanese_share(plain(li)) > 0.5 else "en"
        rows.append(body.replace("<li>", f'<li class="{kind}">', 1))
    return f"<ul>{''.join(rows)}</ul>"


def blocks(nodes):
    """The vocabulary lists and the rest, apart, so the page can put the words beside the text."""
    nodes = [n for n in nodes if isinstance(n, Node) or n.strip()]
    words, out = [], []
    i = 0
    while i < len(nodes):
        n = nodes[i]
        nxt = nodes[i + 1] if i + 1 < len(nodes) else None
        follows_list = isinstance(nxt, Node) and nxt.tag == "ul"
        if isinstance(n, Node) and n.tag == "p" and follows_list and plain(n).startswith("Vocabulary"):
            words.append(vocab_list(nxt))
            i += 2
            continue
        if isinstance(n, Node) and n.tag == "p" and follows_list and len(plain(n)) < 90 and plain(n)[-1:] not in ".:!?":
            out.append(f'<p class="label">{"".join(render(k) for k in n.kids).strip()}</p>')
        elif isinstance(n, Node) and n.tag == "ul":
            out.append(example_list(n))
        elif isinstance(n, Node) and n.tag == "img":
            out.append("<p><em>(The original has a diagram here.)</em></p>")
        elif isinstance(n, Node) and n.tag == "hr":
            pass
        else:
            out.append(render(n) if isinstance(n, Node) else f"<p>{render(n)}</p>" if n.strip() else "")
        i += 1
    return {"words": "".join(words), "html": "".join(out)}


PAIR = re.compile(r'<li class="ja">((?:(?!</?li).)*)</li><li class="en">((?:(?!</?li).)*)</li>')
NUMBER_OR_SPEAKER = re.compile(r"^(?:\d+\.\s*)?(?:(?P<speaker>[^\s:：<]{1,11})\s*[:：]\s*)?")
SAME_LIST = re.compile(r"(?:</?ul>|<br>|\s)*")
# Replies in the guide that don't name who's speaking. Without the line before they can't be worked out.
REPLIES = {"バスできた。", "暇だから。", "ボブのシャツだ。", "ボブのだ。", "ううん、これだけ。", "あるわけないでしょう。", "分かるわけないよ！"}
LINES_BEFORE = 2


def bare_text(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


def is_retelling(line, before):
    """A and B in the guide can also be two ways to say one thing. Showing one would give the other away."""
    return bool(before) and SequenceMatcher(None, before[-1][0], line[0]).ratio() > 0.7


def with_lines_before(text):
    """Every Japanese line with its translation, and what was said before it if it belongs to a dialogue."""
    end, talk, last = None, [], None
    for m in PAIR.finditer(text):
        ja, en = m.groups()
        speaker = NUMBER_OR_SPEAKER.match(ja)["speaker"]
        ja, en = NUMBER_OR_SPEAKER.sub("", ja), NUMBER_OR_SPEAKER.sub("", en)
        line = [bare_text(ja), bare_text(en)]
        follows = end is not None and SAME_LIST.fullmatch(text, end, m.start())
        if not follows or not speaker:
            talk = []
        before = talk[-LINES_BEFORE:] if speaker else [last] if follows and line[0] in REPLIES else []
        yield ja, en, [] if is_retelling(line, before) else before
        if speaker:
            talk.append(line)
        end, last = m.end(), line


def sentences(parts):
    """Example sentences good enough to ask about: complete, correct, and not too long. [Japanese, English, lines before or None, part]"""
    out, seen = [], set()
    for part, ja, en, before in ((i, *line) for i, part in enumerate(parts) for line in with_lines_before(part["html"])):
        bare, english = bare_text(ja), bare_text(en)
        usable = (
            5 <= len(bare) <= 32
            and bare[-1] in "。？！"
            and not re.search(r"[→＋=＝]|<s>", ja)
            and len(english.split()) >= 2
            and japanese_share(english) < 0.3
            and not re.fullmatch(r"\([^)]*\)", english)  # a remark, not a translation
            and not re.search(r"incorrect|wrong|error|not correct|a bit strange", english, re.I)
        )
        if usable and bare not in seen:
            seen.add(bare)
            out.append([ja.strip(), english, before or None, part])
    return out


def flatten(nodes):
    """Lifts headings and paragraphs out of wrappers the source never closed."""
    for n in nodes:
        wraps = isinstance(n, Node) and n.tag not in {"table", "h2", "h4"} and any(
            isinstance(k, Node) and (k.tag == "h2" or holds_heading(k)) for k in n.kids
        )
        if wraps or (isinstance(n, Node) and n.tag == "div"):
            yield from flatten(n.kids)
        else:
            yield n


def holds_heading(node):
    return any(isinstance(k, Node) and (k.tag == "h2" or holds_heading(k)) for k in node.kids)


def is_contents(node):
    return isinstance(node, Node) and node.tag == "ul" and any(
        a.attrs.get("href", "").startswith("#") for li in node.find("li") for a in li.find("a")
    )


def main(source):
    raw = Path(source).read_text(encoding="utf-8")
    raw = raw[raw.rindex("<h2>Before you start</h2>"):]
    tree = Tree()
    tree.feed(raw)

    lessons, chapter, current = [], None, None
    for n in flatten(tree.root.kids):
        if isinstance(n, Node) and n.tag == "h2":
            title = plain(n)
            if title in CHAPTERS:
                chapter = CHAPTERS[title]
            if title in SKIP or (title in CHAPTERS and title != "The Writing System"):
                current = None
                continue
            current = {"chapter": chapter, "title": "The Scripts" if title == "The Writing System" else title, "raw": [[None, []]]}
            lessons.append(current)
        elif current and isinstance(n, Node) and n.tag == "h4":
            current["raw"].append([re.sub(r"^\d+\s+", "", plain(n)), []])
        elif current and not is_contents(n):
            current["raw"][-1][1].append(n)

    for old in OUT.glob("*.json"):
        old.unlink()
    made = []
    for i, lesson in enumerate(lessons):
        parts = [{"title": t or lesson["title"], **blocks(b)} for t, b in lesson["raw"]]
        intro = parts[0]
        if len(parts) > 1 and "<table" not in intro["html"] and len(intro["words"] + intro["html"]) < 900:
            parts.pop(0)
            for key in ("words", "html"):
                parts[0][key] = intro[key] + parts[0][key]
        parts = [p for p in parts if p["words"] or p["html"]]
        made.append({"chapter": lesson["chapter"], "title": lesson["title"], "parts": parts})
    write_lessons(made)
    (OUT / "vocab.json").write_text(json.dumps(taught, ensure_ascii=False), encoding="utf-8")
    print(f"{len(taught)} vocabulary words")


def write_lessons(lessons):
    index = []
    for i, lesson in enumerate(lessons):
        data = {**lesson, "examples": sentences(lesson["parts"])}
        (OUT / f"{i:02}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        index.append({**lesson, "parts": len(data["parts"]), "examples": len(data["examples"])})

    body = ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in index)
    (OUT / "index.js").write_text(
        "// Generated by tools/build_guide.py. Tae Kim's grammar guide, CC BY-NC-SA 3.0 US.\n"
        f"export const LESSONS = [\n{body},\n];\n",
        encoding="utf-8",
    )
    print(f"{len(index)} lessons, {sum(x['parts'] for x in index)} parts")


if sys.argv[1] == "--sentences":
    files = sorted(OUT.glob("[0-9][0-9].json"))
    write_lessons([json.loads(f.read_text(encoding="utf-8")) for f in files])
else:
    main(sys.argv[1])
