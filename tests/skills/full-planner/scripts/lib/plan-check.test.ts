/*
 * The rules a script holds the tasks of a plan draft to.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkPlaces, checkPlan } from "../../../../../viber/skills/full-planner/scripts/lib/plan-check.ts";
import { parsePlan, specPlaces } from "../../../../../viber/skills/full-planner/scripts/lib/plan-parse.ts";

const TREE = ["src/a.ts", "tests/a.test.ts", "tests/b.test.ts", "app/(shop)/cart.test.ts"];


describe("checkPlan title", () => {
  it("takes a title past 64 characters", () => {
    const title = "a".repeat(90);
    const draft = `# T\n\n## Tasks\n\n### T1 - ${title}\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: optional\nTests: unit\nDoD:\n- done\nVerify: true\n`;
    const plan = parsePlan(draft);
    assert.equal(plan.tasks[0].title, title);
    assert.deepEqual(checkPlan(plan, new Set(["R1"]), TREE), []);
  });
});

describe("checkPlan gates", () => {
  const GATES = ["pnpm run typecheck", "pnpm run knip"];
  const found = (command: string, gates = GATES): string[] =>
    checkPlan(parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: optional\nTests: unit\nDoD:\n- done\nVerify: ${command} => all tests pass\n`), new Set(["R1"]), TREE, [], [], gates);
  const fix = (gate: string): string[] => [`FIX: T1: Verify runs the gate '${gate}': the final test run runs it on the whole repository, take it out and keep the command of this task's own tests or package`];

  it("sends back a Verify that runs a gate, alone, chained or with arguments", () => {
    assert.deepEqual(found("pnpm exec vitest run tests/a.test.ts && pnpm run typecheck && pnpm run knip"), fix("pnpm run typecheck"));
    assert.deepEqual(found("pnpm run knip"), fix("pnpm run knip"));
    assert.deepEqual(found("pnpm exec vitest run tests/a.test.ts;  pnpm  run   knip --no-progress"), fix("pnpm run knip"));
  });

  it("leaves the command of one package and a longer script name alone, and every command with no gate listed", () => {
    for (const command of ["pnpm exec vitest run tests/a.test.ts", "pnpm --filter app run typecheck", "pnpm run typecheck:app", "pnpm run knipper"]) assert.deepEqual(found(command), [], command);
    assert.deepEqual(found("pnpm run typecheck && pnpm run knip", []), []);
  });
});

describe("checkPlan integration tests", () => {
  const UNIT = "Tests: unit\nDoD:\n- done\nVerify: true";
  const found = (tail: string, files = "src/a.ts, tests/a.test.ts", tdd = "optional"): string[] =>
    checkPlan(parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: ${tdd}\n${tail}\n`), new Set(["R1"]), [...TREE, "tests/integration/old.test.ts"]);

  // Changed on purpose: integration tests stand in tasks of their own, so a task creating one is sent back whatever its Tests line says.
  it("sends a new integration test, known by its path, to a task of its own", () => {
    for (const path of ["tests/integration/b.test.ts", "integration-tests/a.ts", "src/a.integration.test.ts", "backend/App.Tasks.IntegrationTests/CycleTests.cs", "backend/App.Integration.Tests/CycleTests.cs"]) {
      assert.deepEqual(found(UNIT, `src/a.ts, tests/a.test.ts, +${path}`), [`FIX: T1: Files creates the integration test '${path}': it belongs to a task of TDD none (integration)`]);
    }
  });

  it("leaves every other path, and an integration test the task only keeps compiling, alone", () => {
    for (const path of ["+backend/App.Tasks.UnitTests/CycleTests.cs", "+backend/App.Integration/Client.cs", "+src/integrations/a.ts", "+src/integration/stripe.ts", "+src/integration/stripe.test.ts", "tests/integration/old.test.ts"]) {
      assert.deepEqual(found(UNIT, `src/a.ts, tests/a.test.ts, ${path}`), [], path);
    }
  });

  it("lets no task but an integration one run them in its Verify", () => {
    const run = (command: string): string[] => found(`Tests: unit\nDoD:\n- done\nVerify: ${command} => all tests pass`);
    assert.deepEqual(run('dotnet test "backend/App.Tasks.IntegrationTests" --filter X'), ["FIX: T1: Verify runs the integration tests of 'backend/App.Tasks.IntegrationTests': only a task with Tests integration does"]);
    assert.deepEqual(run("pnpm build && npx vitest run tests/integration/a.test.ts").length, 1);
    for (const command of ["dotnet test backend/App.Tasks.UnitTests", "dotnet build tests/App.IntegrationTests/App.IntegrationTests.csproj", "npx vitest run --exclude tests/integration/a.test.ts src", "npx jest --testPathIgnorePatterns=tests/integration/ src", "node --test src/integration/stripe.test.ts"]) {
      assert.deepEqual(run(command), [], command);
    }
  });

  it("takes Tests integration only on TDD none (integration), on a refactor or beside a Hard line", () => {
    const tail = "Tests: integration\nDoD:\n- done | mistake: the tenant filter dropped | why real: the filter is SQL\nVerify: true";
    assert.deepEqual(found(tail), ["FIX: T1: Tests is integration on a task that is no refactor and has no Hard line: set the layer of its own tests, and move the integration tests to a task of TDD none (integration) at the end of the plan"]);
    assert.deepEqual(found(tail, "+tests/integration/a.test.ts", "none (integration)"), []);
    assert.deepEqual(found(`Hard: ordering\n${tail}`), []);
    assert.deepEqual(found(tail, "src/a.ts", "none (refactor)"), []);
    assert.equal(found(tail, "src/a.ts", "none (shape)").length, 1);
    assert.deepEqual(found(UNIT, "src/a.ts", "none (integration)"), ["FIX: T1: TDD none (integration) writes integration tests: set Tests to integration"]);
  });

  it("wants the two answers of the gate on every clause of an integration task, on one of a Hard task, on none of a refactor", () => {
    const ANSWERS = "' | mistake: <the wrong change of own logic that turns the test red> | why real: <why no unit or composite test shows it>'";
    const tail = (...clauses: string[]): string => `Tests: integration\nDoD:\n${clauses.map((clause) => `- ${clause}`).join("\n")}\nVerify: true`;
    const own = (...clauses: string[]): string[] => found(tail(...clauses), "+tests/integration/a.test.ts", "none (integration)");
    const answered = "the list holds the caller's rows | mistake: the tenant filter dropped | why real: the filter is SQL";
    assert.deepEqual(own(answered, "a retry follows a conflict |mistake: no retry|why real: only the database refuses"), []);
    assert.deepEqual(own(answered, "a second row is refused"), [`FIX: T1: DoD clause 2 of an integration task answers no gate: end it ${ANSWERS}, or drop the clause`]);
    for (const clause of ["x | mistake: | why real: y", "x | mistake: y", "x | why real: y | mistake: z", "x | mistake: y | why real:"]) assert.equal(own(clause).length, 1, clause);
    assert.deepEqual(found(`Hard: ordering\n${tail("done")}`), [`FIX: T1: Tests is integration and no DoD clause answers the gate: end the clause the real dependency proves ${ANSWERS}, or set Tests to the layer of the task's own tests`]);
    assert.deepEqual(found(`Hard: ordering\n${tail("done", answered)}`), []);
    assert.deepEqual(found(tail("done"), "src/a.ts", "none (refactor)"), []);
  });

  it("wants a test layer on TDD optional and knows no other value than it and the reasons", () => {
    assert.deepEqual(found("Tests: none\nDoD:\n- done\nVerify: true"), ["FIX: T1: TDD optional needs a test layer: set Tests"]);
    for (const tdd of ["required", "none (repro)", "none"]) assert.match(found(UNIT, "src/a.ts", tdd)[0], /^FIX: T1: TDD must be 'optional' or 'none \(<reason>\)' with one of: no-runtime, refactor, shape, integration$/);
  });
});

// A verification test runs in the nightly job alone, and only a plan of a project that enabled its kind may hold its task.
describe("checkPlan verification tasks", () => {
  const block = (num: number, files: string, verify = "npx tsc --noEmit => no error", tests = "none"): string =>
    `### T${num} - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: none (verify)\nTests: ${tests}\nDoD:\n- done\nVerify: ${verify}\n`;
  const DEFINED = "+tests/property/total.test.ts, +tests/property/total.broken.ts, +.claude/verification/defs/property-total.mts";
  const found = (kinds: string[], ...tasks: string[]): string[] => checkPlan(parsePlan(`# T\n\n## Tasks\n\n${tasks.join("\n")}`), new Set(["R1"]), TREE, [], kinds);

  it("knows no such task, by the words of today, while no kind is enabled", () => {
    const plain = ["FIX: T1: TDD must be 'optional' or 'none (<reason>)' with one of: no-runtime, refactor, shape, integration"];
    assert.deepEqual(found([], block(1, DEFINED)), plain);
    assert.deepEqual(checkPlan(parsePlan(`# T\n\n## Tasks\n\n${block(1, DEFINED, "npm test")}`), new Set(["R1"]), TREE), plain);
  });

  it("takes one task per enabled kind, its Verify running no test", () => {
    assert.deepEqual(found(["property", "fuzz"], block(1, DEFINED), block(2, "+tests/fuzz/parse.test.ts, +.claude/verification/defs/fuzz-parse.mts")), []);
    assert.deepEqual(found(["property"], block(1, DEFINED).replace("none (verify)", "none (repro)")), ["FIX: T1: TDD must be 'optional' or 'none (<reason>)' with one of: no-runtime, refactor, shape, integration, verify"]);
  });

  it("refuses a Verify that runs tests, and takes one that builds, type-checks or only lists them", () => {
    const runs = ["FIX: T1: Verify runs tests on TDD none (verify): write a command that only builds, type-checks or lists them"];
    for (const command of ["npm test -- tests/property", "npx vitest run tests/property/total.test.ts", "node --test tests/property/total.test.ts", "npm run build && npx jest tests/property", "VIBER_VERIFICATION=1 pytest tests/property", "npm test list", "npx jest list", "pytest tests/list"]) {
      assert.deepEqual(found(["property"], block(1, DEFINED, `${command} => all tests pass`)), runs, command);
    }
    for (const command of ["npm run build", "npx tsc --noEmit -p tests/tsconfig.json", "npx vitest list tests/property", "pytest --collect-only tests/property", "npx jest --listTests", "npx playwright test --list", "dotnet test --list-tests", "cargo test --no-run", "go test -list . ./pkg", "npm run build && npx mocha --dry-run tests/property"]) {
      assert.deepEqual(found(["property"], block(1, DEFINED, `${command} => exit 0`)), [], command);
    }
  });

  it("refuses a kind that is not enabled and a second task of one kind", () => {
    assert.deepEqual(found(["fuzz"], block(1, DEFINED)), ["FIX: T1: Files names a definition of the kind 'property', and this plan may hold a task of: fuzz: drop the task"]);
    assert.deepEqual(found(["property", "fuzz"], block(1, DEFINED), block(2, "+tests/property/b.test.ts, +.claude/verification/defs/property-b.mts")), ["FIX: T2: a second task of the kind 'property', beside T1: one task a kind, so fold it into that task"]);
  });

  it("wants one definition in Files, named by its kind, and Tests none", () => {
    const one = "FIX: T1: TDD none (verify) writes one definition: name it in Files as '+.claude/verification/defs/<kind>-<slug>.mts', the slug in lowercase letters, digits and hyphens";
    for (const files of ["+tests/property/total.test.ts", `${DEFINED}, +.claude/verification/defs/property-b.mts`, "+tests/property/total.test.ts, +.claude/verification/defs/Property_Total.mts", "+tests/property/total.test.ts, +.claude/verification/property-total.mts"]) {
      assert.deepEqual(found(["property"], block(1, files)), [one], files);
    }
    assert.deepEqual(found(["property"], block(1, DEFINED, "npm run build", "unit")), ["FIX: T1: TDD none (verify) writes a test only the nightly job runs: set Tests to none"]);
  });
});

describe("checkPlan test files", () => {
  const draft = (files: string, above = "", tdd = "optional") => parsePlan(`# T\n\n${above}## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: ${tdd}\nTests: unit\nDoD:\n- done\nVerify: true\n`);
  const found = (...args: Parameters<typeof draft>): string[] => checkPlan(draft(...args), new Set(["R1"]), ["src/a.ts", "tests/a.test.ts", "src/lib.rs"]);

  it("wants the test files a TDD optional task writes in Files, by the names of the common runners", () => {
    const missing = ["FIX: T1: TDD optional writes tests, and Files names no test file: add each one this task writes or changes"];
    assert.deepEqual(found("src/a.ts"), missing);
    assert.deepEqual(found("src/a.ts, +src/latest.ts, +src/contest/x.ts"), missing);
    for (const path of ["+src/b.test.ts", "+pkg/a_test.go", "+tests/test_a.py", "+spec/a_spec.rb", "+src/test/java/FooTest.java", "+App.UnitTests/CycleTests.cs", "src/lib.rs"]) assert.deepEqual(found(`src/a.ts, ${path}`), [], path);
    assert.deepEqual(found("src/a.ts", "", "none (refactor)"), []);
  });

  it("wants the failing test of a bug in some task's Files", () => {
    const bug = "## Root cause\n\nx\n\n## Code\n\n- src/a.ts:3 | the bug | R1\n- tests/a.test.ts:10-20 | fails | R1\n\n";
    assert.deepEqual(found("src/a.ts, +src/b.test.ts", bug), ["FIX: line 10: no task's Files names the test 'tests/a.test.ts' of the bug: add it to the task that turns it green, changed or not"]);
    assert.deepEqual(found("src/a.ts, tests/a.test.ts", bug), []);
    assert.deepEqual(found("src/a.ts, +src/b.test.ts", bug.replace("## Root cause\n\nx\n\n", "")), []);
  });
});

describe("checkPlan Consumes", () => {
  const task = (num: number, fields: string): string => `### T${num} - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts\n${fields}\nTDD: none (refactor)\nTests: none\nDoD:\n- done\nVerify: true\n`;
  const found = (...tasks: string[]): string[] => checkPlan(parsePlan(`# T\n\n## Tasks\n\n${tasks.join("\n")}`), new Set(["R1"]), TREE);

  it("takes a task of any number that has a Produces line", () => {
    assert.deepEqual(found(task(1, "Blocked-by: none\nConsumes: T2"), task(2, "Blocked-by: none\nProduces: GET /a -> { id }")), []);
  });

  it("names a task that is missing, itself, already in Blocked-by or without Produces", () => {
    assert.deepEqual(found(task(1, "Blocked-by: none"), task(2, "Blocked-by: T1\nConsumes: T1, T2, T9"), task(3, "Blocked-by: none\nConsumes: T1")), [
      "FIX: T2: Consumes names T1, which Blocked-by names too: keep it in Blocked-by alone",
      "FIX: T2: Consumes names T2, which is no other task of the plan",
      "FIX: T2: Consumes names T9, which is no other task of the plan",
      "FIX: T3: Consumes names T1, which has no Produces line: write there what this task builds against",
    ]);
    assert.deepEqual(found(task(1, "Blocked-by: none\nConsumes: none")), ["FIX: T1: Consumes must be task ids separated by commas: drop the line for none"]);
  });
});

describe("checkPlan task size", () => {
  const tree = Array.from({ length: 31 }, (_, index) => `src/m/f${index}.ts`);
  const draft = (files: string) => parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: none (refactor)\nTests: none\nDoD:\n- done\nVerify: true\n`);

  it("refuses a task whose Files hold more than 30 files, a glob counted as the files it matches", () => {
    const fix = checkPlan(draft("src/m/*.ts"), new Set(["R1"]), tree);
    assert.equal(fix.length, 1);
    assert.match(fix[0], /^FIX: T1: Files holds 31 files, a glob counted as the files it matches, and the limit is 30: split the task /);
    assert.equal(checkPlan(draft("src/m/f?.ts, src/m/f1?.ts, +src/new.ts"), new Set(["R1"]), tree).length, 0);
    assert.equal(checkPlan(draft("src/m/*.ts"), new Set(["R1"]), tree.slice(0, 30)).length, 0);
  });
});

describe("checkPlan Files marked ~", () => {
  const found = (files: string) => checkPlan(parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: none (refactor)\nTests: none\nDoD:\n- done\nVerify: true\n`), new Set(["R1"]), ["src/pl.ts"]);

  it("takes a file of the tree, refuses one it lacks and a glob", () => {
    assert.deepEqual(found("~src/pl.ts"), []);
    assert.match(found("~src/de.ts")[0], /^FIX: T1: Files names 'src\/de\.ts', which the tree does not hold/);
    assert.match(found("~src/*.ts")[0], /^FIX: T1: Files entry '~src\/\*\.ts' .* no '\+', '-' or '~' on a glob$/);
  });
});

describe("sub-items of an R", () => {
  const SPEC = "# S\n\n## Requirements\n\n- R1: every place:\n  - R1.1: the list\n  - R1.2: the export\n  - R1.3: the feed\n- R2: b\n\n## Out of scope\n\n- R9.1: no item\n";
  const PLACES = ["R1.1", "R1.2", "R1.3"];
  const plan = (covers: string, clause: string) => parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: ${covers}\nFiles: src/a.ts\nBlocked-by: none\nTDD: none (shape)\nTests: none\nDoD:\n- ${clause}\nVerify: true\n`);

  it("reads the indented sub-items of Requirements", () => {
    assert.deepEqual(specPlaces(SPEC), PLACES);
  });

  // Changed on purpose: the code map no longer settles a sub-item, a clause does.
  it("wants each sub-item named in a DoD clause of a task covering its R", () => {
    const missing = (place: string) => `FIX: ${place} is named in no DoD clause of a task covering R1: name it in the clause that delivers it`;
    assert.deepEqual(checkPlaces(plan("R1", "the list (R1.1), the export (R1.2) and the feed (R1.3) use it"), PLACES), []);
    assert.deepEqual(checkPlaces(plan("R1", "the list uses it (R1.1, R1.3), see R1.21"), PLACES), [missing("R1.2")]);
    assert.deepEqual(checkPlaces(plan("R2", "R1.1, R1.2 and R1.3"), PLACES), PLACES.map(missing));
  });
});

// A decision record the adr agent staged is the build's to land in docs/adr/, so a task holding one asks for a second file; with nothing staged a task writes the record.
describe("checkPlan Files docs/adr", () => {
  const RECORD = "docs/adr/20261130000001-new-record.md";
  const draft = (files: string) => `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: optional\nTests: unit\nDoD:\n- done\nVerify: true\n`;
  const check = (files: string, records: string[], tree = TREE) => checkPlan(parsePlan(draft(files)), new Set(["R1"]), tree, records);
  const refused = (path: string) => `FIX: T1: Files names '${path}', a decision record the full-planner's adr agent writes: the build lands it in docs/adr/ from the plan's ADR: line, so drop the entry and any DoD clause on the record, and keep the R in Covers`;

  it("refuses a task that creates a record when the adr agent staged one", () => {
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, +${RECORD}`, [RECORD]), [refused(RECORD)]);
  });

  it("refuses a new record under another name once the adr agent staged any", () => {
    const other = "docs/adr/20261130000002-other.md";
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, +${other}`, [RECORD]), [refused(other)]);
  });

  it("refuses another spelling of a staged record", () => {
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, +docs\\ADR\\20261130000001-new-record.md", [RECORD]), [refused("docs\\ADR\\20261130000001-new-record.md")]);
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, +docs//adr/20261130000001-new-record.md", [RECORD]), [refused("docs//adr/20261130000001-new-record.md")]);
  });

  it("refuses an existing record the adr agent rewrites", () => {
    const old = "docs/adr/20261127101658-old.md";
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, ${old}`, [old], [...TREE, old]), [refused(old)]);
  });

  it("takes a task that creates the record when the adr agent staged none", () => {
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, +${RECORD}`, []), []);
  });

  it("takes a new file under docs/adr/ that is no record", () => {
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, +docs/adr/README.md", [RECORD]), []);
  });

  it("takes a task that changes an existing record the adr agent did not stage", () => {
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, docs/adr/20261127101658-old.md", [RECORD], [...TREE, "docs/adr/20261127101658-old.md"]), []);
  });
});

// A name known only when the file is made (a migration stamp) is no path the build can hold the tree to: the coder reports the file in FILES.
describe("checkPlan Files placeholder", () => {
  const draft = (files: string) => `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: optional\nTests: unit\nDoD:\n- done\nVerify: true\n`;

  it("refuses a '+' entry whose name holds a <placeholder>", () => {
    const fix = checkPlan(parsePlan(draft("src/a.ts, tests/a.test.ts, +src/Scripts/M<yyyyMMddHHmm>.cs")), new Set(["R1"]), TREE);
    assert.equal(fix.length, 1);
    assert.match(fix[0], /^FIX: T1: Files .*M<yyyyMMddHHmm>\.cs/);
  });

  it("refuses the other placeholder spellings, keeps a bracketed segment", () => {
    for (const name of ["+src/Scripts/M{timestamp}.cs", "+src/Scripts/MYYYYMMDDHHMM_AddX.cs", "+src/Scripts/Myyyy_x.cs"]) {
      assert.equal(checkPlan(parsePlan(draft(`src/a.ts, tests/a.test.ts, ${name}`)), new Set(["R1"]), TREE).length, 1, name);
    }
    assert.deepEqual(checkPlan(parsePlan(draft("src/a.ts, tests/a.test.ts, +app/[id]/page.tsx")), new Set(["R1"]), TREE), []);
  });

  it("takes 'Files: none' for a task whose only file is named when it is made", () => {
    const plan = `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: none\nBlocked-by: none\nTDD: none (shape)\nTests: none\nDoD:\n- a migration under src/Scripts/ adds the column\nVerify: true\n`;
    assert.deepEqual(checkPlan(parsePlan(plan), new Set(["R1"]), TREE), []);
  });
});

// The plan writer comments out a map line whose change an answer put out of scope: no task holds that file.
// The mapper indexed a file only a later phase of the change's phases file changes: no task holds it, no question is asked.
// The plan writer names a map entry whose change the spec puts out of scope in a `Dropped:` line: no task holds that file.
it("takes only yes on a UI line", () => {
  const found = (ui: string): string[] => checkPlan(parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nUI: ${ui}\n`), new Set(), TREE).filter((line) => line.includes("UI is"));
  assert.deepEqual(found("yes"), []);
  assert.deepEqual(found("forms, states"), ["FIX: T1: UI is 'forms, states': write yes, or drop the line"]);
});

// A name the change removes or renames is searched in the tree: a file holding it that the map does not name goes back to the mapper.