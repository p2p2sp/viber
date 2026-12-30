import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePlan } from "../../../../../viber/skills/full-planner/scripts/lib/plan-parse.ts";
import { cutTask, readSpec } from "../../../../../viber/skills/full-implementor/scripts/lib/build-cut.ts";

const SPEC = "# S\n\n## Requirements\n\n- R1: The screen follows prototype.html.\n- R2: The API answers.\n";
const PLAN = "# P\n\n## Tasks\n\n### T1 - Screen\nCovers: R2\nUI: forms\n\n### T2 - Api\nCovers: R2\n\n### T3 - Look\nCovers: R1\n";

const mockupIn = (spec: string, num: number): boolean => {
  const tasks = parsePlan(PLAN).tasks;
  const task = tasks.find((each) => each.num === num)!;
  return cutTask(task, tasks, readSpec(spec), "docs/x/prototype.html").includes("## Mockup\n\ndocs/x/prototype.html");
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

/** The body of `## <name>` in the file of a task covering `covers`, null with no such section. */
function sectionIn(source: string, covers: string, name: string, old = false): string | null {
  const tasks = parsePlan(`# P\n\n## Tasks\n\n### T1 - One\nCovers: ${covers}\n`).tasks;
  return cutTask(tasks[0], tasks, readSpec(source, old), null).split(`\n## ${name}\n\n`)[1]?.split("\n\n## ")[0].trimEnd() ?? null;
}

describe("cutTask sections", () => {
  const REQUIREMENTS = "# P\n\n## Requirements\n\n- R1: One:\n  - R1.1: here\n  - R1.2: there\n- R2: Two.\n- R3: Three.\n\n";

  it("hands a task the whole text of the requirements it covers and no other", () => {
    assert.equal(sectionIn(REQUIREMENTS, "R1, D1", "Spec"), "- R1: One:\n  - R1.1: here\n  - R1.2: there");
  });

  for (const name of ["Out of scope", "Must not change", "Decisions", "Constraints", "Root cause", "Assumed"]) {
    it(`hands ${name} whole to every task, whatever R it names`, () => {
      assert.equal(sectionIn(`${REQUIREMENTS}## ${name}\n\n- D1: a (R2)\n- D2: b\n`, "R1", name), "- D1: a (R2)\n- D2: b");
    });
  }

  const contracts = (body: string, covers: string, old = false) => sectionIn(`${REQUIREMENTS}## Contracts\n\n${body}\n`, covers, "Contracts", old);

  it("hands a contract to the tasks covering an R it names, by a sub-item or a range too, one naming none to every task", () => {
    const body = "- `GET /a` (R1.2)\n- `GET /b` (R2-R3)\n- `GET /c`";
    assert.equal(contracts(body, "R1"), "- `GET /a` (R1.2)\n- `GET /c`");
    assert.equal(contracts(body, "R3"), "- `GET /b` (R2-R3)\n- `GET /c`");
  });

  for (const range of ["R1-3", "R1\u2013R3", "R1 to R3", "R1 through 3", "`R1`-`R3`"]) {
    it(`reads ${range} as every R from the first to the last`, () => {
      assert.equal(contracts(`For ${range}.`, "R2"), `For ${range}.`);
    });
  }

  it("a block that holds a shorter fence names no R and opens no contract", () => {
    const body = "The line (R1):\n\n````md\n```\n- of R2\n````\n\nThe key of R3.";
    assert.equal(contracts(body, "R1"), "The line (R1):\n\n````md\n```\n- of R2\n````");
    assert.equal(contracts(body, "R3"), "The key of R3.");
    assert.equal(contracts(body, "R2"), null);
  });

  it("reads a number behind a sub-item as a sub-item, not as an R", () => {
    assert.equal(contracts("- `GET /a` (R1.1-2)", "R2"), null);
  });

  it("leaves the section out of a task no contract concerns", () => {
    assert.equal(contracts("- `GET /a` (R1)", "R2"), null);
  });

  it("keeps the code blocks and lists below a paragraph, and all below a heading, with it", () => {
    const paragraph = "The answer (R1):\n\n```\na\n\nb\n```\n\n- `x`: a number";
    const heading = "### Config (R2)\n\nOne key.\n\n```\nkey: 1\n```";
    assert.equal(contracts(`${paragraph}\n\n${heading}`, "R1"), paragraph);
    assert.equal(contracts(`${paragraph}\n\n${heading}`, "R2"), heading);
  });

  it("hands a contract whose only id stands in its code block, or is no R of the plan, to every task", () => {
    const body = "The line:\n\n```\n- R2: text\n```\n\nThe key of R9.";
    assert.equal(contracts(body, "R1"), body);
  });

  it("hands the contracts of an older plan's spec whole to every task", () => {
    const body = "- `GET /a` (R1)\n- `GET /b` (R2)";
    assert.equal(contracts(body, "R3", true), body);
  });
});

it("cutTask hands a task the Produces of those it is blocked by and those it consumes, never the Consumes line", () => {
  const block = (num: number, fields: string): string => `### T${num} - t${num}\nDelivers: d${num}\nCovers: R1\nFiles: f${num}.ts\n${fields}\n`;
  const tasks = parsePlan(`# P\n\n## Tasks\n\n${block(1, "Blocked-by: none\nProduces: one()")}\n${block(2, "Blocked-by: T1\nConsumes: T3")}\n${block(3, "Blocked-by: none\nProduces: GET /a -> { id }")}`).tasks;
  const cut = cutTask(tasks[1], tasks, readSpec(SPEC), null);
  assert.ok(cut.endsWith("\n## Built before\n\n### T1 - t1\nDelivers: d1\nFiles: f1.ts\nProduces: one()\n\n## Built beside\n\n### T3 - t3\nProduces: GET /a -> { id }\n"), cut);
  assert.doesNotMatch(cut, /Consumes/);
});
