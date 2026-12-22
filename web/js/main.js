// Creates the pieces, hands them to each other and starts the timers.
import { createAnki } from "./app/anki.js";
import { createGrammar } from "./app/grammar.js";
import { createNavigation } from "./app/navigation.js";
import { createSession } from "./app/session.js";
import { createSpeaking } from "./app/speaking.js";
import { createSettings } from "./app/settings.js";
import { createStore } from "./app/store.js";
import { createToday } from "./app/today.js";
import { createTransfer } from "./app/transfer.js";
import { createWords } from "./app/words.js";
import * as cards from "./io/anki.js";
import * as clipboard from "./io/clipboard.js";
import * as data from "./io/data.js";
import { play } from "./io/sound.js";
import * as storage from "./io/storage.js";
import { installEvents } from "./ui/events.js";
import { installLookup } from "./ui/lookup.js";
import { createRenderer } from "./ui/render.js";
import { onSystemTheme } from "./ui/theme.js";

const store = createStore(storage, () => new Date());
const anki = createAnki(store, cards);
const words = createWords(store, data.loadDictionary);
const settings = createSettings(store);
const transfer = createTransfer(store, clipboard);
// These five need each other, so some are handed over as calls for later.
const go = (view) => navigation.go(view);
const today = createToday(store, { anki, go });
const grammar = createGrammar(store, { loadLesson: data.loadLesson, finishStep: (status) => session.finishStep(status), today, go });
const speaking = createSpeaking(store, {
  cards,
  play,
  loadLesson: data.loadLesson,
  finishStep: (status) => session.finishStep(status),
  today,
  go,
});
const session = createSession(store, { anki, grammar, speaking, today, go });
const navigation = createNavigation(store, {
  home: { enter: today.celebrate },
  session,
  guide: { enter: grammar.openGuide },
  speak: { enter: speaking.open },
  words: { enter: words.open, leave: words.clear },
}, today.notice);

const renderer = createRenderer(store, document.getElementById("app"));
installEvents({ store, session, today, grammar, speaking, anki, words, settings, transfer, navigation, renderer });
installLookup({ state: store.state, words });

store.subscribe(renderer.draw);
store.subscribe(grammar.preload);
storage.onChange(store.reload);
onSystemTheme(renderer.draw);

renderer.draw();
grammar.preload();
session.open();

setInterval(session.tick, 1000);
setInterval(today.everySecond, 1000);
setInterval(renderer.drawClock, 1000);
setInterval(today.poll, 5000);
addEventListener("focus", today.poll); // back from Anki: the timers are slow while the page is covered
