# Roadmap

Ideas for ippo, roughly in the order they'd be built. Nothing in the numbered parts is in the app yet.
Lines marked **?** still need a decision.

## What the plan is built on

It comes from the five levels Gabriel started with: understand first, then words, then material at your
level, then native material, and speaking last, starting with shadowing.

- Nobody has to come up with a sentence before they can. Speaking grows with the chapters: listen and
  repeat, say it from memory, change a sentence you know, make your own.
- Practice should build confidence. It uses words you already know.
- Every screen says what to do next in plain words.

## 1. Reading and listening at your level

Understanding comes first in the plan, and so far ippo only has single sentences for it.

- Short things to read and listen to, made of words you mostly know.
- **?** Where they come from. The texts need a license that lets ippo use them, or ippo links to them.
- **?** How they get onto today's plan.

## 2. Tutor

An anime character in the corner of the screen.

- Her text box opens when you click on her. It isn't always there.
- She should say something useful. Repeating the plan isn't enough.
- **?** What she says. Proposal: the one thing most worth doing next, and why ("3 lessons are ready to be
  checked").
- Later, a real chat with her in simple Japanese, based on the chat in
  [language-level-up](https://github.com/mmariammerkulova/language-level-up) by Maria Merkulova (MIT, so keep
  its notice and credit it). To take from it: only words and grammar you already know plus very little new,
  one follow-up question at a time, at most three kind corrections, and a recap of your mistakes by theme.
  Not its flashcards (Anki has those) or its look.
- She could also check the sentences you say, which ippo can't do by itself.
- **?** How she reaches Claude. Proposal: `api/server.js` asks Claude Code on the same computer, signed in with
  your own Claude plan. It's optional: without it she still gives her suggestion.
- Gabriel brings the images: neutral, happy, very excited, thinking, sleepy. Same character and style,
  facing forward or left, transparent background, at least 600 px wide. Check that the license allows
  sharing them, and credit the artist in `../CREDITS.md`.

## 3. Levels and tests

- Perhaps N5 to N1, with tests.
- **?** Start with N5 and N4. The words and grammar ippo has now don't go much further, and the JLPT doesn't
  test speaking.
- **?** A test at the end of each chapter, made from words you've studied and lessons you've read.

## Maybe

- Reviewing Anki cards inside ippo.
- More kinds of practice that change along the roadmap. Speaking already does.
