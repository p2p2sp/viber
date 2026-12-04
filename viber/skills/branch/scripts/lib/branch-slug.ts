/*
 * branch-slug.ts - the slug of a branch's text and the name of a branch from a
 * type's `name` pattern. Pure: no port, no outside world.
 */

/** The letters that carry no combining mark; the same folds as `slugOf` of the e2e skill. */
const FOLD: Record<string, string> = { ł: "l", ø: "o", đ: "d", ß: "ss", æ: "ae", œ: "oe" };

/** The longest slug. */
const MAX = 40;

/**
 * The slug of a text: lowercase, diacritics folded to ASCII, every run outside
 * `a-z0-9` one hyphen, no hyphen at either edge, cut to at most 40 characters
 * at a word boundary (a first word over 40 is cut hard). Empty when the text
 * holds no letter or digit.
 */
export function slugOf(text: string): string {
  const folded = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[łøđßæœ]/g, (letter) => FOLD[letter]);
  const full = folded.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (full.length <= MAX) return full;
  const head = full.slice(0, MAX);
  // A hyphen right after the cut means the head ends on a whole word.
  const cut = full[MAX] === "-" ? MAX : head.lastIndexOf("-");
  return (cut > 0 ? head.slice(0, cut) : head).replace(/-$/g, "");
}

/**
 * The branch name: `{slug}` replaced by the slug, `{issue}` by the issue number
 * or, with no issue, removed together with one `-`, `_` or `.` directly after it.
 */
export function nameOf(pattern: string, slug: string, issue?: string): string {
  const withIssue = issue === undefined ? pattern.replaceAll(/\{issue\}[-_.]?/g, "") : pattern.replaceAll("{issue}", () => issue);
  return withIssue.replaceAll("{slug}", () => slug);
}
