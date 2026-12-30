/*
 * issue-link.ts - the link of a GitHub issue a plan or a run may name; the
 * link of a pull request is none. Each flow keeps its own rule for the bare number.
 */

export const isIssueLink = (text: string): boolean => /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+$/.test(text);
