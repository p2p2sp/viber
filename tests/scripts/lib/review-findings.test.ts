/*
 * review-findings.ts: which findings of a review are kept.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { withFindings } from "../../../viber/scripts/lib/review-findings.ts";

test("a finding is kept once a review, and again when another review reports it", () => {
  const once = withFindings([], "T1", ["- a", "- b\n  quote"]);
  const twice = withFindings(once, "T1", ["- b\n  another quote", "- c"]);
  assert.deepEqual(withFindings(twice, "final", ["- a"]).map(({ review, text }) => `${review} ${text}`), ["T1 - a", "T1 - b\n  quote", "T1 - c", "final - a"]);
});
