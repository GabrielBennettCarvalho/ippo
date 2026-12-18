// What a session is made of. Minutes are a guide, not a rule; each one finished is 1 EXP.
export const RECIPES = {
  10: { name: "Busy day", jp: "忙しい日", steps: [["anki", 10]] },
  30: { name: "Normal day", jp: "普通の日", steps: [["anki", 15], ["grammar", 10], ["speak", 5]] },
  60: { name: "Good day", jp: "いい日", steps: [["anki", 20], ["grammar", 10], ["speak", 5], ["immerse", 25]] },
};

export const STEPS = {
  anki: { title: "Anki", jp: "復習" },
  grammar: { title: "Grammar", jp: "文法" },
  kana: { title: "Kana", jp: "かな" },
  speak: { title: "Speak", jp: "話す" },
  // Time for something you like shouldn't have a clock on it.
  immerse: { title: "Enjoy something", jp: "楽しむ", untimed: true },
};
