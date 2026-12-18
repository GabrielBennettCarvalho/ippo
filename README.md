# ippo 一歩

A small app for studying Japanese a bit every day, next to Anki.

I stopped doing Anki for a few months, and the pile of overdue cards made it hard to come back.
With ippo you choose how long you have (10, 30 or 60 minutes) and it goes through the day's steps:
some Anki reviews, a grammar lesson, making a few sentences out loud, and on long days watching or
reading something you like. After that the day gets its 済 stamp, however many cards are still due.

What else it does:

- It has all of Tae Kim's grammar guide, cut into short parts. After a lesson it shows three example
  sentences in English for you to say in Japanese. Get them right on two different days and the
  lesson counts as learned.
- Click a Japanese word to look it up, conjugated or not (right-click if it's on a button). You can
  save words to a list.
- You earn levels for time, and clear the chapters of a roadmap with words, grammar and days.

## Running it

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

Your progress is saved in the browser, so clearing the browser's data for this page deletes it.

If you're coming back to a lot of overdue cards, turn on FSRS in the deck's options in Anki. It handles
them better than the old scheduler.

## The code

It's plain JavaScript: `server.js` serves the files in `public/`, and there's nothing to build.
[CLAUDE.md](CLAUDE.md) explains how it's organized. To run the tests:

```powershell
npm test
```

The lessons and the dictionary in `public/data/` are made by the scripts in `tools/`.

## Credits

The grammar guide is by Tae Kim (CC BY-NC-SA 3.0 US) and the dictionary is JMdict, by the EDRDG
(CC BY-SA 4.0). [CREDITS.md](CREDITS.md) has the details. Because of the guide's license, ippo can't be
used commercially.
