# ippo

A small daily Japanese coach on top of Anki. Vanilla JS modules in the browser, a tiny Node static
server, and two Python scripts that build the data files.

**Hard limits:** no framework, no build step, no npm dependencies. Ask before changing that.

```
npm start     # http://localhost:4321
npm test      # node --test, no browser needed
```

## Where things go

Everything the browser gets is in `web/`, the server is in `api/`. The browser code is four layers plus one file that wires them.
`test/architecture.test.js` fails when an import breaks the rules below.

```
api/
  server.js       serves web/. Accounts and saved progress will go in this folder.
web/
  index.html
  css/            base.css (tokens, resets) · components.css · views.css
  data/           generated, never edited by hand
    guide/        Tae Kim's lessons (CC BY-NC-SA)
    dict/         JMdict (CC BY-SA)
  js/
    main.js       creates the pieces, hands them to each other, starts the timers. No logic.
    domain/       the rules: what ippo knows, without a browser
      today.js    today's plan: what's on the list, its clock, when it earns the stamp
      session.js  recipes, steps, the step clock, what a session earns
      progress.js levels, chapters, when a lesson counts as learned
      milestones.js  the stops between chapters, your pace, when you'll get there
      reading.js  the bookmark in the guide
      check.js    the test after a lesson
      choices.js  multiple choice
      meaning.js  an English sentence in another tense or with "not", and whether two mean the same
      phrasing.js a Japanese sentence with the same words that says something else
      words.js    how a word is shown
      english.js  what an English search is really about: "went" is go
      random.js   shuffle
      markup.js   a sentence without its HTML tags
      japanese/   text.js · romaji.js · dates.js · conjugation.js · ending.js (what the end says) · predicate.js (says it another way) · dictionary.js
    app/          what the user can do: changes state, calls the outside world
      store.js    state, defaults, loading older saves, update/subscribe
      today.js · session.js · grammar.js · speaking.js · anki.js · words.js · settings.js · navigation.js
      transfer.js (copy and paste your progress)
    io/           the outside world, one file per thing
      storage.js (localStorage) · anki.js (AnkiConnect) · data.js (lesson and dictionary files) · sound.js
      clipboard.js
    ui/           HTML and browser events
      render.js · events.js · html.js · components.js · gloss.js · lookup.js · theme.js
      header.js · back.js (the arrow back, and what screens are called) · reader.js (one part of a lesson) · steps.js (the steps of a session) · quiz.js
      speaking.js (one sentence to say) · tests.js (a test in a list) · today.js (today's list) · calendar.js
      views/      one file per screen
docs/
  ROADMAP.md      ideas for later
test/             mirrors web/js/
tools/            build_guide.py, build_dict.py
.github/workflows/pages.yml   tests, then puts web/ on GitHub Pages
```

## Dependencies point inward

```
main → ui → app → domain
main → io → domain
```

| Layer | May import | Must not use |
|---|---|---|
| `domain/` | `domain/` | DOM, `fetch`, `localStorage`, `Date.now()`, `new Date()` without arguments |
| `app/` | `domain/`, `app/`, lesson list in `data/` | DOM, `fetch`, `localStorage`, `confirm`, anything in `ui/` or `io/` |
| `io/` | `domain/`, `io/` | state, anything in `app/` or `ui/` |
| `ui/` | `domain/`, `app/`, `ui/`, lesson list in `data/` | `fetch`, `localStorage`, anything in `io/` |
| `main.js` | everything | logic |

- When an inner layer needs something from outside, **pass it in**; don't import outward. `app/` gets
  its `io/` modules from `main.js`, `domain/` gets dates and lesson lists as arguments. That is
  what lets tests run without a browser.
- `web/` and `api/` don't import from each other. They only talk over HTTP.
- No import cycles. If two files need each other, the shared part belongs in a third, further in.
- If a rule can be stated without saying "screen", "click" or "Anki answered", it goes in `domain/`.

## Patterns in use

Reuse these before inventing another way.

- **Store with subscribers.** State changes only through the store. `update(fn)` changes, saves and
  notifies; `main.js` subscribes the renderer. Nothing else calls `save()` or `render()`.
  Renders are batched to one per turn, since each one restarts the animations.
- **Saving without drawing.** `record(fn)` changes and saves but doesn't notify. Only where a redraw would
  replace what someone is touching: the ticking clock, the lookup popup, the search box (it would interrupt
  typing Japanese) and the opening and closing of the lesson list.
- **A kind of thing on today's list is one entry per layer too:** how it's picked in `KINDS` in `domain/today.js`,
  its wording and buttons in `ITEMS` in `ui/today.js`. Whatever gets it done calls `today.did(id)`;
  nothing has to be started first.
- **Japanese is plain text unless clicking it does something.** The word popup works on any text by itself and leaves
  buttons alone. When a button with Japanese on it is done, draw it as text instead of disabling it;
  `test/ui/views.test.js` checks this.
- **Every screen says if it counts as studying,** with `study` in `SCREENS` in `app/navigation.js`. The clock runs and shows only there.
- **Typing Japanese.** The search box is on every screen, so drawing waits while a word is being composed.
- **Going back.** Every screen but the main page has the arrow from `ui/back.js` at the top, drawn by `ui/render.js`,
  so a view never adds its own. It leads to where you came from, which `app/navigation.js` keeps in `ui.trail`.
  A screen that can run out of things to show says so with `over` in `SCREENS`, and is skipped.
- **Scrolling.** `app/` says what's new by setting `ui.scroll`; `ui/render.js` scrolls there after drawing,
  and only ever up, except when you go back: then you land where you left that screen.
- **Tables instead of `if` chains.** Screens, actions, settings fields and step kinds are each an object
  keyed by id. Adding one means adding an entry, not another branch.
- **A step is one entry per layer:** its title and timing in `domain/session.js`, its `enter`/`leave` in
  `app/session.js`, its body in `STEP_BODIES` in `ui/steps.js`. Never test `step.id === "…"` anywhere else.
- **Adapters.** Each file in `io/` turns an outside format into ippo's own. AnkiConnect names such as
  `review_count` stay inside `io/anki.js`.
- **Views are functions that return a string.** They read state and never change it. Clicks go through
  `data-action` and the action table, and `confirm()` is asked there, before calling `app/`.

Use plain functions and objects. No classes, base types or event buses unless something here stops working.

## Repetition

- **Same rule twice → extract now.** If changing one copy would make the other wrong, they are one thing
  (a sum, a regex, a lesson-number clamp, a storage key).
- **Same look twice → wait for the third.** Markup that only resembles other markup can stay.
- Extract to the innermost layer that fits, under a name that says what it is.
  No `utils.js`, `helpers.js` or `common.js`.
- An extraction that needs flags to serve its callers is two things. Put it back.
- Look in these before writing your own: `domain/japanese/text.js` (is this Japanese?), `domain/random.js`, `domain/markup.js`,
  `ui/html.js` (`esc`, number and time formats), `ui/components.js` (progress bar, word line, outside link,
  button), `ui/gloss.js` (writes **and** reads `data-gloss`).
- CSS: colors, fonts and radii come from tokens in `base.css`. Shared looks are a class in `components.css`.

## Files

- One reason to change per file. Past about 200 lines, check whether it has two. Data tables may run longer.
- Names are lowercase nouns. Export only what another file uses.
- Comments say why, not what. Match the plain wording already in the code.

## Safety

- `esc()` everything put into HTML that came from Anki, the user, or the dictionary. Only the HTML in
  `data/guide/` goes in raw, because `tools/build_guide.py` limits its tags.
- Never break an existing save. Progress lives only in the user's browser under `ippo.v1`. New fields get a
  default in `app/store.js`; renamed or reshaped ones get a migration there and a test.
- The inline script in `index.html` repeats the storage keys and theme rule on purpose, so dark mode
  doesn't flash white. Change it together with `io/storage.js` and `ui/theme.js`.
- Don't edit `data/` by hand: change the script in `tools/` and run it. Keep each license with its files, and
  update `CREDITS.md` if a path or source changes.

## Before calling it done

1. `npm test` passes. New rules in `domain/` and `app/` come with a test.
2. Anything visible was checked in the running app, in light and dark.
3. `README.md`, `CREDITS.md` and this file still match the folders.
