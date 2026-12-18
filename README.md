# ippo 一歩

A small daily Japanese coach. It doesn't replace Anki or Tae Kim. It tells you
**what to do today and when you're done**, so a big Anki pile stops feeling like debt.

- Pick how much time you have: **10, 30 or 60 minutes**.
- The session walks you through Anki → grammar → speaking → Japanese time.
- Finishing any session stamps the day 済. Every day you study is an episode (第N話).

## Setup (once)

1. In Anki: **Tools → Add-ons → Get Add-ons…**, enter code `2055492159` (AnkiConnect), restart Anki.
2. Recommended: in your deck's options, turn on **FSRS** (handles overdue cards much better).
3. In this folder:

   ```powershell
   npm start
   ```

4. Open <http://localhost:4321> with Anki running. The first time, Anki asks
   whether to allow this page: say yes.

If Anki never asks and the app says "Anki not connected", add the page to
AnkiConnect's allowed list: **Tools → Add-ons → AnkiConnect → Config**, and add
`"http://localhost:4321"` to `webCorsOriginList`, then restart Anki.

## Where things live

- `public/content.js`: session recipes (steps and minutes) and the Tae Kim lesson list.
  The lesson titles were written from memory, so rename any that don't match the guide.
- `public/anki.js`: the AnkiConnect calls.
- `public/app.js`: the app. Your progress is saved in the browser (localStorage).
