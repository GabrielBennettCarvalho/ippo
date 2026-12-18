// Creates the pieces, hands them to each other and starts the timers.
import { createAnki } from "./app/anki.js";
import { createGrammar } from "./app/grammar.js";
import { createNavigation } from "./app/navigation.js";
import { createSession } from "./app/session.js";
import { createSettings } from "./app/settings.js";
import { createStore } from "./app/store.js";
import { createWords } from "./app/words.js";
import * as cards from "./io/anki.js";
import * as data from "./io/data.js";
import * as storage from "./io/storage.js";
import { installEvents } from "./ui/events.js";
import { installLookup } from "./ui/lookup.js";
import { createRenderer } from "./ui/render.js";
import { onSystemTheme } from "./ui/theme.js";

const store = createStore(storage, () => new Date());
const anki = createAnki(store, cards);
const words = createWords(store, data.loadDictionary);
const settings = createSettings(store);
// These three need each other, so some are handed over as calls for later.
const grammar = createGrammar(store, { loadLesson: data.loadLesson, finishStep: (status) => session.finishStep(status) });
const session = createSession(store, { anki, grammar, go: (view) => navigation.go(view) });
const navigation = createNavigation(store, { session, guide: { enter: grammar.openGuide }, words: { enter: words.open } });

const renderer = createRenderer(store, document.getElementById("app"));
installEvents({ store, session, grammar, anki, words, settings, navigation, renderer });
installLookup({ state: store.state, words });

store.subscribe(renderer.draw);
store.subscribe(grammar.preload);
storage.onChange(store.reload);
onSystemTheme(renderer.draw);

renderer.draw();
grammar.preload();
session.open();

setInterval(session.tick, 1000);
setInterval(renderer.drawClock, 1000);
setInterval(session.poll, 5000);
