/*
 * review-findings.ts - the findings of the reviews of a build that its state
 * keeps until the close.
 */

/** A finding of a review kept for the close of the build. */
export interface Finding {
  /** The review it is of, whatever its round: `T<n>` or `final`. */
  review: string;
  /** The finding as reported, the lines indented under it included. */
  text: string;
}

/** `known` with the findings of one round of `review` added; one an earlier round of it reported, its first line the same, is not added again. */
export function withFindings(known: Finding[], review: string, texts: string[]): Finding[] {
  const all = [...known];
  const first = (text: string): string => text.split("\n")[0];
  for (const text of texts) if (!all.some((each) => each.review === review && first(each.text) === first(text))) all.push({ review, text });
  return all;
}
