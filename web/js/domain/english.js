// What an English search is really about: "went" is go, "the fish" is fish.

const IRREGULAR = {
  ate: "eat", eaten: "eat", went: "go", gone: "go", came: "come", did: "do", done: "do", saw: "see", seen: "see", bought: "buy",
  drank: "drink", drunk: "drink", wrote: "write", written: "write", spoke: "speak", spoken: "speak", said: "say", told: "tell",
  made: "make", took: "take", taken: "take", gave: "give", given: "give", got: "get", knew: "know", known: "know", thought: "think",
  heard: "hear", slept: "sleep", woke: "wake", ran: "run", swam: "swim", sang: "sing", met: "meet", left: "leave", lost: "lose",
  found: "find", forgot: "forget", forgotten: "forget", broke: "break", broken: "break", fell: "fall", fallen: "fall", felt: "feel",
  taught: "teach", understood: "understand", stood: "stand", sat: "sit", rode: "ride", drove: "drive", flew: "fly", began: "begin",
  won: "win", sold: "sell", sent: "send", brought: "bring", became: "become", wore: "wear", lent: "lend", died: "die", lying: "lie", dying: "die",
  like: "liking", likes: "liking", liked: "liking", // 好き is an adjective, so that's how the dictionary puts it
  men: "man", women: "woman", children: "child", people: "person", teeth: "tooth", feet: "foot",
};

/** Words this could be a form of. Some won't exist, which a search doesn't mind. */
function bases(word) {
  if (IRREGULAR[word]) return [IRREGULAR[word]];
  const [, stem, ending] = word.match(/^(.{2,}?)(ies|ied|ing|ed|es|s)$/) ?? [];
  if (!stem || word.endsWith("ss")) return [];
  if (ending === "ies" || ending === "ied") return [`${stem}y`, `${stem}ie`];
  if (ending === "s") return [stem];
  if (ending === "es") return [`${stem}e`, stem];
  const single = /([^aeiou])\1$/.test(stem) ? [stem.slice(0, -1)] : []; // running → run
  return [...single, stem, `${stem}e`];
}

/** Ways to search for the same word, the closest first: as typed, without "to" or "the", and as a dictionary has it. */
export function englishForms(query) {
  const typed = query.trim().toLowerCase();
  const bare = typed.replace(/^(to|an?|the) +/, "");
  return [...new Set([typed, bare, ...bases(bare)])];
}
