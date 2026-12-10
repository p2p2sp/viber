import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { parsePlan } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";
import { cutTask, INTEGRATION_TESTS, readSpec, type Rules, TESTING_STRATEGY, UI_REFERENCES } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-cut.ts";

const SPEC = "# S\n\n## Requirements\n\n- R1: The screen follows prototype.html.\n- R2: The API answers.\n";
const PLAN = "# P\n\n## Tasks\n\n### T1 - Screen\nCovers: R2\nUI: forms\n\n### T2 - Api\nCovers: R2\n\n### T3 - Look\nCovers: R1\n";
const RULES: Rules = { testing: "testing text\n", integration: "integration text\n", uiDir: UI_REFERENCES, uiIndex: "- `forms` - a line\n" };

const mockupIn = (spec: string, num: number): boolean => {
  const tasks = parsePlan(PLAN).tasks;
  const task = tasks.find((each) => each.num === num)!;
  return cutTask(task, tasks, readSpec(spec), "docs/x/prototype.html", RULES).includes("## Mockup\n\ndocs/x/prototype.html");
};

describe("cutTask mockup", () => {
  it("hands the mockup to a task carrying UI, to one covering the R naming it, to no other", () => {
    assert.equal(mockupIn(SPEC, 1), true);
    assert.equal(mockupIn(SPEC, 3), true);
    assert.equal(mockupIn(SPEC, 2), false);
  });

  it("hands no mockup to a UI task when no R names it", () => {
    assert.equal(mockupIn(SPEC.replace("prototype.html", "the design"), 1), false);
  });
});

describe("cutTask rules", () => {
  it("takes the rule texts as its last argument and leaves the task file as it was", () => {
    const plan = "# P\n\n## Tasks\n\n### T1 - Api\nDelivers: the answer\nFiles: viber/api.ts\nCovers: R2\nTests: unit\nSeam: cutTask | tests/x.test.ts\nDoD:\n- it answers\n- it fails on none\nVerify: node --test tests/x.test.ts => every test passes\n";
    const spec = "# S\n\n## Requirements\n\n- R1: The screen follows prototype.html.\n- R2: The API answers.\n\n## Decisions\n\n- D1: Plain text.\n";
    const tasks = parsePlan(plan).tasks;
    assert.equal(
      cutTask(tasks[0], tasks, readSpec(spec), null, RULES),
      "# T1 - Api\nDelivers: the answer\nFiles: viber/api.ts\nCovers: R2\nTests: unit\nSeam: cutTask | tests/x.test.ts\nDoD:\n- DoD.1: it answers\n- DoD.2: it fails on none\nVerify: node --test tests/x.test.ts => every test passes\n\n## Spec\n\n- R2: The API answers.\n\n## Decisions\n\n- D1: Plain text.\n",
    );
  });
});

describe("cutTask testing strategy", () => {
  const SPEC_TS = "# S\n\n## Requirements\n\n- R1: The API answers.\n\n## Decisions\n\n- D1: Plain text.\n";
  const cut = (files: string, seam: string, plan = ""): string => {
    const text = `# P\n\n## Tasks\n\n### T1 - Api\nDelivers: the answer\nFiles: ${files}\nCovers: R1\nTests: unit\nSeam: ${seam}\nDoD:\n- it answers\nVerify: node --test tests/x.test.ts => every test passes\n${plan}`;
    const tasks = parsePlan(text).tasks;
    return cutTask(tasks[0], tasks, readSpec(SPEC_TS), null, RULES);
  };
  const SECTION = "\n\n## Testing strategy\n\ntesting text\n";

  it("appends the whole testing strategy below the other sections when Files names the test file of the Seam", () => {
    const file = cut("viber/api.ts, tests/x.test.ts", "cutTask | tests/x.test.ts");
    assert.ok(file.endsWith(`- D1: Plain text.${SECTION}`), file);
  });

  it("appends it below the Built before section too", () => {
    const text = "# P\n\n## Tasks\n\n### T1 - First\nDelivers: a\nFiles: viber/a.ts\nCovers: R1\n\n### T2 - Api\nDelivers: b\nFiles: tests/x.test.ts\nCovers: R1\nBlocked-by: T1\nTests: unit\nSeam: cutTask | tests/x.test.ts\nDoD:\n- it answers\nVerify: node --test tests/x.test.ts => ok\n";
    const tasks = parsePlan(text).tasks;
    const file = cutTask(tasks[1], tasks, readSpec(SPEC_TS), null, RULES);
    assert.match(file, /## Built before[\s\S]*## Testing strategy\n\ntesting text\n$/);
  });

  it("appends it when Files names one of several test files of the Seam, each with a note", () => {
    const file = cut("viber/api.ts, tests/b.test.ts", "cutTask | tests/a.test.ts (the unit), tests/b.test.ts (the composite)");
    assert.ok(file.endsWith(SECTION), file);
  });

  it("counts a test file that Files gives as +<path>", () => {
    const file = cut("viber/api.ts, +tests/x.test.ts", "cutTask | tests/x.test.ts");
    assert.ok(file.endsWith(SECTION), file);
  });

  it("writes none when the Seam is none", () => {
    assert.doesNotMatch(cut("viber/api.ts, tests/x.test.ts", "none"), /## Testing strategy/);
  });

  it("writes none when the test file of the Seam is one the task only runs", () => {
    assert.doesNotMatch(cut("viber/api.ts", "cutTask | tests/x.test.ts"), /## Testing strategy/);
  });
});

describe("cutTask integration tests", () => {
  const SPEC_IT = "# S\n\n## Requirements\n\n- R1: The API answers.\n\n## Decisions\n\n- D1: Plain text.\n";
  const cut = (tests: string, files = "viber/api.ts, tests/x.test.ts"): string => {
    const text = `# P\n\n## Tasks\n\n### T1 - Api\nDelivers: the answer\nFiles: ${files}\nCovers: R1\nTests: ${tests}\nSeam: cutTask | tests/x.test.ts\nDoD:\n- it answers\nVerify: node --test tests/x.test.ts => every test passes\n`;
    const tasks = parsePlan(text).tasks;
    return cutTask(tasks[0], tasks, readSpec(SPEC_IT), null, RULES);
  };

  it("appends the whole integration tests rules below every other section when Tests is integration", () => {
    const file = cut("integration");
    assert.ok(file.endsWith("\n\n## Testing strategy\n\ntesting text\n\n## Integration tests\n\nintegration text\n"), file);
  });

  it("appends them when no testing strategy section is written", () => {
    const file = cut("integration", "viber/api.ts");
    assert.ok(file.endsWith("- D1: Plain text.\n\n## Integration tests\n\nintegration text\n"), file);
  });

  for (const tests of ["none", "unit", "composite"]) {
    it(`writes no such section when Tests is ${tests}`, () => {
      assert.doesNotMatch(cut(tests), /## Integration tests/);
    });
  }
});

describe("cutTask UI references", () => {
  const SPEC_UI = "# S\n\n## Requirements\n\n- R1: The API answers.\n\n## Decisions\n\n- D1: Plain text.\n";
  const INDEX = "# References\n\n## Build\n\n- `forms` - validation timing\n- `states` - loading, empty\n- `motion` - easing\n";
  const cut = (ui: string, tests = "unit", files = "viber/api.ts, tests/x.test.ts"): string => {
    const text = `# P\n\n## Tasks\n\n### T1 - Api\nDelivers: the answer\nFiles: ${files}\nCovers: R1\nTests: ${tests}\nSeam: cutTask | tests/x.test.ts\n${ui}DoD:\n- it answers\nVerify: node --test tests/x.test.ts => every test passes\n`;
    const tasks = parsePlan(text).tasks;
    return cutTask(tasks[0], tasks, readSpec(SPEC_UI), null, { ...RULES, uiDir: "/refs", uiIndex: INDEX });
  };

  it("writes the path and the index line of the one name the UI line holds, below the other sections", () => {
    const file = cut("UI: forms\n");
    const section = file.slice(file.indexOf("## UI references"));
    assert.ok(file.indexOf("## Testing strategy") < file.indexOf("## UI references"), file);
    assert.ok(section.includes("/refs/forms.md"), section);
    assert.ok(section.includes("- `forms` - validation timing"), section);
  });

  it("writes the path and the index line of each of several names, and none of a name the line lacks", () => {
    const file = cut("UI: forms, states\n", "integration");
    const section = file.slice(file.indexOf("## UI references"));
    assert.ok(file.indexOf("## Integration tests") < file.indexOf("## UI references"), file);
    assert.ok(section.includes("/refs/forms.md") && section.includes("- `forms` - validation timing"), section);
    assert.ok(section.includes("/refs/states.md") && section.includes("- `states` - loading, empty"), section);
    assert.doesNotMatch(section, /motion/);
  });

  it("writes no such section for a task without a UI line", () => {
    assert.doesNotMatch(cut(""), /## UI references/);
  });
});

describe("plugin paths", () => {
  // The test file sits in tests/skills/spec-implementor/scripts/lib, five levels below the repository root that holds viber/.
  const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url)).replaceAll("\\", "/");

  it("exports the plugin's rule paths, each with / as its only separator", () => {
    assert.equal(TESTING_STRATEGY, at("../../../../../viber/references/testing-strategy.md"));
    assert.equal(INTEGRATION_TESTS, at("../../../../../viber/references/integration-tests.md"));
    assert.equal(UI_REFERENCES, at("../../../../../viber/skills/ui-designer/references"));
    for (const path of [TESTING_STRATEGY, INTEGRATION_TESTS, UI_REFERENCES]) assert.doesNotMatch(path, /\\/);
  });
});
