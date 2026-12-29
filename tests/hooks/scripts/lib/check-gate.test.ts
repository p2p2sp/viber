/*
 * gateAnswer: a coder that ends with DONE is held for the checks the files of
 * its own record violate, and every other ending passes. One integration test
 * runs the entry in a real repository.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { describe, it } from "node:test";
import { gateAnswer, type GateIo } from "../../../../viber/hooks/scripts/lib/check-gate.ts";
import type { HostCheck } from "../../../../viber/scripts/lib/checks.ts";
import { commitAll, REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const RECORDS = "/r/.temp/viber/agent-records/s1";
const PAYLOAD = { session_id: "s1", cwd: "/r", agent_id: "a1", agent_type: "viber:task-coder", stop_hook_active: false, last_assistant_message: "STATUS: DONE" };

/** Catches each line holding `TODO`; `ran` collects the paths it was run on. */
function todo(fields: Partial<HostCheck> = {}, ran: string[] = []): HostCheck {
  return {
    id: "no-todo",
    why: "a todo is lost once merged",
    files: ["src/**/*.ts"],
    known: {},
    check: (file) => {
      ran.push(file.path);
      return file.text.split("\n").flatMap((line, i) => (line.includes("TODO") ? [{ line: i + 1, message: "todo left" }] : []));
    },
    ...fields,
  };
}

/** A repository /r whose agent a1 wrote `files`, none of them ignored; `over` replaces what the gate reads. */
function world(files: Record<string, string>, checks: HostCheck[], over: Partial<GateIo> = {}): GateIo {
  const texts: Record<string, string> = { [`${RECORDS}/a1`]: Object.keys(files).map((path) => `/r/${path}\n`).join("") };
  for (const [path, text] of Object.entries(files)) texts[`/r/${path}`] = text;
  return {
    exists: (path) => path === "/r/.git",
    real: (path) => path,
    text: (path) => texts[path] ?? null,
    hasRunner: () => true,
    checkedFiles: () => Object.keys(files),
    loadChecks: async () => checks,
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

  it("finds the recorded files when the cwd leads through a link to the repository", async () => {
    const io = world(BAD, [todo()], { exists: (path) => path === "/link/.git", real: (path) => path.replace(/^\/link/, "/r") });
    const text = io.text;
    io.text = (path) => text(path.replace(/^\/link/, "/r"));
    assert.match((await reasonOf(io, { cwd: "/link" })) ?? "", /src\/a\.ts:1/);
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
});

describe("check-gate.ts", () => {
  it("holds the coder in a real repository for the violating file alone, not for an ignored file, a symlink or a deleted file", () => {
    const dir = tempDir(true);
    try {
      const check = `export default { why: "a todo is lost", files: ["src/*.ts"], bad: [], good: [], known: {}, check: (file: { text: string }) => file.text.includes("TODO") ? [{ line: 1, message: "todo left" }] : [] };\n`;
      writeFiles(dir, {
        ".gitignore": "src/ignored.ts\n.temp/\n",
        ".claude/checks/run.test.mts": "",
        ".claude/checks/no-todo.mts": check,
        "src/deleted.ts": "// TODO\n",
        "outside.txt": "// TODO\n",
      });
      commitAll(dir);
      fs.rmSync(`${dir}/src/deleted.ts`);
      writeFiles(dir, { "src/bad.ts": "// TODO\n", "src/ignored.ts": "// TODO\n" });
      fs.symlinkSync("../outside.txt", `${dir}/src/link.ts`);
      const written = ["bad", "ignored", "link", "deleted"].map((name) => `${dir}/src/${name}.ts\n`).join("");
      writeFiles(dir, { ".temp/viber/agent-records/s1/a1": written });

      const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
      const done = spawnSync(process.execPath, [`${REPO}/viber/hooks/scripts/check-gate.ts`], { cwd: dir, env, encoding: "utf-8", input: JSON.stringify({ ...PAYLOAD, cwd: dir }) });

      assert.equal(done.status, 0, done.stderr);
      const { decision, reason } = JSON.parse(done.stdout);
      assert.equal(decision, "block");
      assert.match(reason, /src\/bad\.ts:1 todo left/);
      assert.doesNotMatch(reason, /ignored|link|deleted/);
    } finally {
      removeDir(dir);
    }
  });
});
