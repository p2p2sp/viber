/*
 * build-proof.test.ts - which lines of a red log prove that one test failed, and
 * which text of a test file is that test.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { failedIn, standsIn } from "../../../../../viber/skills/full-implementor/scripts/lib/build-proof.ts";

describe("failedIn", () => {
  const failing: Array<[runner: string, log: string, name: string]> = [
    ["node spec", "▶ sums\n  ✖ adds two (0.37775ms)\n", "adds two"],
    ["node tap", "    not ok 2 - adds two\n", "adds two"],
    ["vitest", " FAIL  src/a.test.ts > sums > adds two\n", "adds two"],
    ["vitest verbose, coloured", "\u001b[31m   × src/a.test.ts > sums > adds two 3ms\u001b[39m\n", "adds two"],
    ["jest", "    ✕ adds two (3 ms)\n  ● sums › adds two\n", "adds two"],
    ["bun", "(fail) sums > adds two [0.12ms]\n", "adds two"],
    ["go", "--- FAIL: TestAdds (0.00s)\n", "TestAdds"],
    ["pytest", "FAILED tests/test_a.py::test_adds[one] - assert 1 == 2\n", "test_adds"],
    ["pytest -v", "tests/test_a.py::test_adds FAILED [ 50%]\n", "test_adds"],
    ["cargo", "test sums::adds_two ... FAILED\n", "adds_two"],
    ["dotnet", "  Failed Shop.Sums.Adds(x: 1) [5 ms]\n", "Adds"],
    ["xunit under a dotnet in another language", "[xUnit.net 00:00:01.12]     Shop.SumsTests.should_add(x: 1.5, why: \"a b\") [FAIL]\n", "should_add"],
    ["gradle", "SumsTest > adds() FAILED\n", "adds"],
  ];
  for (const [runner, log, name] of failing) it(`${runner}: the failed test is read`, () => assert.ok(failedIn(log, name)));

  const unproven: Array<[why: string, log: string, name: string]> = [
    ["passed beside a failed one", "✔ keeps old (1ms)\n✖ adds two (1ms)\n", "keeps old"],
    ["only the start of a longer failed title", "✖ returns null for an empty list (1ms)\n", "returns null"],
    ["only the end of a longer failed title", "✖ never returns null (1ms)\n", "returns null"],
    ["only named in a message", "✖ adds two (1ms)\n  Error: returns null\n", "returns null"],
    ["failed in one suite and passed in another", "✖ a > adds two\n✔ b > adds two\n", "adds two"],
    ["of a runner with other lines", "1) adds two\n", "adds two"],
  ];
  for (const [why, log, name] of unproven) it(`a test ${why} is no proof`, () => assert.ok(!failedIn(log, name)));
});

describe("standsIn", () => {
  it("a whole string or a function is the test", () => {
    assert.ok(standsIn('it("returns null", () => {})', "returns null"));
    assert.ok(standsIn("it('keeps the user\\'s name')", "keeps the user's name"));
    assert.ok(standsIn("def test_adds(value):", "test_adds"));
  });

  it("a part of a longer title or name is not", () => {
    assert.ok(!standsIn('it("returns null for an empty list")', "returns null"));
    assert.ok(!standsIn("def test_adds_two():", "test_adds"));
    assert.ok(!standsIn("def my_test_adds():", "test_adds"));
  });
});
