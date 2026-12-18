// The bookmark in the grammar guide. A place is { lesson, part }, both counted from 0.
// state.grammarIndex is the number of lessons finished, so also the lesson you're on.

export const bookmark = (state, lessons) => ({
  lesson: Math.min(state.grammarIndex, lessons.length - 1),
  part: state.grammarPart,
});

/** Where a lesson opens: at the bookmark if it's in there, otherwise at the start. */
export const opening = (state, lesson) => ({ lesson, part: lesson === state.grammarIndex ? state.grammarPart : 0 });

/** Whether a place lies after the last part of its lesson. */
export const isPastEnd = ({ lesson, part }, lessons) => part >= lessons[lesson].parts;

/** Past a lesson's last part comes the next lesson. The guide's last lesson starts over. */
export const settle = (place, lessons) =>
  isPastEnd(place, lessons) ? { lesson: Math.min(place.lesson + 1, lessons.length - 1), part: 0 } : place;

/** Takes the bookmark along to a place in its own lesson. Reading elsewhere leaves it alone. */
export function moveBookmark(state, place, lessons) {
  if (place.lesson !== state.grammarIndex) return;
  if (isPastEnd(place, lessons)) {
    state.grammarIndex++;
    state.grammarPart = 0;
  } else state.grammarPart = place.part;
}

/** The grammar to practice when speaking: today's lesson, else the last one finished. */
export function lessonToUse(state, lessons) {
  if (state.settings.kanaMode) return null;
  const lesson = lessons[state.current?.lesson ?? state.grammarIndex - 1];
  return lesson && lesson.chapter !== "Writing system" ? lesson : null;
}
