/** A lesson's sentence without its HTML tags. */
export const withoutTags = (html) => html.replace(/<[^>]+>/g, "");
