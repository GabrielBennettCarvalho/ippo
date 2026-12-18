# ippo 一歩

A small daily Japanese coach. It sits on top of Anki, with Tae Kim's grammar guide and a
dictionary built in, and tells you **what to do today and when you're done**, so a big
Anki pile stops feeling like debt.

- **Sessions:** pick 10, 30 or 60 minutes. ippo walks you through Anki, grammar, speaking, and (on a
  60) something Japanese you enjoy, with suggestions that fit your level.
- **Grammar:** Tae Kim's guide, split into 56 lessons and 229 short parts, with a bookmark. After a lesson,
  three of its example sentences ask whether it stuck; two good days make it **learned**.
- **Dictionary:** click any Japanese word to see its reading and meaning, conjugated or not.
  On a button, right-click it. Save words to your own list.
- **Progress:** finishing a session stamps the day 済 and earns EXP. The roadmap has five chapters,
  and each takes words, grammar and days to clear.

## Setup (once)

1. In Anki: **Tools → Add-ons → Get Add-ons…**, enter code `2055492159` (AnkiConnect), restart Anki.
2. Recommended: in your deck's options, turn on **FSRS** (handles overdue cards much better).
3. In this folder (needs [Node.js](https://nodejs.org)):

   ```powershell
   npm start
   ```

4. Open <http://localhost:4321> with Anki running. The first time, Anki asks
   whether to allow this page: say yes.

If Anki never asks and the dot beside "Anki" stays red, add the page to
AnkiConnect's allowed list: **Tools → Add-ons → AnkiConnect → Config**, and add
`"http://localhost:4321"` to `webCorsOriginList`, then restart Anki.

## How it's put together

No framework, no build step, no dependencies.

| File | What it does |
|---|---|
| `public/js/app/` | What you can do: sessions, reading, settings, and the saved state |
| `public/js/io/anki.js` | Talks to Anki through AnkiConnect |
| `public/js/core/japanese/dictionary.js` | Finds the word at a position and undoes conjugations |
| `public/js/ui/lookup.js` | The word popup |
| `public/js/core/progress.js` | Levels, EXP and roadmap chapters |
| `public/js/core/session.js` | What each session is made of |
| `tools/` | Scripts that build `public/data/guide/` and `public/data/dict/` from their sources |

```powershell
npm test
```

## Credits

The grammar guide is by Tae Kim (CC BY-NC-SA 3.0 US) and the dictionary is JMdict by the EDRDG
(CC BY-SA 4.0). Details and changes are in [CREDITS.md](CREDITS.md). Because of the guide's
license, ippo can't be used commercially while it's included.
