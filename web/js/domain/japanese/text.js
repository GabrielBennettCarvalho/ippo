const JAPANESE = /[\u3005\u3040-\u30ff\u3400-\u9fff]/; // 々, kana, kanji

/** Whether a character is Japanese, or a longer text has any. */
export const isJapanese = (text) => JAPANESE.test(text || "");
