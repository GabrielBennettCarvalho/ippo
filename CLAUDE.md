# ippo

A small daily Japanese coach on top of Anki. Vanilla JS modules in the browser, a tiny Node static
server, and two Python scripts that build the data files.

**Hard limits:** no framework, no build step, no npm dependencies. Ask before changing that.

```
npm start     # http://localhost:4321
npm test      # node --test, no browser needed
```

## Where things go

Everything the browser gets is in `public/`. The code is four layers plus one file that wires them.

```
public/
  index.html
  css/            base.css (tokens, resets) · components.css · views.css
  data/           generated, never edited by hand
    guide/        Tae Kim's lessons (CC BY-NC-SA)
    dict/         JMdict (CC BY-SA)
  js/
    main.js       creates the pieces, hands them to each other, starts the timers. No logic.
    core/         the rules: what ippo knows, without a browser
      session.js  recipes, steps, the step clock, what a session earns
      progress.js levels, chapters, when a lesson counts as learned
      reading.js  the bookmark in the guide
      check.js    the questions after a lesson
      words.js    the saved-word list
      random.js   shuffle
      japanese/   text.js · romaji.js · dates.js · conjugation.js · dictionary.js
    app/          what the user can do: changes state, calls the outside world
      store.js    state, defaults, loading older saves, update/subscribe
      session.js · grammar.js · anki.js · navigation.js
    io/           the outside world, one file per thing
      storage.js (localStorage) · anki.js (AnkiConnect) · data.js (lesson and dictionary files)
    ui/           HTML and browser events
      render.js · events.js · html.js · components.js · gloss.js · lookup.js · theme.js · steps.js
      views/      one file per screen
test/             mirrors public/js/
tools/            build_guide.py, build_dict.py
```

## Dependencies point inward

```
main → ui → app → core
main → io → core
```

| Layer | May import | Must not use |
|---|---|---|
| `core/` | `core/` | DOM, `fetch`, `localStorage`, `Date.now()`, `new Date()` without arguments |
| `app/` | `core/`, `app/`, lesson list in `data/` | DOM, `fetch`, `localStorage`, `confirm`, anything in `ui/` or `io/` |
| `io/` | `core/`, `io/` | state, anything in `app/` or `ui/` |
| `ui/` | `core/`, `app/`, `ui/`, lesson list in `data/` | `fetch`, `localStorage`, anything in `io/` |
| `main.js` | everything | logic |

- When an inner layer needs something from outside, **pass it in**; don't import outward. `app/` gets
  its `io/` modules from `main.js`, `core/` gets dates and lesson lists as arguments. That is
  what lets tests run without a browser.
- No import cycles. If two files need each other, the shared part belongs in a third, further in.
- If a rule can be stated without saying "screen", "click" or "Anki answered", it goes in `core/`.

## Patterns in use

Reuse these before inventing another way.

- **Store with subscribers.** State changes only through the store. `update(fn)` changes, saves and
  notifies; `main.js` subscribes the renderer. Nothing else calls `save()` or `render()`.
  Renders are batched to one per turn, since each one restarts the animations.
- **Saving without drawing.** `record(fn)` changes and saves but doesn't notify. Only for the ticking
  clock and the lookup popup, where a redraw would replace the text the popup is attached to.
- **Tables instead of `if` chains.** Screens, actions, settings fields and step kinds are each an object
  keyed by id. Adding one means adding an entry, not another branch.
- **A step is one entry per layer:** its title and timing in `core/session.js`, its `enter`/`leave`/`tick` in
  `app/session.js`, its body in `ui/steps.js`. Never test `step.id === "…"` anywhere else.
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
- Look in these before writing your own: `core/japanese/text.js` (is this Japanese?), `core/random.js`,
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

1. `npm test` passes. New rules in `core/` and `app/` come with a test.
2. Anything visible was checked in the running app, in light and dark.
3. `README.md`, `CREDITS.md` and this file still match the folders.

---

## Moving to this layout (delete this section when finished)

The layout above is the target. **Today the code is still flat in `public/`**, with most of it in `app.js`.
Until a file has moved: edit it where it is, put new code in its target folder, and don't
mix a move with a change in behavior.

One commit per step, with the tests passing and the app opened after each:

1. [x] Folders only: `data/`, `css/`, `js/`. Fix paths in `index.html`, `tools/`, `test/`, `README.md`, `CREDITS.md`.
2. [x] `test/architecture.test.js`: reads the imports and fails when one breaks the table above.
3. [x] Extract what is repeated: `ui/html.js`, `ui/components.js`, `ui/gloss.js`, `core/random.js`, `core/japanese/text.js`.
4. [x] Split `dict.js` into `conjugation.js` and `dictionary.js`; its loading goes to `io/data.js`.
5. [x] Take the session, bookmark and saved-word rules out of `app.js` into `core/`, with tests.
6. [ ] Add `app/store.js` and `io/storage.js`; replace the `save()` and `render()` calls.
7. [ ] Move the actions to `app/` and turn the step checks into the step tables.
8. [ ] One file per view, then split `styles.css`. `app.js` is gone and `main.js` is left.
