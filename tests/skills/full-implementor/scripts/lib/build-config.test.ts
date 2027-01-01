/*
 * Characterization of the readers of .claude/viber.yml in build-config.ts,
 * on one shared sample config text, quote handling included.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { REPO } from "../../../../temp-repo.ts";
import { checksOn, extensionMap, extensionSteps, gatesLine, gatesOf, memoryOn, parallelOf, qaOn, specificationsOf, verificationKinds, VERIFICATION_RUNNER } from "../../../../../viber/skills/full-implementor/scripts/lib/build-config.ts";

const SAMPLE = [
  "# viber config",
  "build:",
  "  checks: FALSE",
  "  qa: True  # on",
  '  specifications: "done"   # quoted',
  "  extensions:",
  "    first-agent:",
  "    second-agent!:",
  '    "my-agent":',
  "  other: x",
].join("\n");

/** The sample with the line starting with `from` replaced by `to`. */
const swap = (from: string, to: string): string => SAMPLE.split("\n").map((line) => (line.startsWith(from) ? to : line)).join("\n");

describe("buildValue through checksOn and qaOn", () => {
  it("reads the sample, the value lowercased", () => {
    assert.equal(checksOn(SAMPLE), false);
    assert.equal(qaOn(SAMPLE), true);
  });

  it("no file, no key: checks on, QA off", () => {
    assert.equal(checksOn(null), true);
    assert.equal(qaOn(null), false);
    assert.equal(checksOn("build:\n  other: x\n"), true);
    assert.equal(qaOn("build:\n  other: x\n"), false);
  });

  it("checksOn is off only on false, qaOn on only on true", () => {
    assert.equal(checksOn(swap("  checks:", "  checks: no")), true);
    assert.equal(qaOn(swap("  qa:", "  qa: yes")), false);
  });

  it("a key outside build: is not read", () => {
    assert.equal(qaOn("other:\n  qa: true\n"), false);
  });

  // Changed on purpose: the surrounding quotes are stripped, so `qa: "true"` turns QA on.
  it('qa: "true" turns QA on', () => {
    assert.equal(qaOn(swap("  qa:", '  qa: "true"')), true);
  });
});

describe("checksOn", () => {
  const cases: Array<[string, string | null, boolean]> = [
    ["false: off", "build:\n  checks: false\n", false],
    ["true: on", "build:\n  checks: true\n", true],
    ["any other value: on", "build:\n  checks: no\n", true],
    ["no key: on", "build:\n  qa: false\n", true],
    ["no group: on", "branching:\n  types:\n", true],
    ["no file: on", null, true],
  ];
  for (const [name, yaml, expected] of cases) {
    it(name, () => assert.equal(checksOn(yaml), expected));
  }
});

describe("memoryOn", () => {
  const cases: Array<[string, string | null, boolean]> = [
    ["memory false: off", "build:\n  memory: false\n", false],
    ["memory true: on", "build:\n  memory: true\n", true],
    ["memory of any other value: on", "build:\n  memory: no\n", true],
    ["memory with no value: on", "build:\n  memory:\n", true],
    ["no memory key: on", "build:\n  checks: false\n", true],
    ["memory with no build group: on", "memory: false\n", true],
    ["memory with no file: on", null, true],
  ];
  for (const [name, yaml, expected] of cases) {
    it(name, () => assert.equal(memoryOn(yaml), expected));
  }
});

describe("parallelOf", () => {
  const cases: Array<[string, string | null, number]> = [
    ["a whole number, quoted or commented", 'build:\n  parallel: "12"  # why\n', 12],
    ["1: one task at a time", "build:\n  parallel: 1\n", 1],
    ["0: the default", "build:\n  parallel: 0\n", 3],
    ["a negative number: the default", "build:\n  parallel: -1\n", 3],
    ["a fraction: the default", "build:\n  parallel: 2.5\n", 3],
    ["no number: the default", "build:\n  parallel: many\n", 3],
    ["an empty value: the default", "build:\n  parallel:\n", 3],
    ["no key: the default", "build:\n  qa: true\n", 3],
    ["a key outside build: is not read", "parallel: 2\n", 3],
    ["no file: the default", null, 3],
  ];
  for (const [name, yaml, expected] of cases) {
    it(name, () => assert.equal(parallelOf(yaml), expected));
  }

  it("the template of setup holds the default", () => {
    assert.match(fs.readFileSync(`${REPO}/viber/skills/setup/templates/viber.yml`, "utf-8"), /^ {2}parallel: 3$/m);
  });
});

describe("extensionMap", () => {
  it("reads the sample map", () => {
    assert.deepEqual(extensionMap(SAMPLE), {
      entries: [
        { name: "first-agent", alone: false },
        { name: "second-agent", alone: true },
        { name: '"my-agent"', alone: false },
      ],
      key: 5,
      last: 8,
      indent: 4,
      list: false,
    });
  });

  it("a quoted key is no agent name", () => {
    assert.deepEqual(extensionSteps(SAMPLE), { steps: [["first-agent"], ["second-agent"]], bad: ['"my-agent"'] });
  });

  it("no file: no key", () => {
    assert.deepEqual(extensionMap(null), { entries: [], key: -1, last: -1, indent: -1, list: true });
  });

  // Changed on purpose: the entries run together, `!` alone sets one apart; the former `parallel` option says nothing.
  const steps: Array<[string, string[], string[][]]> = [
    ["the entries run together", ["a:", "b:", "c:"], [["a", "b", "c"]]],
    ["one marked `!` runs after those above it and before those below", ["a:", "b:", "c!:", "d:", "e:"], [["a", "b"], ["c"], ["d", "e"]]],
    ["two marked `!` in a row run one after the other", ["a!:", "b!:"], [["a"], ["b"]]],
    ["an entry that is no agent name splits no step", ["a:", '"x":', "b:"], [["a", "b"]]],
    ["a list, quoted or commented", ["- a", "- 'b'  # why", '- "c!"', "- d"], [["a", "b"], ["c"], ["d"]]],
    ["a list and the older keys mixed", ["a:", "- b", "c!:"], [["a", "b"], ["c"]]],
    ["`parallel` under an entry is ignored", ["a:", "  parallel: false", "b:", "  parallel: true"], [["a", "b"]]],
  ];
  for (const [name, entries, expected] of steps) {
    it(name, () => assert.deepEqual(extensionSteps(["build:", "  extensions:", ...entries.map((entry) => `    ${entry}`)].join("\n")).steps, expected));
  }

  // Changed on purpose: `extensions: ""` is an empty map.
  it('extensions: "" is an empty map', () => {
    assert.deepEqual(extensionMap('build:\n  extensions: ""\n'), { entries: [], key: 1, last: 1, indent: 4, list: true });
  });
});

describe("extensionMap of a list", () => {
  it("ends at the next key, its items at the indent of `extensions:` too", () => {
    const entries = [{ name: "a", alone: false }, { name: "b", alone: true }];
    assert.deepEqual(extensionMap("build:\n  extensions:\n    - a\n    - b!\n  qa: true\n"), { entries, key: 1, last: 3, indent: 4, list: true });
    assert.deepEqual(extensionMap("build:\n  extensions:\n  - a\n  - b!\n  qa: true\n"), { entries, key: 1, last: 3, indent: 2, list: true });
  });
});

describe("verificationKinds", () => {
  const cases: Array<[string, string | null, string[]]> = [
    ["a list, in the order of the file", "build:\n  verification:\n    - fuzz\n    - 'property'  # why\n  qa: true\n", ["fuzz", "property"]],
    ["all five, items at the indent of the key", "build:\n  verification:\n  - property\n  - fuzz\n  - contract\n  - smoke\n  - e2e\n", ["property", "fuzz", "contract", "smoke", "e2e"]],
    ["an unknown name, one closed by `!` and a repeat are skipped", "build:\n  verification:\n    - load\n    - smoke!\n    - e2e\n    - e2e\n    - Fuzz\n", ["e2e"]],
    ["the list after `extensions:` and its entries", "build:\n  extensions:\n    - fuzz\n  verification:\n    - contract\n", ["contract"]],
    ["an empty list: none", "build:\n  extensions:\n    - fuzz\n  verification:\n", []],
    ["a value on the line of the key: none", "build:\n  verification: [property, fuzz]\n", []],
    ["no key: none", "build:\n  qa: true\n", []],
    ["a key outside build: is not read", "verification:\n  - fuzz\n", []],
    ["no file: none", null, []],
  ];
  for (const [name, yaml, expected] of cases) {
    it(name, () => assert.deepEqual(verificationKinds(yaml), expected));
  }

  it("the template of setup lists none, and the runner stands under .claude/verification/", () => {
    assert.deepEqual(verificationKinds(fs.readFileSync(`${REPO}/viber/skills/setup/templates/viber.yml`, "utf-8")), []);
    assert.equal(VERIFICATION_RUNNER, ".claude/verification/run.test.mts");
  });
});

describe("gatesOf", () => {
  const cases: Array<[string, string | null, string[]]> = [
    ["a list, each command whole, colons and quotes included", "build:\n  gates:\n    - pnpm run typecheck\n    - 'pnpm run check:all'  # why\n    - npx knip --reporter compact\n  qa: true\n", ["pnpm run typecheck", "pnpm run check:all", "npx knip --reporter compact"]],
    ["items at the indent of the key, a repeat once", "build:\n  gates:\n  - npx tsc\n  - npx tsc\n  - npx knip\n", ["npx tsc", "npx knip"]],
    ["the list after `extensions:` and its entries", "build:\n  extensions:\n    - help-builder\n  gates:\n    - npx knip\n  verification:\n    - fuzz\n", ["npx knip"]],
    ["an empty list: none", "build:\n  gates:\n  specifications: specs\n", []],
    ["a value on the line of the key: none", "build:\n  gates: npx knip\n", []],
    ["no key: none", "build:\n  extensions:\n    - npx knip\n", []],
    ["a key outside build: is not read", "gates:\n  - npx knip\n", []],
    ["no file: none", null, []],
  ];
  for (const [name, yaml, expected] of cases) {
    it(name, () => assert.deepEqual(gatesOf(yaml), expected));
  }

  it("the template of setup lists none", () => {
    assert.deepEqual(gatesOf(fs.readFileSync(`${REPO}/viber/skills/setup/templates/viber.yml`, "utf-8")), []);
  });

  it("the dispatch line names the config file, and only with a gate", () => {
    assert.deepEqual(gatesLine("/r", "build:\n  gates:\n    - npx knip\n"), ["gates: /r/.claude/viber.yml"]);
    assert.deepEqual(gatesLine("/r", "build:\n  gates:\n"), []);
    assert.deepEqual(gatesLine("/r", null), []);
  });
});

// Changed on purpose: `specifications` is a key of `build:`, the `directories:` group is no setting any more.
describe("specificationsOf", () => {
  const cases: Array<[string, string | null, string]> = [
    ["the sample, surrounding quotes stripped", SAMPLE, "done"],
    ["no file: the default", null, "specs"],
    ["no key: the default", "build:\n  qa: true\n", "specs"],
    ["a value with a slash: the default", "build:\n  specifications: a/b\n", "specs"],
    ["`..`: the default", "build:\n  specifications: ..\n", "specs"],
    ["the former group is not read", "directories:\n  specifications: done\n", "specs"],
    ["a deeper key under build: is not read", "build:\n  extensions:\n    specifications: done\n", "specs"],
  ];
  for (const [name, yaml, expected] of cases) {
    it(name, () => assert.equal(specificationsOf(yaml), expected));
  }
});

describe("the shared line rules", () => {
  const TEXT = ["# head", "", "build:   # c", "  qa: 'true'   # c", "  # checks: false", "  checks: 'false", "", "  specifications: \"r\" # c"].join("\n");

  it("cut the trailing comment, skip empty and comment lines, strip only matching quotes", () => {
    assert.equal(qaOn(TEXT), true);
    assert.equal(checksOn(TEXT), true);
    assert.equal(specificationsOf(TEXT), "r");
  });

  it("read a key by its indent: a deeper key under build: is no child", () => {
    assert.equal(qaOn("build:\n  extensions:\n    qa: true\n"), false);
  });
});
