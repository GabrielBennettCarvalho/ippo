// The word popup: click a Japanese word, or right-click it anywhere (buttons included).
import { isJapanese } from "../domain/japanese/text.js";
import { lookup } from "../domain/japanese/dictionary.js";
import { isSaved, romajiOf } from "../domain/words.js";
import { esc } from "./html.js";
import { readGloss } from "./gloss.js";

/** The text node and character under a point, or null when the point is on blank space. */
function characterAt(x, y) {
  const pos = document.caretPositionFromPoint?.(x, y);
  const range = pos ? null : document.caretRangeFromPoint?.(x, y);
  const node = pos?.offsetNode ?? range?.startContainer;
  const offset = pos?.offset ?? range?.startOffset;
  if (node?.nodeType !== Node.TEXT_NODE) return null;
  // The caret sits between two characters; find which of them is really under the point.
  for (const i of [offset, offset - 1]) {
    if (i < 0 || i >= node.length) continue;
    const r = document.createRange();
    r.setStart(node, i);
    r.setEnd(node, i + 1);
    const hit = [...r.getClientRects()].some((b) => x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 2 && y <= b.bottom + 2);
    if (hit) return { node, offset: i };
  }
  return null;
}

/** The whole line of text around a node, since 高<mark>くない</mark> is one word in three nodes. */
function lineAround(node) {
  let block = node.parentElement;
  while (block.parentElement && getComputedStyle(block).display.startsWith("inline")) block = block.parentElement;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const parts = [];
  let text = "";
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n !== node && n.parentElement.closest("s")) continue; // crossed-out letters
    if (n !== node && getComputedStyle(n.parentElement).display.startsWith("block") && n.parentElement !== block) text += "\n";
    parts.push({ node: n, start: text.length });
    text += n.data;
  }
  return { text, parts };
}

function rangeFor(parts, start, end) {
  const spot = (at, isEnd) => {
    const part = parts.findLast((p) => (isEnd ? p.start < at : p.start <= at));
    return [part.node, Math.min(at - part.start, part.node.length)];
  };
  const range = document.createRange();
  range.setStart(...spot(start, false));
  range.setEnd(...spot(end, true));
  return range;
}

let box = null;

export function hideLookup() {
  box?.remove();
  box = null;
  globalThis.CSS?.highlights?.delete("lookup");
}

function show(entry, range, { state, words }) {
  hideLookup();
  box = document.createElement("div");
  box.className = "lookup";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", `${entry.word}, dictionary`);
  const draw = () => {
    const saved = isSaved(state.saved, entry);
    const latin = romajiOf(entry, state.settings);
    box.innerHTML = `
      <p class="lookup-word"><b lang="ja">${esc(entry.word)}</b>${entry.reading ? `<span lang="ja">${esc(entry.reading)}</span>` : ""}</p>
      ${latin ? `<p class="romaji">${esc(latin)}</p>` : ""}
      ${entry.how?.length ? `<p class="lookup-how">${esc(entry.how.join(" · "))}</p>` : ""}
      <ol>${entry.meanings.map((m) => `<li>${esc(m)}</li>`).join("")}</ol>
      <div class="lookup-foot">
        <small>${esc(entry.kind || "")}</small>
        <button type="button" class="btn sm ${saved ? "ghost" : "primary"}">${saved ? "Remove" : "Save word"}</button>
      </div>`;
    box.querySelector("button").onclick = () => {
      words.toggle(entry);
      draw();
    };
  };
  draw();
  document.body.append(box);

  const at = range.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = box;
  box.style.left = `${Math.max(12, Math.min(at.left, innerWidth - w - 12))}px`;
  const below = at.bottom + 8;
  box.style.top = `${below + h < innerHeight ? below : Math.max(12, at.top - h - 8)}px`;
  if (globalThis.Highlight && CSS.highlights) CSS.highlights.set("lookup", new Highlight(range));
}

export function installLookup({ state, words }) {
  const open = async (event, spot) => {
    // Names the app gives things (chapter titles, 済) carry their own reading and meaning.
    const named = event.target.closest?.("[data-gloss]");
    if (named) {
      const range = document.createRange();
      range.selectNodeContents(named);
      return show(readGloss(named), range, { state, words });
    }
    let dictionary;
    try {
      dictionary = await words.loadDictionary();
    } catch {
      return hideLookup();
    }
    if (!spot.node.isConnected) return;
    const { text, parts } = lineAround(spot.node);
    const start = parts.find((p) => p.node === spot.node).start;
    const found = lookup(dictionary, text, start + spot.offset);
    if (!found) return hideLookup();
    show(found.entry, rangeFor(parts, found.start, found.end), { state, words });
    words.markUsed();
  };

  const japaneseUnder = (event) => {
    if (!getSelection().isCollapsed) return null;
    const spot = characterAt(event.clientX, event.clientY);
    return spot && isJapanese(spot.node.data[spot.offset]) ? spot : null;
  };

  document.addEventListener("click", (event) => {
    // Not contains(): the Save button replaces itself before the click gets here.
    if (box && event.composedPath().includes(box)) return;
    hideLookup();
    if (!event.target.isConnected || event.target.closest("button, a, input, select, label")) return;
    const spot = japaneseUnder(event);
    if (spot) open(event, spot);
  });
  document.addEventListener("contextmenu", (event) => {
    if (event.shiftKey || box?.contains(event.target) || event.target.closest("input, select")) return;
    const spot = japaneseUnder(event);
    if (!spot) return hideLookup(); // the normal menu everywhere else
    event.preventDefault();
    open(event, spot);
  });
  document.addEventListener("keydown", (event) => event.key === "Escape" && hideLookup());
  addEventListener("scroll", hideLookup, { passive: true });
  addEventListener("resize", hideLookup);
}
