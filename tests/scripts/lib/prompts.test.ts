import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { partsOf, PLUGIN, withPrompts } from "../../../viber/scripts/lib/prompts.ts";
import { fakeFs } from "../../fake-ports.ts";

const names = (parts: string[]): string[] => parts.map((part) => part.replace(/^prompts\/|\.md$/g, ""));
const parts = (agent: string, lines: string[], files: Record<string, string> = {}, checks = false): string[] => names(partsOf(`viber:${agent}`, lines, fakeFs(files), checks));
const task = (fields: string): Record<string, string> => ({ "/t.md": `# T1 - a\n${fields}\nDoD:\n- DoD.1: x\n` });

describe("the prompts of a task coder", () => {
  it("hold the build and TDD rules of its task and nothing on fixes, a mockup or checks", () => {
    const found = parts("task-coder", ["task: /t.md", "notes: /n", "blocked: /b"], task("TDD: optional\nTests: unit"));
    assert.deepEqual(found, ["task-coder/build", "task-coder/pairs", "task-coder/tdd", "references/tdd", "references/testing-strategy", "references/integration-gate", "shared/types", "shared/modules", "task-coder/runs-task", "references/test-run"]);
  });

  it("hold the testing rules for a refactor that adapts unit tests, not those of a new test", () => {
    const found = parts("task-coder", ["task: /t.md"], task("TDD: none (refactor)\nTests: unit"));
    assert.deepEqual(found, ["task-coder/build", "references/testing-strategy", "references/integration-gate", "shared/types", "shared/modules", "task-coder/runs-task", "references/test-run"]);
  });

  it("hold no test rule for a task with nothing to test", () => {
    assert.deepEqual(parts("task-coder", ["task: /t.md"], task("TDD: none (no-runtime)\nTests: none")), ["task-coder/build", "shared/types", "shared/modules", "task-coder/runs-task", "references/test-run"]);
  });

  it("hold the mockup, the UI rules and the integration rules only when the task has them", () => {
    const found = parts("task-coder", ["task: /t.md"], task("TDD: optional\nTests: integration\nUI: yes\n\n## Mockup\n\nx.html"));
    for (const name of ["shared/mockup", "shared/ui", "shared/ui-reference", "task-coder/integration", "references/integration-tests", "task-coder/tdd"]) assert.ok(found.includes(name), name);
  });

  it("hold the interface rules by its own Produces or a task built beside it, the rules on shared files by their label", () => {
    for (const agent of ["task-coder", "task-reviewer"]) {
      const has = (name: string, text: string, ...more: string[]): boolean => parts(agent, ["task: /t.md", ...more], task(text)).includes(`${agent}/${name}`);
      assert.ok(has("interfaces", "TDD: optional\nTests: unit\nProduces: GET /a"));
      assert.ok(has("interfaces", "TDD: optional\nTests: unit\n\n## Built beside\n"));
      assert.ok(!has("interfaces", "TDD: optional\nTests: unit"));
      assert.ok(!has("interfaces", "TDD: optional\nTests: unit\n\n## Built before\n\n### T1 - a\nProduces: GET /a"));
      assert.ok(has("shared-files", "TDD: optional", "shared: pl.ts") && !has("shared-files", "TDD: optional"));
    }
  });

  it("hold the order to continue from half-done files only on a dispatch that names some", () => {
    const has = (...more: string[]): boolean => parts("task-coder", ["task: /t.md", ...more], task("TDD: optional\nTests: unit")).includes("task-coder/half-done");
    assert.ok(has("half-done: src/a.ts, src/b.ts"));
    assert.ok(!has());
  });

  it("tell a fix, a repair and a judgement of the final test run apart", () => {
    const has = (lines: string[]): string[] => parts("task-coder", lines).filter((name) => /fix|repair|judge/.test(name)).map((name) => name.replace("task-coder/", ""));
    assert.deepEqual(has(["task: /t.md", "fix: /f"]), ["fix", "fix-task"]);
    assert.deepEqual(has(["spec: /s", "fix: /f"]), ["fix", "fix-spec", "fix-test"]);
    assert.deepEqual(has(["spec: /s", "fix: /f", "base: a"]), ["fix", "fix-spec", "repair", "judgement"]);
    assert.deepEqual(has(["spec: /s", "fix: /f", "base: a", "judge: only"]), ["judge", "judgement"]);
  });

  it("order the test of a bug before its fix on a task with tests, beside the testing strategy", () => {
    const found = parts("task-coder", ["task: /t.md", "fix: /f"], task("TDD: optional\nTests: unit"));
    assert.deepEqual(found.slice(0, 6), ["task-coder/fix", "task-coder/fix-task", "task-coder/fix-test", "task-coder/pairs", "references/testing-strategy", "references/integration-gate"]);
    assert.ok(!parts("task-coder", ["task: /t.md", "fix: /f"], task("TDD: none (no-runtime)\nTests: none")).includes("task-coder/fix-test"));
  });

  it("hold the mockup and the UI rules on the fix of the close by its own lines, without the way to the references", () => {
    const look = (lines: string[]): string[] => parts("task-coder", ["spec: /s", "fix: /f", ...lines]).filter((name) => name.startsWith("shared/"));
    assert.deepEqual(look(["mockup: m.html", "ui: yes"]), ["shared/types", "shared/modules", "shared/mockup", "shared/ui", "shared/ui-when"]);
    assert.deepEqual(look([]), ["shared/types", "shared/modules"]);
  });

  it("keep the testing rules beside the TDD rules, before those of the look and the checks", () => {
    const found = parts("task-coder", ["task: /t.md"], task("TDD: optional\nTests: integration\nUI: yes"), true);
    assert.deepEqual(found.slice(2, 9), ["task-coder/integration", "task-coder/tdd", "references/tdd", "references/testing-strategy", "references/integration-gate", "references/integration-tests", "shared/types"]);
  });

  it("hold the rules on types and modules wherever production code is written: not on a judgement, a verification test or a final test run with no findings", () => {
    const has = (agent: string, lines: string[], files: Record<string, string> = {}): boolean => ["shared/types", "shared/modules"].every((name) => parts(agent, lines, files).includes(name));
    assert.ok(has("task-coder", ["spec: /s", "fix: /f", "base: a"]));
    assert.ok(!has("task-coder", ["spec: /s", "fix: /f", "base: a", "judge: only"]));
    assert.ok(!has("task-coder", ["task: /t.md"], task("Files: +.claude/verification/defs/fuzz-x.mts\nTDD: none (verify)\nTests: none")));
    assert.ok(has("simple-coder", ["goal: x"]) && has("simple-coder", ["before: /x", "findings: /f"]));
    assert.ok(!has("simple-coder", ["before: /x"]));
  });

  it("hold the rules on checks only with their runner installed", () => {
    assert.ok(!parts("task-coder", ["task: /t.md"]).includes("task-coder/checks"));
    assert.ok(parts("task-coder", ["task: /t.md"], {}, true).includes("task-coder/checks"));
  });
});

describe("the prompts of a simple coder", () => {
  const STAGE = ["stage: /s.md", "changed: /c", "blocked: /b", "report: /r"];
  it("of a stage hold no final test run, of the test run no stage", () => {
    assert.ok(parts("simple-coder", STAGE).includes("simple-coder/stage"));
    const final = parts("simple-coder", ["plan: /p", "goal: x", "before: /x", "report: /r"]);
    assert.ok(final.includes("simple-coder/final") && !final.includes("simple-coder/stage") && !final.includes("simple-coder/findings"));
  });

  it("hold the order to go on from half-done files only on a dispatch that names some", () => {
    assert.ok(parts("simple-coder", [...STAGE, "half-done: src/a.ts, src/b.ts"]).includes("simple-coder/half-done"));
    assert.ok(!parts("simple-coder", STAGE).includes("simple-coder/half-done"));
  });

  it("hold the integration rules by the title of the stage file, not by its path or its other lines", () => {
    const has = (path: string, text: string): boolean => parts("simple-coder", [`stage: ${path}`], { [path]: text }).includes("references/integration-tests");
    assert.ok(has("/s.md", "# Stage 2 - Write the integration test of the orders query\n"));
    assert.ok(!has("/integration/s.md", "# Stage 1 - Add the query\n\n## Built later, not by you\n\n- Stage 2 - Write the integration test\n"));
  });

  it("hold the UI rules on a stage and a fix, the way to the references on a stage alone, none on the final test run", () => {
    const look = (lines: string[]): string[] => parts("simple-coder", lines).filter((name) => name.startsWith("shared/ui"));
    assert.deepEqual(look(STAGE), ["shared/ui", "shared/ui-when", "shared/ui-reference"]);
    assert.deepEqual(look(["before: /x", "findings: /f", "report: /r"]), ["shared/ui", "shared/ui-when"]);
    assert.deepEqual(look(["before: /x", "report: /r"]), []);
  });

  it("hold the lines for the log of every coder with a report file, none of one without", () => {
    for (const lines of [STAGE, ["before: /x", "report: /r"], ["before: /x", "findings: /f", "report: /r"]]) assert.ok(parts("simple-coder", lines).includes("simple-coder/log-report"), lines.join(" "));
    for (const lines of [["goal: x", "logs: /l"], ["before: /x", "findings: /f"]]) assert.ok(!parts("simple-coder", lines).includes("simple-coder/log-report"), lines.join(" "));
  });

  it("send what it judged and left to the report file, or to the return without one", () => {
    const filed = parts("simple-coder", ["before: /x", "findings: /f", "report: /r"], {}, true);
    const returned = parts("simple-coder", ["before: /x", "findings: /f"], {}, true);
    for (const name of ["findings", "outdated", "judged"]) {
      assert.ok(filed.includes(`simple-coder/${name}-report`) && !filed.includes(`simple-coder/${name}-return`), name);
      assert.ok(returned.includes(`simple-coder/${name}-return`) && !returned.includes(`simple-coder/${name}-report`), name);
    }
  });
});

it("a second review of a task holds the recheck alone, with the look at the test of each fix where the task has tests", () => {
  assert.deepEqual(parts("task-reviewer", ["task: /t.md", "previous: /p"], task("TDD: optional\nTests: unit")), ["task-reviewer/again", "task-reviewer/again-tests", "references/testing-strategy", "references/integration-gate", "task-reviewer/verify", "references/test-run"]);
  assert.deepEqual(parts("task-reviewer", ["task: /t.md", "previous: /p"], task("TDD: none (no-runtime)\nTests: none")), ["task-reviewer/again", "task-reviewer/verify", "references/test-run"]);
});

it("a second review of a task with a mockup and a screen holds what binds of them", () => {
  assert.deepEqual(parts("task-reviewer", ["task: /t.md", "previous: /p"], task("TDD: optional\nTests: unit\nUI: screen\n\n## Mockup")), ["task-reviewer/again", "task-reviewer/again-tests", "references/testing-strategy", "references/integration-gate", "task-reviewer/verify", "shared/mockup-binds", "shared/ui", "references/test-run"]);
});

describe("the first review of a task", () => {
  const review = (fields: string, ...more: string[]): string[] => parts("task-reviewer", ["task: /t.md", ...more], task(fields)).filter((name) => name.startsWith("task-reviewer/")).map((name) => name.slice("task-reviewer/".length));
  it("names a test for each clause on TDD optional", () => {
    assert.deepEqual(review("TDD: optional\nTests: unit"), ["first", "verify", "tests", "test-quality"]);
  });
  it("asks a task of integration tests for those of what only the dependency shows", () => {
    for (const reason of ["integration", "shape"]) assert.deepEqual(review(`TDD: none (${reason})\nTests: integration`), ["first", "verify", "dependency-tests", "test-quality", "integration"]);
  });
  it("reads the log of the coder's run, with no rule on running tests, when it is handed one", () => {
    assert.deepEqual(review("TDD: none (integration)\nTests: integration", "ran: /l").slice(0, 2), ["first", "verify-log"]);
    for (const more of [[], ["previous: /p"]]) {
      const all = parts("task-reviewer", ["task: /t.md", "ran: /l", ...more], task("TDD: none (integration)\nTests: integration"));
      assert.ok(all.includes("task-reviewer/verify-log") && !all.includes("task-reviewer/verify") && !all.includes("references/test-run"));
    }
  });
  it("holds the UI rules, without the way to the references, only on a task with a UI line", () => {
    const ui = (fields: string): string[] => parts("task-reviewer", ["task: /t.md"], task(fields)).filter((name) => /\/ui/.test(name));
    assert.deepEqual(ui("TDD: none (no-runtime)\nTests: none\nUI: yes"), ["task-reviewer/ui", "shared/ui"]);
    assert.deepEqual(ui("TDD: none (no-runtime)\nTests: none"), []);
  });
  it("only judges the tests a refactor changed", () => {
    assert.deepEqual(review("TDD: none (refactor)\nTests: integration"), ["first", "verify", "test-quality", "integration"]);
    assert.deepEqual(review("TDD: none (refactor)\nTests: composite"), ["first", "verify", "test-quality"]);
    assert.deepEqual(review("TDD: none (no-runtime)\nTests: none"), ["first", "verify"]);
  });
});

it("the check-writer gets the parts its brief asks for", () => {
  const brief = { "/b": "root: /r\noutdated: a | x\nnote: /n\n" };
  assert.deepEqual(parts("check-writer", ["brief: /b"], brief), ["check-writer/outdated", "check-writer/files"]);
  assert.deepEqual(parts("check-writer", ["brief: /b", "red: /l"], brief), ["check-writer/outdated", "check-writer/files", "check-writer/red", "check-writer/red-outdated"]);
  assert.deepEqual(parts("check-writer", ["brief: /none", "request: -"]), ["check-writer/request", "check-writer/notes"]);
});

it("the plan writer gets its step, a message to it the added lines' rules alone", () => {
  assert.deepEqual(parts("plan-writer", ["intent: /i", "draft: /d"]), ["plan-writer/requirements-first", "plan-writer/requirements"]);
  assert.deepEqual(parts("plan-writer", ["intent: /i", "code-map: /m"]), ["plan-writer/tasks-first", "plan-writer/tasks", "references/integration-gate"]);
  assert.deepEqual(parts("plan-writer", ["intent: /i", "code-map: /m", "fix:", "FIX: T1: x"]), ["plan-writer/tasks", "plan-writer/requirements", "references/integration-gate", "plan-writer/fix"]);
  assert.deepEqual(parts("plan-writer", ["answers:", "a -> b"]), ["plan-writer/answers"]);
});

describe("the parts on verification", () => {
  const VERIFY = (kind: string): Record<string, string> => task(`Files: +tests/p.test.ts, +.claude/verification/defs/${kind}-totals.mts\nTDD: none (verify)\nTests: none`);
  const on = (found: string[]): string[] => found.filter((name) => name.includes("verification"));

  it("reach the writer of the tasks and the plan reviewer by the kinds of their verification line, each kind its own part", () => {
    assert.deepEqual(parts("plan-writer", ["intent: /i", "code-map: /m", "verification: property, fuzz"]), ["plan-writer/tasks-first", "plan-writer/tasks", "plan-writer/verification", "shared/verification-task-property", "shared/verification-task-fuzz", "references/integration-gate"]);
    assert.deepEqual(parts("plan-writer", ["intent: /i", "code-map: /m", "verification: fuzz", "fix:", "FIX: T1: x"]), ["plan-writer/tasks", "plan-writer/requirements", "plan-writer/verification", "shared/verification-task-fuzz", "references/integration-gate", "plan-writer/fix"]);
    assert.deepEqual(parts("full-plan-reviewer", ["plan: /p", "verification: property"]), ["full-plan-reviewer/verification", "shared/verification-task-property", "references/integration-gate"]);
    assert.deepEqual(parts("full-plan-reviewer", ["plan: /p", "verification: fuzz", "changed: T1"]), ["full-plan-reviewer/changed", "full-plan-reviewer/verification", "shared/verification-task-fuzz", "references/integration-gate"]);
  });

  it("reach neither without that line, nor the writer of the sections, a message or a review of nothing changed with it", () => {
    assert.deepEqual(parts("full-plan-reviewer", ["plan: /p", "intent: /i", "code-map: /m", "report: /r"]), ["references/integration-gate"]);
    assert.deepEqual(on(parts("plan-writer", ["intent: /i", "draft: /d", "verification: property"])), []);
    assert.deepEqual(on(parts("plan-writer", ["fix:", "FIX: T1: x"])), []);
    assert.deepEqual(parts("full-plan-reviewer", ["plan: /p", "verification: property", "last: /l"]), ["full-plan-reviewer/last"]);
  });

  it("reach the coder and the reviewer of a task of TDD none (verify), with the part of the kind its definition names", () => {
    assert.deepEqual(parts("task-coder", ["task: /t.md"], VERIFY("property")), ["task-coder/build", "task-coder/verification", "shared/verification-test", "shared/verification-test-property", "task-coder/runs-task", "references/test-run"]);
    assert.deepEqual(on(parts("task-coder", ["task: /t.md", "fix: /f"], VERIFY("fuzz"))), ["task-coder/verification", "shared/verification-test", "shared/verification-test-fuzz"]);
    assert.deepEqual(parts("task-reviewer", ["task: /t.md"], VERIFY("fuzz")), ["task-reviewer/first", "task-reviewer/verify", "task-reviewer/verification", "shared/verification-test", "shared/verification-test-fuzz", "references/test-run"]);
    assert.deepEqual(parts("task-reviewer", ["task: /t.md", "previous: /p"], VERIFY("property")), ["task-reviewer/again", "task-reviewer/verify", "task-reviewer/verification", "shared/verification-test", "shared/verification-test-property", "references/test-run"]);
  });

  it("are one on the task and one on the test for each of the five kinds, in the order of the line", () => {
    assert.deepEqual(on(parts("plan-writer", ["intent: /i", "code-map: /m", "verification: e2e, contract, smoke"])), ["plan-writer/verification", "shared/verification-task-e2e", "shared/verification-task-contract", "shared/verification-task-smoke"]);
    assert.deepEqual(parts("full-plan-reviewer", ["plan: /p", "verification: smoke, e2e"]), ["full-plan-reviewer/verification", "shared/verification-task-smoke", "shared/verification-task-e2e", "references/integration-gate"]);
    for (const kind of ["property", "fuzz", "contract", "smoke", "e2e"]) {
      assert.deepEqual(on(parts("plan-writer", ["intent: /i", "code-map: /m", `verification: ${kind}`])), ["plan-writer/verification", `shared/verification-task-${kind}`]);
      for (const agent of ["task-coder", "task-reviewer"]) assert.deepEqual(on(parts(agent, ["task: /t.md"], VERIFY(kind))), [`${agent}/verification`, "shared/verification-test", `shared/verification-test-${kind}`]);
    }
  });

  it("reach those of no other task, a definition in its Files or in those of a task built before it or not", () => {
    const other = task("Files: src/a.ts, .claude/verification/defs/property-totals.mts\nTDD: none (refactor)\nTests: none\n\n## Built before\n\n### T1 - a\nFiles: +.claude/verification/defs/fuzz-x.mts");
    for (const agent of ["task-coder", "task-reviewer"]) assert.deepEqual(on(parts(agent, ["task: /t.md"], other)), []);
    const before = task("Files: +tests/p.test.ts\nTDD: none (verify)\nTests: none\n\n## Built before\n\n### T1 - a\nFiles: +.claude/verification/defs/fuzz-x.mts");
    assert.deepEqual(on(parts("task-coder", ["task: /t.md"], before)), ["task-coder/verification", "shared/verification-test"]);
  });
});

it("an agent with no prompts keeps its lines, any other names the file first", () => {
  const fs = fakeFs({ "/t.md": "TDD: none (no-runtime)\n" });
  assert.deepEqual(withPrompts("viber:finalizer", ["plan: /p"], "/o.md", "/r", fs), ["plan: /p"]);
  assert.deepEqual(withPrompts("viber:task-coder", ["task: /t.md"], "/o.md", "/r", fs), ["prompts: /o.md", "task: /t.md"]);
  assert.match(fs.files.get("/o.md") ?? "", /^## Build\n/);
});

it("a reference among the parts has its headings one level down, the lines of a code block left", () => {
  const fs = fakeFs({ "/t.md": "TDD: none (no-runtime)\n" });
  withPrompts("viber:task-coder", ["task: /t.md"], "/o.md", "/r", fs);
  const text = fs.files.get("/o.md") ?? "";
  assert.doesNotMatch(text, /^# /m);
  assert.match(text, /^## Running a test or build command\n/m);
  assert.match(text, /^### Unread run\n/m);
  assert.match(text, /^mkdir -p /m);
});

it("every part is there, is reached by the module and leaves no placeholder", () => {
  const source = readFileSync(`${PLUGIN}/scripts/lib/prompts.ts`, "utf8");
  for (const agent of readdirSync(`${PLUGIN}/prompts`)) {
    for (const file of readdirSync(`${PLUGIN}/prompts/${agent}`)) {
      const name = file.replace(/\.md$/, "");
      assert.ok(source.includes(`"${name}"`), `${agent}/${name} is used nowhere`);
      assert.doesNotMatch(readFileSync(`${PLUGIN}/prompts/${agent}/${file}`, "utf8").replaceAll("{{plugin}}", ""), /\{\{|CLAUDE_PLUGIN_ROOT/);
    }
  }
  for (const match of source.matchAll(/"((?:references|skills)\/[\w/-]+\.md)"/g)) assert.ok(existsSync(`${PLUGIN}/${match[1]}`), match[1]);
});

it("the gates of the project reach the final test run of each flow and the writer of the tasks, only on a `gates:` line", () => {
  const gates = "gates: /r/.claude/viber.yml";
  assert.deepEqual(parts("final-tester", ["report: /r", gates]), ["shared/gates", "references/test-run"]);
  assert.deepEqual(parts("final-tester", ["report: /r"]), ["references/test-run"]);
  assert.ok(parts("simple-coder", ["goal: x", "before: /x", gates]).includes("shared/gates"));
  assert.ok(!parts("simple-coder", ["goal: x", "before: /x"]).includes("shared/gates"));
  assert.ok(!parts("simple-coder", ["stage: /s", gates]).includes("shared/gates"));
  assert.deepEqual(parts("plan-writer", ["intent: /i", "code-map: /m", gates]), ["plan-writer/tasks-first", "plan-writer/tasks", "plan-writer/gates", "references/integration-gate"]);
  assert.deepEqual(parts("plan-writer", ["intent: /i", "draft: /d", gates]), ["plan-writer/requirements-first", "plan-writer/requirements"]);
});

describe("the gate of integration tests", () => {
  const GATE = "references/integration-gate";

  it("reaches every agent that plans, writes or judges tests, and no dispatch with none", () => {
    const dispatches: Array<[string, string[], Record<string, string>]> = [
      ["plan-writer", ["intent: /i", "code-map: /m"], {}],
      ["plan-writer", ["intent: /i", "code-map: /m", "review: /r"], {}],
      ["full-plan-reviewer", ["plan: /p"], {}],
      ["full-plan-reviewer", ["plan: /p", "changed: T1"], {}],
      ["task-coder", ["task: /t.md"], task("TDD: optional\nTests: unit")],
      ["task-coder", ["task: /t.md"], task("TDD: none (integration)\nTests: integration")],
      ["task-coder", ["spec: /s", "fix: /f"], {}],
      ["simple-coder", ["stage: /s.md"], {}],
      ["simple-coder", ["goal: x", "before: /x"], {}],
      ["task-reviewer", ["task: /t.md"], task("TDD: none (integration)\nTests: integration")],
      ["task-reviewer", ["task: /t.md", "previous: /p"], task("TDD: optional\nTests: unit")],
      ["final-reviewer", ["proven: T1"], {}],
    ];
    for (const [agent, lines, files] of dispatches) assert.ok(parts(agent, lines, files).includes(GATE), `${agent} ${lines.join(" ")}`);
    assert.ok(!parts("plan-writer", ["intent: /i", "draft: /d"]).includes(GATE));
    assert.ok(!parts("full-plan-reviewer", ["plan: /p", "last: /l"]).includes(GATE));
    assert.ok(!parts("task-coder", ["task: /t.md"], task("TDD: none (no-runtime)\nTests: none")).includes(GATE));
  });

  it("stands before the rules on writing an integration test, wherever both are handed", () => {
    for (const agent of ["task-coder", "task-reviewer"]) {
      const found = parts(agent, ["task: /t.md"], task("TDD: none (integration)\nTests: integration"));
      assert.ok(found.indexOf(GATE) >= 0 && found.indexOf(GATE) < found.indexOf("references/integration-tests"), agent);
      assert.ok(found.includes(`${agent}/integration`), agent);
    }
  });

  // What a declaration is and which answers pass are written once: a copy drifts from the gate with the next edit.
  it("is stated in its own file alone: no prompt, agent, reference or planner file restates its lists", () => {
    const LISTS = /delete rule|mapping of a field|column type or length|Valid answers/i;
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(`${dir}/${entry.name}`) : entry.name.endsWith(".md") ? [`${dir}/${entry.name}`] : []));
    const read = ["prompts", "agents", "references", "skills/full-planner", "skills/simple-planner", "skills/direct-implementor", "skills/fixer", "skills/code-auditor"].flatMap((dir) => files(`${PLUGIN}/${dir}`));
    assert.match(readFileSync(`${PLUGIN}/${GATE}.md`, "utf8"), LISTS);
    for (const file of read.filter((each) => each !== `${PLUGIN}/${GATE}.md`)) assert.doesNotMatch(readFileSync(file, "utf8"), LISTS, file);
  });
});

describe("the prompts of the memory analyst", () => {
  const brief = (mode: string): Record<string, string> => ({ "/b": `mode: ${mode}\nroot: /r\nnote: /n\n` });
  const of = (mode: string, ...more: string[]): string[] => parts("memory-analyst", ["brief: /b", ...more], brief(mode));

  for (const [mode, expected] of [
    ["bugs", ["memory-analyst/bugs"]],
    ["classes", ["memory-analyst/classes", "memory-analyst/entry"]],
    ["entries", ["memory-analyst/entries"]],
    ["names", ["memory-analyst/names"]],
    ["clean", ["memory-analyst/clean", "memory-analyst/entry"]],
    ["init", ["memory-analyst/init", "references/claude-md-root"]],
  ] as Array<[string, string[]]>)
    it(`of the mode ${mode} are ${expected.join(", ")}`, () => assert.deepEqual(of(mode), expected));

  it("hold the order to correct the note last, only on a dispatch with a `back:` line", () => {
    assert.deepEqual(of("classes", "back: /k"), ["memory-analyst/classes", "memory-analyst/entry", "memory-analyst/back"]);
    assert.deepEqual(of("clean", "back: /k"), ["memory-analyst/clean", "memory-analyst/entry", "memory-analyst/back"]);
    for (const mode of ["bugs", "classes", "entries", "names", "clean", "init"]) assert.ok(!of(mode).includes("memory-analyst/back"), mode);
  });

  it("go by the `mode:` line of the brief file alone, not by a line of the dispatch or a word of the brief", () => {
    assert.deepEqual(parts("memory-analyst", ["brief: /b", "mode: init"], brief("bugs")), ["memory-analyst/bugs"]);
    assert.deepEqual(parts("memory-analyst", ["brief: /b"], { "/b": "mode: names\nroot: /r\nnote: /n\nname: init-mode-clean | mode: clean\n" }), ["memory-analyst/names"]);
    assert.deepEqual(parts("memory-analyst", ["brief: /b"], { "/b": "root: /r\nmode:\tentries\r\nnote: /n\r\n" }), ["memory-analyst/entries"]);
  });

  it("are none for a mode it does not know, a brief with no mode or no brief: no part of another agent is read", () => {
    assert.deepEqual(of("review"), []);
    assert.deepEqual(of("back"), []);
    assert.deepEqual(of("entry"), []);
    assert.deepEqual(parts("memory-analyst", ["brief: /b"], { "/b": "root: /r\nnote: /n\n" }), []);
    assert.deepEqual(parts("memory-analyst", ["brief: /missing"]), []);
  });

  it("are written to the file its prompt names first, the root reference among them one level down", () => {
    const fs = fakeFs(brief("init"));
    assert.deepEqual(withPrompts("viber:memory-analyst", ["brief: /b"], "/o.md", "/r", fs), ["prompts: /o.md", "brief: /b"]);
    const text = fs.files.get("/o.md") ?? "";
    assert.match(text, /^## Root CLAUDE\.md\n/);
    assert.doesNotMatch(text, /^# /m);
    assert.match(text, /^### Contents$/m);
  });

  it("the refuter has none: its prompt is whole", () => {
    assert.deepEqual(parts("memory-refuter", ["brief: /b"], brief("classes")), []);
    assert.deepEqual(withPrompts("viber:memory-refuter", ["brief: /b"], "/o.md", "/r", fakeFs(brief("classes"))), ["brief: /b"]);
  });

  it("each part tells the lines the script reads of the note", () => {
    const part = (name: string): string => readFileSync(`${PLUGIN}/prompts/memory-analyst/${name}.md`, "utf8");
    for (const [name, labels] of [
      ["bugs", ["FIXED | <n>", "OPEN | <n>"]],
      ["classes", ["CHECK | <n>", "LINTER | <n>", "RULE | <n>", "NOTE | <n>", "REJECT | <n>", "EVIDENCE | <n>"]],
      ["entries", ["STALE | <n>", "COVERED | <n>", "HOLDS | <n>"]],
      ["names", ["SAME | "]],
      ["clean", ["DROP | <n>", "CHECK | <n>", "KEEP | <n>"]],
      ["init", ["LINE | ", "`out:`", "`existing:`"]],
    ] as Array<[string, string[]]>)
      for (const label of labels) assert.ok(part(name).includes(label), `${name}: ${label}`);
  });
});

it("the check-writer of a memory run gets the rules of its candidates, of a red run too, and of a request with none", () => {
  const brief = { "/b": "root: /r\nrunner: /r/.claude/checks/run.test.mts\ncandidate: 1 | catch it\nnote: /n\n" };
  assert.deepEqual(parts("check-writer", ["brief: /b"], brief), ["check-writer/candidates", "check-writer/notes"]);
  assert.deepEqual(parts("check-writer", ["brief: /b", "red: /l"], brief), ["check-writer/candidates", "check-writer/notes", "check-writer/red", "check-writer/red-candidates"]);
  assert.deepEqual(parts("check-writer", ["brief: /b", "request: -", "red: /l"], { "/b": "root: /r\nnote: /n\n" }), ["check-writer/request", "check-writer/notes", "check-writer/red"]);
});
