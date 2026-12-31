/*
 * gateAnswer: a coder that ends with DONE is held for the checks the files of
 * its own record violate, and every other ending passes. answerWithin: the
 * time limit. One integration test runs the entry in a real repository.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { describe, it } from "node:test";
import { Worker } from "node:worker_threads";
import { answerWithin, gateAnswer, type GateIo } from "../../../../viber/hooks/scripts/lib/check-gate.ts";
import type { HostCheck } from "../../../../viber/scripts/lib/checks.ts";
import { commitAll, REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const RECORDS = "/r/.temp/viber/agent-records/s1";
const PAYLOAD = { session_id: "s1", cwd: "/r", agent_id: "a1", agent_type: "viber:task-coder", stop_hook_active: false, last_assistant_message: "STATUS: DONE" };

/** What the file of a check exports, `id` being its file name. */
type Exported = HostCheck & Record<"bad" | "good", { path: string; text: string }[]>;

/** Catches each line holding `TODO`; `ran` collects the paths it was run on. */
function todo(fields: Partial<Record<keyof Exported, unknown>> = {}, ran: string[] = []): Exported {
  return {
    id: "no-todo",
    why: "a todo is lost once merged",
    files: ["src/**/*.ts"],
    bad: [{ path: "src/a.ts", text: "// TODO" }],
    good: [{ path: "src/a.ts", text: "" }],
    known: {},
    check: (file: { path: string; text: string }) => {
      ran.push(file.path);
      return file.text.split("\n").flatMap((line, i) => (line.includes("TODO") ? [{ line: i + 1, message: "todo left" }] : []));
    },
    ...fields,
  } as Exported;
}

/** A repository /r whose agent a1 wrote `files`, none of them ignored; `over` replaces what the gate reads. */
function world(files: Record<string, string>, checks: Exported[], over: Partial<GateIo> = {}): GateIo {
  const texts: Record<string, string> = { [`${RECORDS}/a1`]: Object.keys(files).map((path) => `/r/${path}\n`).join("") };
  for (const [path, text] of Object.entries(files)) texts[`/r/${path}`] = text;
  return {
    exists: (path) => path === "/r/.git",
    real: (path) => path,
    text: (path) => texts[path] ?? null,
    headText: () => null,
    hasRunner: () => true,
    checkedFiles: () => Object.keys(files),
    checkIds: () => checks.map(({ id }) => id),
    importCheck: async (_, id) => checks.find((check) => check.id === id),
    write: (path) => assert.fail(`wrote ${path}`),
    ...over,
  };
}

/** The reason the ending is held for, null when it passes. */
async function reasonOf(io: GateIo, payload: Record<string, unknown> = {}): Promise<string | null> {
  const answer = await gateAnswer(JSON.stringify({ ...PAYLOAD, ...payload }), "", io);
  if (answer === null) return null;
  const { decision, reason, ...rest } = JSON.parse(answer);
  assert.equal(decision, "block");
  assert.deepEqual(rest, {});
  return reason;
}

const BAD = { "src/a.ts": "// TODO" };

describe("gateAnswer", () => {
  for (const agent_type of ["task-coder", "viber:task-coder", "simple-coder", "viber:simple-coder"]) {
    it(`holds ${agent_type} for a violation in a file it wrote`, async () => {
      assert.match((await reasonOf(world(BAD, [todo()]), { agent_type })) ?? "", /no-todo/);
    });
  }

  for (const agent_type of ["viber:task-reviewer", "other:task-coder", "general-purpose", undefined]) {
    it(`gives no answer to the agent type ${agent_type}`, async () => {
      assert.equal(await reasonOf(world(BAD, [todo()]), { agent_type }), null);
    });
  }

  it("runs each matching check once, on the files of the agent's own record alone", async () => {
    const ran: string[] = [];
    const io = world({ "src/a.ts": "// done", "lib/b.ts": "// TODO" }, [todo({}, ran)], { checkedFiles: () => ["lib/b.ts", "src/a.ts", "src/other.ts"] });
    const text = io.text;
    io.text = (path) => (path === "/r/src/other.ts" ? "// TODO" : path === `${RECORDS}/a1` ? "/r/src/a.ts\n/r/src/a.ts\n/r/lib/b.ts\n" : path === `${RECORDS}/a2` ? "/r/src/other.ts\n" : text(path));
    assert.equal(await reasonOf(io), null);
    assert.deepEqual(ran, ["src/a.ts"]);
  });

  describe("with nothing recorded, as after a change made through Bash", () => {
    const TASK = "/r/docs/specs/x/work/tasks/T1.md";
    /** The coder of `prompt` ends; every file holds a violation, the task's `Files` are `files`. */
    async function heldFor(prompt: string, files: string, message: string, agent_type = "viber:task-coder", before: string[] = []): Promise<string[]> {
      const io = world({ "src/a.ts": "// TODO", "src/b.ts": "// TODO", "src/gen/c.ts": "// TODO" }, [todo()]);
      const text = io.text;
      const start = JSON.stringify({ type: "user", message: { role: "user", content: prompt } });
      const task = `# T1 - a\nFiles: ${files}\nTDD: optional\n\n## Built before\n\n### T2 - b\nFiles: src/b.ts\n`;
      io.text = (path) => (path === `${RECORDS}/a1` ? null : path === "/t.jsonl" ? start : path === TASK ? task : path === "/r/docs/specs/x/work/state.json" ? JSON.stringify({ before }) : text(path));
      const reason = await reasonOf(io, { agent_type, agent_transcript_path: "/t.jsonl", last_assistant_message: message });
      return [...new Set([...(reason ?? "").matchAll(/^ {2}(\S+):\d+ /gm)].map((found) => found[1]))].sort();
    }

    it("holds a task coder for the files of its own task, a glob and a mark read, and those its return names", async () => {
      assert.deepEqual(await heldFor(`task: ${TASK}`, "+src/a.ts, src/gen/*.ts", "STATUS: DONE"), ["src/a.ts", "src/gen/c.ts"]);
      assert.deepEqual(await heldFor(`task: ${TASK}`, "+src/a.ts", "STATUS: DONE\nFILES: `src/b.ts`, /r/src/gen/c.ts"), ["src/a.ts", "src/b.ts", "src/gen/c.ts"]);
    });

    it("holds for no file another task adds to at once", async () => {
      assert.deepEqual(await heldFor(`task: ${TASK}\nshared: src/a.ts, src/b.ts`, "~src/a.ts, src/gen/c.ts", "STATUS: DONE\nFILES: src/b.ts"), ["src/gen/c.ts"]);
    });

    it("holds for a file changed before the build only when the return names it", async () => {
      const held = (message: string) => heldFor(`task: ${TASK}`, "src/a.ts, src/gen/*.ts", message, "viber:task-coder", ["src/a.ts", "src/gen/c.ts"]);
      assert.deepEqual(await held("STATUS: DONE"), []);
      assert.deepEqual(await held("STATUS: DONE\nFILES: src/a.ts"), ["src/a.ts"]);
    });

    it("holds a coder without a task for the files its return names alone", async () => {
      for (const agent of ["viber:task-coder", "viber:simple-coder"]) assert.deepEqual(await heldFor("goal: x", "src/a.ts", "STATUS: DONE\nFILES: src/b.ts\nCHECK: ok", agent), ["src/b.ts"]);
    });
  });

  it("finds the recorded files when the cwd leads through a link to the repository", async () => {
    const io = world(BAD, [todo()], { exists: (path) => path === "/link/.git", real: (path) => path.replace(/^\/link/, "/r") });
    const text = io.text;
    io.text = (path) => text(path.replace(/^\/link/, "/r"));
    assert.match((await reasonOf(io, { cwd: "/link" })) ?? "", /src\/a\.ts:1/);
  });

  it("finds a file the return names by its real path when the cwd leads through a link", async () => {
    const io = world(BAD, [todo()], { exists: (path) => path === "/link/.git", real: (path) => path.replace(/^\/link/, "/r") });
    const text = io.text;
    io.text = (path) => (path.includes("agent-records") ? null : text(path.replace(/^\/link/, "/r")));
    for (const file of ["/r/src/a.ts", "/link/src/a.ts"]) assert.match((await reasonOf(io, { cwd: "/link", last_assistant_message: `STATUS: DONE\nFILES: ${file}` })) ?? "", /src\/a\.ts:1/);
  });

  for (const { glob, path, held } of [
    { glob: "src/*.ts", path: "src/.hidden.ts", held: false },
    { glob: "src/.*.ts", path: "src/.hidden.ts", held: true },
    { glob: "**/*.yml", path: ".github/ci.yml", held: false },
    { glob: "src/*.{ts,tsx}", path: "src/a.tsx", held: true },
    { glob: "src/[ab].ts", path: "src/b.ts", held: true },
    { glob: "src/[ab].ts", path: "src/c.ts", held: false },
  ]) {
    it(`${held ? "matches" : "does not match"} ${path} with the glob ${glob}`, async () => {
      assert.equal((await reasonOf(world({ [path]: "// TODO" }, [todo({ files: [glob] })]))) !== null, held);
    });
  }

  it("skips a written file git ignores", async () => {
    assert.equal(await reasonOf(world(BAD, [todo()], { checkedFiles: () => [] })), null);
  });

  for (const { known, held } of [
    { known: { "src/a.ts": 2 }, held: false },
    { known: { "src\\a.ts": 2 }, held: false },
    { known: { "src/a.ts": 1 }, held: true },
    { known: { "src/b.ts": 2 }, held: true },
  ]) {
    it(`${held ? "holds" : "passes"} two violations with known ${JSON.stringify(known)}`, async () => {
      assert.equal((await reasonOf(world({ "src/a.ts": "// TODO\n// TODO" }, [todo({ known })]))) !== null, held);
    });
  }

  for (const { head, held } of [
    { head: "// TODO\n// TODO", held: false },
    { head: "// TODO", held: true },
    { head: "", held: true },
  ]) {
    it(`${held ? "holds" : "passes"} two violations in a file that held ${JSON.stringify(head)} at HEAD`, async () => {
      assert.equal((await reasonOf(world({ "src/a.ts": "// TODO\n// TODO" }, [todo()], { headText: () => head }))) !== null, held);
    });
  }

  it("reads a file at HEAD once, however many checks it violates", async () => {
    const read: string[] = [];
    await reasonOf(world(BAD, [todo(), todo({ id: "no-todo-2" })], { headText: (_, path) => (read.push(path), null) }));
    assert.deepEqual(read, ["src/a.ts"]);
  });

  it("tells the coder how many of the violations stood before its change", async () => {
    const reason = await reasonOf(world({ "src/a.ts": "// TODO\n// TODO" }, [todo()], { headText: () => "// TODO" }));
    assert.match(reason ?? "", /src\/a\.ts holds 2 violation\(s\), 0 known, 1 there before your change:/);
  });

  it("names each check, its why, the file and the lines with their message under one instruction", async () => {
    const files = { "src/a.ts": "// TODO\n\n// TODO", "src/b.ts": "// TODO" };
    const second = todo({ id: "no-b", why: "b is reserved", files: ["src/b.ts"], check: () => [{ line: 7, message: "b used" }] });
    const reason = (await reasonOf(world(files, [todo(), second]))) ?? "";
    const [instruction, ...blocks] = reason.split("\n\n");
    assert.match(instruction, /Fix the code, or, .*requires the violation, report.*`OUTDATED \| <check id> \| <reason>`.*finish/);
    assert.deepEqual(blocks, [
      "check no-todo\nwhy: a todo is lost once merged\nsrc/a.ts holds 2 violation(s), 0 known:\n  src/a.ts:1 todo left\n  src/a.ts:3 todo left\nsrc/b.ts holds 1 violation(s), 0 known:\n  src/b.ts:1 todo left",
      "check no-b\nwhy: b is reserved\nsrc/b.ts holds 1 violation(s), 0 known:\n  src/b.ts:7 b used",
    ]);
  });

  const CAP = 10_000;

  /** The answer to violations of these messages, one a line, in src/a.ts, and the files the gate wrote. */
  async function heldFor(messages: string[], over: Partial<GateIo> = {}): Promise<{ answer: string; reason: string; written: Record<string, string> }> {
    const written: Record<string, string> = {};
    const check = todo({ check: () => messages.map((message, i) => ({ line: i + 1, message })) });
    const io = world(BAD, [check], { write: (path, text) => void (written[path] = text), ...over });
    const answer = (await gateAnswer(JSON.stringify(PAYLOAD), "", io)) ?? "";
    return { answer, reason: JSON.parse(answer).reason, written };
  }

  /** The numbers of the violating lines a text names. */
  const linesIn = (text: string): number[] => [...text.matchAll(/^ {2}src\/a\.ts:(\d+) /gm)].map((found) => Number(found[1]));

  const INSTRUCTION = /^Files you wrote violate checks.*Fix the code, or, .*`OUTDATED \| <check id> \| <reason>`.*with your whole return again\.\n/;

  // Quotes double inside the JSON answer: a cap on the bare reason alone would let that one through.
  for (const [kind, message] of Object.entries({ plain: "x".repeat(80), quoted: '"'.repeat(80) })) {
    it(`fills the message up to the cap and saves the full list when ${kind} violations do not all fit`, async () => {
      const { answer, reason, written } = await heldFor(Array(500).fill(message));
      assert.ok(answer.length < CAP, `${answer.length} characters`);
      // One more violation would not have fitted.
      assert.ok(answer.length > CAP - 200, `${answer.length} characters`);
      assert.match(reason, INSTRUCTION);
      const [[path, list], ...others] = Object.entries(written);
      assert.deepEqual(others, []);
      assert.match(path, /^\/r\/\.temp\/viber\//);
      assert.ok(reason.includes(path));
      assert.equal(Number(/(\d+) violation\(s\) did not fit/.exec(reason)?.[1]), 500 - linesIn(reason).length);
      assert.match(list, /^check no-todo\nwhy: a todo is lost once merged\nsrc\/a\.ts holds 500 violation/);
      assert.equal(linesIn(list).length, 500);
      assert.ok(list.endsWith(`  src/a.ts:500 ${message}\n`));
    });
  }

  it("leaves out a violation longer than the cap alone and still gives the instruction and the path", async () => {
    const { answer, reason, written } = await heldFor(["y".repeat(CAP + 1)]);
    assert.ok(answer.length < CAP);
    assert.match(reason, INSTRUCTION);
    assert.match(reason, /\b1 violation\(s\) did not fit/);
    assert.ok(reason.includes(Object.keys(written)[0]));
  });

  it("shows the violations after one that does not fit", async () => {
    const { reason } = await heldFor(["y".repeat(CAP + 1), "short"]);
    assert.deepEqual(linesIn(reason), [2]);
  });

  it("names and writes no file when all violations fit", async () => {
    const { reason, written } = await heldFor(["one", "two"]);
    assert.deepEqual(written, {});
    assert.doesNotMatch(reason, /did not fit|\.temp/);
    assert.deepEqual(linesIn(reason), [1, 2]);
  });

  it("holds the coder when the full list cannot be saved", async () => {
    const write = (): never => {
      throw new Error("read-only");
    };
    const { reason } = await heldFor(Array(500).fill("x".repeat(80)), { write });
    assert.match(reason, INSTRUCTION);
    assert.match(reason, /could not be saved/);
    assert.doesNotMatch(reason, /\.temp/);
  });

  const FULL = { agent_type: "viber:task-coder", prompt: "task: /b/work/tasks/T1.md\nnotes: /b/work/notes/T1.md\nblocked: /b/work/blocked/T1.md" };
  const SIMPLE = { agent_type: "viber:simple-coder", prompt: "plan: /p.md\nstage: 1\nreport: /b/simple/report/stage1.1.md" };
  const DIRECT = { agent_type: "viber:simple-coder", prompt: "goal: build it\noutdated: other, no-todo\nchanged: src/b.ts" };
  const LINE = "OUTDATED | no-todo | R1 orders a todo, the check forbids it";
  const STATE = JSON.stringify({ outdated: [{ check: "no-todo", reason: "R1 orders a todo" }] });

  /** The reason a coder started with `prompt` is held for, `files` being what lies outside the repository. */
  function reasonWith({ agent_type, prompt }: { agent_type: string; prompt: string }, files: Record<string, string>, message = "STATUS: DONE", checks = [todo()]): Promise<string | null> {
    const io = world(BAD, checks);
    const inRepo = io.text;
    const transcript = [{ type: "attachment" }, { type: "user", message: { role: "user", content: prompt } }, { type: "user", message: { role: "user", content: "outdated: no-todo" } }].map((entry) => JSON.stringify(entry)).join("\n");
    io.text = (path) => (path === "/t/a1.jsonl" ? transcript : (files[path] ?? inRepo(path)));
    return reasonOf(io, { agent_type, agent_transcript_path: "/t/a1.jsonl", last_assistant_message: message });
  }

  it("skips a check the state of the Full build holds as reported", async () => {
    assert.equal(await reasonWith(FULL, { "/b/work/state.json": STATE }), null);
  });

  it("skips a check reported in the notes file of the ending coder", async () => {
    assert.equal(await reasonWith(FULL, { "/b/work/notes/T1.md": `DoD.1 -> a test\n${LINE}\n` }), null);
  });

  it("skips a check the state of the Simple run holds as reported", async () => {
    assert.equal(await reasonWith(SIMPLE, { "/b/simple/state.json": STATE }), null);
  });

  it("skips a check the state in the work directory of the Simple run holds as reported", async () => {
    assert.equal(await reasonWith(SIMPLE, { "/b/simple/work.md": "docs/specs/x/P1/work\n", "/r/docs/specs/x/P1/work/state.json": STATE }), null);
  });

  it("skips a check reported in the report file of the ending coder", async () => {
    assert.equal(await reasonWith(SIMPLE, { "/b/simple/report/stage1.1.md": `${LINE}\n` }), null);
  });

  it("skips a check the outdated line of a Direct prompt names", async () => {
    assert.equal(await reasonWith(DIRECT, {}), null);
  });

  it("skips a check a Direct coder reports in its return", async () => {
    assert.equal(await reasonWith({ ...DIRECT, prompt: "goal: build it" }, {}, `STATUS: DONE\nFILES: src/a.ts\n${LINE}`), null);
  });

  it("holds the coder for the violated check with no report alone", async () => {
    const reason = (await reasonWith(FULL, { "/b/work/state.json": STATE }, "STATUS: DONE", [todo(), todo({ id: "no-todo-2" })])) ?? "";
    assert.deepEqual(reason.match(/^check .*$/gm), ["check no-todo-2"]);
  });

  for (const [build, coder] of Object.entries({ Full: FULL, Simple: SIMPLE, Direct: { ...DIRECT, prompt: "goal: build it" } })) {
    it(`holds a ${build} coder whatever another build reported`, async () => {
      const other = { "/other/work/state.json": STATE, "/other/work/notes/T1.md": LINE, "/other/simple/state.json": STATE, "/other/simple/report/stage1.1.md": LINE };
      assert.notEqual(await reasonWith(coder, other), null);
    });
  }

  it("holds a Full coder that reports in its return alone, which the build never reads", async () => {
    assert.notEqual(await reasonWith(FULL, {}, `STATUS: DONE\n${LINE}`), null);
  });

  it("holds the coder when the state of the run is unreadable", async () => {
    assert.notEqual(await reasonWith(FULL, { "/b/work/state.json": "{" }), null);
  });

  it("passes the ending after a hold", async () => {
    assert.equal(await reasonOf(world(BAD, [todo()]), { stop_hook_active: true }), null);
  });

  it("passes a return of BLOCKED", async () => {
    assert.equal(await reasonOf(world(BAD, [todo()]), { last_assistant_message: "STATUS: BLOCKED\nREASON: no STATUS: DONE possible" }), null);
  });

  it("holds a DONE inside a longer return", async () => {
    assert.notEqual(await reasonOf(world(BAD, [todo()]), { last_assistant_message: "All built.\n\n```\nSTATUS: DONE\nFILES: src/a.ts\n```" }), null);
  });

  it("gives no answer without the runner in the project", async () => {
    assert.equal(await reasonOf(world(BAD, [todo()], { hasRunner: () => false })), null);
  });

  for (const raw of ["", "not json", "null", "[]"]) {
    it(`gives no answer to the unreadable input ${JSON.stringify(raw)}`, async () => {
      assert.equal(await gateAnswer(raw, "/r", world(BAD, [todo()])), null);
    });
  }

  it("gives no answer when reading the project fails", async () => {
    const fail = (): never => {
      throw new Error("git failed");
    };
    assert.equal(await reasonOf(world(BAD, [todo()], { checkedFiles: fail })), null);
  });

  /** The checks a coder is held for when `faulty` stands beside a sound violated one. */
  async function heldBeside(faulty: Exported, files: Record<string, string> = BAD, over: Partial<GateIo> = {}): Promise<string[] | null> {
    const reason = await reasonOf(world(files, [faulty, todo({ id: "sound" })], over));
    assert.doesNotMatch(reason ?? "", /faulty/);
    return reason?.match(/^check .*$/gm) ?? null;
  }

  it("skips a check that does not load and holds the coder for another", async () => {
    const importCheck = async (_: string, id: string): Promise<unknown> => {
      if (id === "faulty") throw new SyntaxError("Unexpected end of input");
      return todo();
    };
    assert.deepEqual(await heldBeside(todo({ id: "faulty" }), BAD, { importCheck }), ["check sound"]);
  });

  it("skips a check whose load never ends and holds the coder for another", { timeout: 10_000 }, async () => {
    const importCheck = (_: string, id: string): Promise<unknown> => (id === "faulty" ? new Promise(() => undefined) : Promise.resolve(todo()));
    const answer = await gateAnswer(JSON.stringify(PAYLOAD), "", world(BAD, [todo({ id: "faulty" }), todo({ id: "sound" })], { importCheck }), 50);
    assert.deepEqual(answer?.match(/check (?:faulty|sound)/g), ["check sound"]);
  });

  for (const [fault, fields] of Object.entries({
    "no why": { why: undefined },
    "an empty list of files": { files: [] },
    "a glob for files": { files: "src/*.ts" },
    "no bad examples": { bad: undefined },
    "a good example without a text": { good: [{ path: "src/a.ts" }] },
    "no known": { known: undefined },
    "a known that is no number": { known: { "src/b.ts": "1" } },
    "no check": { check: undefined },
    "a check that returns nothing": { check: () => undefined },
    "a check that returns violations without a line": { check: () => [{ message: "todo left" }] },
  })) {
    it(`skips a check with ${fault} and holds the coder for another`, async () => {
      assert.deepEqual(await heldBeside(todo({ id: "faulty", ...fields })), ["check sound"]);
    });
  }

  it("skips a check that throws on one file for the violations of its other files too", async () => {
    const check = ({ path }: { path: string }): unknown => {
      if (path === "src/b.ts") throw new Error("no such token");
      return [{ line: 1, message: "found" }];
    };
    assert.deepEqual(await heldBeside(todo({ id: "faulty", check }), { ...BAD, "src/b.ts": "" }), ["check sound"]);
  });

  it("runs a check that uses the object it is exported in", async () => {
    const own = { ...todo(), word: "TODO", check(this: { word: string }, file: { text: string }) { return file.text.includes(this.word) ? [{ line: 1, message: "found" }] : []; } };
    assert.match((await reasonOf(world(BAD, [own]))) ?? "", /src\/a\.ts:1 found/);
  });
});

describe("answerWithin", () => {
  it("gives no answer once the limit has passed on a check that never returns", { timeout: 10_000 }, async () => {
    assert.equal(await answerWithin(new Worker("while (true);", { eval: true }), 100), null);
  });

  it("gives no answer when the thread ends without one", { timeout: 10_000 }, async () => {
    assert.equal(await answerWithin(new Worker("process.exit(0)", { eval: true }), 60_000), null);
  });
});

describe("check-gate.ts", () => {
  it("holds the coder in a real repository for the violating file alone, not for an old violation, an ignored file, a symlink or a deleted file", () => {
    const dir = tempDir(true);
    try {
      const fields = `why: "a todo is lost", files: ["src/*.ts"], bad: [{ path: "src/a.ts", text: "TODO" }], good: [{ path: "src/a.ts", text: "" }], known: {}`;
      const check = `console.log("noise");\nawait new Promise((done) => setTimeout(done, 20));\nexport default { ${fields}, check: (file: { text: string }) => file.text.includes("TODO") ? [{ line: 1, message: "todo left" }] : [] };\n`;
      writeFiles(dir, {
        ".gitignore": "src/ignored.ts\n.temp/\n",
        ".claude/checks/run.test.mts": "",
        ".claude/checks/defs/no-todo.mts": check,
        ".claude/checks/defs/broken.mts": "export default {",
        ".claude/checks/defs/exits.mts": `process.exit(1);\nexport default { ${fields}, check: () => [] };\n`,
        ".claude/checks/defs/late-error.mts": `Promise.reject(new Error("late"));\nexport default { ${fields}, check: () => [] };\n`,
        "src/deleted.ts": "// TODO\n",
        "src/old.ts": "// TODO\n",
        "outside.txt": "// TODO\n",
      });
      commitAll(dir);
      fs.rmSync(`${dir}/src/deleted.ts`);
      writeFiles(dir, { "src/bad.ts": "// TODO\n", "src/old.ts": "// TODO\n// more\n", "src/ignored.ts": "// TODO\n" });
      fs.symlinkSync("../outside.txt", `${dir}/src/link.ts`);
      const written = ["bad", "old", "ignored", "link", "deleted"].map((name) => `${dir}/src/${name}.ts\n`).join("");
      writeFiles(dir, { ".temp/viber/agent-records/s1/a1": written });

      const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
      const done = spawnSync(process.execPath, [`${REPO}/viber/hooks/scripts/check-gate.ts`], { cwd: dir, env, encoding: "utf-8", input: JSON.stringify({ ...PAYLOAD, cwd: dir }) });

      assert.equal(done.status, 0, done.stderr);
      const { decision, reason } = JSON.parse(done.stdout);
      assert.equal(decision, "block");
      assert.match(reason, /src\/bad\.ts:1 todo left/);
      assert.doesNotMatch(reason, /src\/old|ignored|link|deleted|broken/);
    } finally {
      removeDir(dir);
    }
  });
});
