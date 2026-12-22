// Plays a sound, stopping the one before it.
let playing = null;

export function play(url) {
  playing?.pause();
  playing = new Audio(url);
  return playing.play();
}
