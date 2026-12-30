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
    assert.deepEqual(found, ["task-coder/build", "task-coder/pairs", "task-coder/tdd", "references/tdd", "references/testing-strategy", "task-coder/runs-task", "references/test-run"]);
  });

  it("hold the testing rules for a refactor that adapts unit tests, not those of a new test", () => {
    const found = parts("task-coder", ["task: /t.md"], task("TDD: none (refactor)\nTests: unit"));
    assert.deepEqual(found, ["task-coder/build", "references/testing-strategy", "task-coder/runs-task", "references/test-run"]);
  });

  it("hold no test rule for a task with nothing to test", () => {
    assert.deepEqual(parts("task-coder", ["task: /t.md"], task("TDD: none (no-runtime)\nTests: none")), ["task-coder/build", "task-coder/runs-task", "references/test-run"]);
  });

  it("hold the mockup, the UI rules and the integration rules only when the task has them", () => {
    const found = parts("task-coder", ["task: /t.md"], task("TDD: optional\nTests: integration\nUI: yes\n\n## Mockup\n\nx.html"));
    for (const name of ["shared/mockup", "shared/ui", "shared/ui-reference", "references/integration-tests", "task-coder/tdd"]) assert.ok(found.includes(name), name);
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

  it("tell a fix, a repair and a judgement of the final test run apart", () => {
    const has = (lines: string[]): string[] => parts("task-coder", lines).filter((name) => /fix|repair|judge/.test(name)).map((name) => name.replace("task-coder/", ""));
    assert.deepEqual(has(["task: /t.md", "fix: /f"]), ["fix", "fix-task"]);
    assert.deepEqual(has(["spec: /s", "fix: /f"]), ["fix", "fix-spec"]);
    assert.deepEqual(has(["spec: /s", "fix: /f", "base: a"]), ["fix", "fix-spec", "repair", "judgement"]);
    assert.deepEqual(has(["spec: /s", "fix: /f", "base: a", "judge: only"]), ["judge", "judgement"]);
  });

  it("hold the mockup and the UI rules on the fix of the close by its own lines, without the way to the references", () => {
    const look = (lines: string[]): string[] => parts("task-coder", ["spec: /s", "fix: /f", ...lines]).filter((name) => name.startsWith("shared/"));
    assert.deepEqual(look(["mockup: m.html", "ui: yes"]), ["shared/mockup", "shared/ui", "shared/ui-when"]);
    assert.deepEqual(look([]), []);
  });

  it("keep the testing rules beside the TDD rules, before those of the look and the checks", () => {
    const found = parts("task-coder", ["task: /t.md"], task("TDD: optional\nTests: integration\nUI: yes"), true);
    assert.deepEqual(found.slice(2, 7), ["task-coder/tdd", "references/tdd", "references/testing-strategy", "references/integration-tests", "shared/ui"]);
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

  it("send what it judged and left to the report file, or to the return without one", () => {
    const filed = parts("simple-coder", ["before: /x", "findings: /f", "report: /r"], {}, true);
    const returned = parts("simple-coder", ["before: /x", "findings: /f"], {}, true);
    for (const name of ["findings", "outdated", "judged"]) {
      assert.ok(filed.includes(`simple-coder/${name}-report`) && !filed.includes(`simple-coder/${name}-return`), name);
      assert.ok(returned.includes(`simple-coder/${name}-return`) && !returned.includes(`simple-coder/${name}-report`), name);
    }
  });
});

it("a second review of a task holds the recheck alone", () => {
  assert.deepEqual(parts("task-reviewer", ["task: /t.md", "previous: /p"], task("TDD: optional\nTests: unit")), ["task-reviewer/again", "task-reviewer/verify", "references/test-run"]);
});

it("a second review of a task with a mockup and a screen holds what binds of them", () => {
  assert.deepEqual(parts("task-reviewer", ["task: /t.md", "previous: /p"], task("TDD: optional\nTests: unit\nUI: screen\n\n## Mockup")), ["task-reviewer/again", "task-reviewer/verify", "shared/mockup-binds", "shared/ui", "references/test-run"]);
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
  assert.deepEqual(parts("plan-writer", ["intent: /i", "code-map: /m"]), ["plan-writer/tasks-first", "plan-writer/tasks"]);
  assert.deepEqual(parts("plan-writer", ["intent: /i", "code-map: /m", "fix:", "FIX: T1: x"]), ["plan-writer/tasks", "plan-writer/requirements", "plan-writer/fix"]);
  assert.deepEqual(parts("plan-writer", ["answers:", "a -> b"]), ["plan-writer/answers"]);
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
