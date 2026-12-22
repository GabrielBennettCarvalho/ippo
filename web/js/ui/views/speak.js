import { gloss } from "../gloss.js";
import { speakCard, speakingTitle } from "../speaking.js";

/** Speaking practice, from today's plan or whenever you like. */
export const speakView = (store) => `
  <section class="hello"><h1>Speak <span class="jp h1-jp" ${gloss("はなす", "to speak")}>話す</span></h1><p class="muted">${speakingTitle(store.state)}</p></section>
  ${speakCard(store)}`;
