# ippo 一歩

A small app for studying Japanese a bit every day, next to Anki.

I stopped doing Anki for a few months, and the pile of overdue cards made it hard to come back.
ippo gives you a short plan for the day: ten Anki cards, one part of a grammar lesson and three sentences to
listen to and repeat. "Just do" opens the next thing on it. You can also open anything else yourself, and it
counts just the same. When the plan is done the day gets its 済 stamp, however many cards are still due, and
ippo suggests one more thing if you want to go on.
There are also set sessions of 10, 30 and 60 minutes.

What else it does:

- It has all of Tae Kim's grammar guide, cut into short parts. After a lesson comes a short test:
  three to eight questions from every part of it. Until you pass it once you pick the right sentence, after that
  you say it yourself. A test you leave halfway waits for you. Pass it on two different
  days and the lesson counts as learned. What you miss comes back the next day, and a learned lesson is asked
  about again after a week and after another month. The end of a test shows which
  questions you missed, and the Tests screen keeps them until you pass. It has all the tests, to take whenever you like.
- Click a Japanese word to look it up, conjugated or not (right-click if it's on a button), or search in
  the box at the top, in Japanese, romaji or English.
- The sentences come from Anki cards you know, with their recorded voice. At first you only repeat them.
  Later chapters have you say them from memory, change them, and then make your own.
- You earn levels for time, and for Anki cards past the goal of a session. You clear the chapters of a roadmap with words, grammar and days. There are
  milestones on the way, and after a week of use ippo estimates when you'll reach them at your own pace.

## Using it online

ippo is at <https://gabrielbennettcarvalho.github.io/ippo/>. For the cards, do step 1 below and have Anki
running on the same computer. The browser may ask if the page can reach your local network, and Anki asks if
it may connect. Say yes to both. If the dot next to "Anki" stays red, see the note under the steps, with
`"https://gabrielbennettcarvalho.github.io"` as the address.

Every push to `main` that passes the tests is published by `.github/workflows/pages.yml`.

## Running it on your computer

You need [Node.js](https://nodejs.org) and Anki.

1. In Anki, go to Tools → Add-ons → Get Add-ons, enter `2055492159` (AnkiConnect) and restart Anki.
2. In this folder, run:

   ```powershell
   npm start
   ```

3. Open <http://localhost:4321> with Anki running. The first time, Anki asks if the page may connect.
   Say yes.

If Anki doesn't ask and the dot next to "Anki" stays red, open Tools → Add-ons → AnkiConnect → Config,
add `"http://localhost:4321"` to `webCorsOriginList` and restart Anki.

Your progress is saved in the browser, so clearing the browser's data for this page deletes it. The online
page and the one on your computer each keep their own. To bring it across, press Copy under Settings →
Progress on one and Paste on the other.

If you're coming back to a lot of overdue cards, turn on FSRS in the deck's options in Anki. It handles
them better than the old scheduler.

## The code

It's plain JavaScript, and there's nothing to build.

| Folder | What's in it |
|---|---|
| `web/` | The app: everything the browser gets |
| `web/js/domain/` | The rules of studying: tests, levels, today's plan |
| `web/js/app/` | What you can do in the app |
| `web/js/io/` | Saving, Anki, files and sound |
| `web/js/ui/` | The screens |
| `web/data/` | The lessons and the dictionary |
| `api/` | The server |
| `docs/` | [Ideas for later](docs/ROADMAP.md) |
| `test/` | The tests |
| `tools/` | The scripts that make `web/data/` |

[CLAUDE.md](CLAUDE.md) has the rules the code follows. To run the tests:

```powershell
npm test
```

## Credits

The grammar guide is by Tae Kim (CC BY-NC-SA 3.0 US) and the dictionary is JMdict, by the EDRDG
(CC BY-SA 4.0). [CREDITS.md](CREDITS.md) has the details. Because of the guide's license, ippo can't be
used commercially.
