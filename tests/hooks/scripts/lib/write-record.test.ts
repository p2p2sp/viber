/*
 * writeRecord: the path an Edit, Write or NotebookEdit wrote appended to the
 * session's open record of the repository found above the cwd and to the
 * record of the coder that wrote it, and nothing written with neither or an
 * unusable payload. answer: the note to a coder whose file another one changed.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { answer, writeRecord, type RecordIo } from "../../../../viber/hooks/scripts/lib/write-record.ts";

const RECORD = "/r/.temp/viber/records/s1";
const CHECKS = "/r/.claude/checks/run.test.mts";
const AGENTS = "/r/.temp/viber/agent-records/s1";

function io(existing: string[], real: Record<string, string> = {}): RecordIo & { appended: Array<[string, string]> } {
  const appended: Array<[string, string]> = [];
  return { appended, exists: (path) => existing.includes(path), append: (path, text) => void appended.push([path, text]), text: () => null, real: (path) => real[path] ?? null };
}

describe("writeRecord", () => {
  it("appends the written path to the open record of the repository above the cwd", () => {
    const fake = io(["/r/.git", RECORD]);
    const done = writeRecord({ session_id: "s1", cwd: "/r/sub", tool_name: "Write", tool_input: { file_path: "/r/sub/a.ts" } }, "", fake);
    assert.equal(done, true);
    assert.deepEqual(fake.appended, [[RECORD, "/r/sub/a.ts\n"]]);
  });

  it("writes nothing while no record is open for the session", () => {
    const fake = io(["/r/.git", "/r/.temp/viber/records/other"]);
    assert.equal(writeRecord({ session_id: "s1", cwd: "/r", tool_input: { file_path: "/r/a.ts" } }, "", fake), false);
    assert.deepEqual(fake.appended, []);
  });

  it("records the notebook path of NotebookEdit and a Windows path with forward slashes", () => {
    const record = "c:/Projects/app/.temp/viber/records/s1";
    const fake = io(["c:/Projects/app/.git", record]);
    writeRecord({ session_id: "s1", cwd: "C:\\Projects\\app", tool_input: { notebook_path: "C:\\Projects\\app\\n.ipynb" } }, "", fake);
    assert.deepEqual(fake.appended, [[record, "c:/Projects/app/n.ipynb\n"]]);
  });

  it("records the path as the file system spells it", () => {
    const record = "c:/Projects/app/.temp/viber/records/s1";
    const fake = io(["c:/Projects/app/.git", record], { "c:/Projects/app/Src/A.ts": "C:\\Projects\\app\\src\\a.ts" });
    writeRecord({ session_id: "s1", cwd: "C:/Projects/app", tool_input: { file_path: "C:\\Projects\\app\\Src\\A.ts" } }, "", fake);
    assert.deepEqual(fake.appended, [[record, "c:/Projects/app/src/a.ts\n"]]);
  });

  it("finds the repository of a UNC cwd and keeps its record on the share", () => {
    const record = "//server/share/proj/.temp/viber/records/s1";
    const fake = io(["//server/share/proj/.git", record]);
    writeRecord({ session_id: "s1", cwd: "\\\\server\\share\\proj\\sub", tool_input: { file_path: "\\\\server\\share\\proj\\a.ts" } }, "", fake);
    assert.deepEqual(fake.appended, [[record, "//server/share/proj/a.ts\n"]]);
  });

  it("takes the project directory when the payload has no cwd, and a relative path against it", () => {
    const fake = io(["/r/.git", RECORD]);
    writeRecord({ session_id: "s1", tool_input: { file_path: "src/a.ts" } }, "/r", fake);
    assert.deepEqual(fake.appended, [[RECORD, "/r/src/a.ts\n"]]);
  });

  for (const [tool, key] of [["Edit", "file_path"], ["Write", "file_path"], ["NotebookEdit", "notebook_path"]]) {
    it(`records the path an agent wrote with ${tool} in the record of that agent with no session record open`, () => {
      const fake = io(["/r/.git", CHECKS]);
      assert.equal(writeRecord({ session_id: "s1", cwd: "/r", agent_id: "a1", agent_type: "viber:task-coder", tool_name: tool, tool_input: { [key]: "/r/a.ts" } }, "", fake), true);
      assert.deepEqual(fake.appended, [[`${AGENTS}/a1`, "/r/a.ts\n"]]);
    });
  }

  it("records the path of an agent in the open session record and in the record of the agent", () => {
    const fake = io(["/r/.git", CHECKS, RECORD]);
    writeRecord({ session_id: "s1", cwd: "/r", agent_id: "a1", agent_type: "viber:task-coder", tool_input: { file_path: "/r/a.ts" } }, "", fake);
    assert.deepEqual(new Map(fake.appended), new Map([[RECORD, "# by: a1\n/r/a.ts\n"], [`${AGENTS}/a1`, "/r/a.ts\n"]]));
  });

  it("keeps the records of two agents of one session apart", () => {
    const fake = io(["/r/.git", CHECKS]);
    writeRecord({ session_id: "s1", cwd: "/r", agent_id: "a1", agent_type: "viber:task-coder", tool_input: { file_path: "/r/a.ts" } }, "", fake);
    writeRecord({ session_id: "s1", cwd: "/r", agent_id: "a2", agent_type: "viber:task-coder", tool_input: { file_path: "/r/b.ts" } }, "", fake);
    assert.deepEqual(fake.appended, [[`${AGENTS}/a1`, "/r/a.ts\n"], [`${AGENTS}/a2`, "/r/b.ts\n"]]);
  });

  it("writes an agent record only for an agent id that is a safe file name", () => {
    const fake = io(["/r/.git", CHECKS]);
    for (const agent of ["../a1", "a/b", "a\\b", "..", "", 7, "a1"]) {
      writeRecord({ session_id: "s1", cwd: "/r", agent_id: agent, agent_type: "viber:task-coder", tool_input: { file_path: "/r/a.ts" } }, "", fake);
    }
    assert.deepEqual(fake.appended, [[`${AGENTS}/a1`, "/r/a.ts\n"]]);
  });

  for (const [what, existing, agent_type] of [
    ["an agent that is no coder", ["/r/.git", CHECKS], "general-purpose"],
    ["a coder in a repository without the runner of the checks", ["/r/.git"], "viber:simple-coder"],
  ] as Array<[string, string[], string]>) {
    it(`writes no agent record for ${what}`, () => {
      const fake = io(existing);
      assert.equal(writeRecord({ session_id: "s1", cwd: "/r", agent_id: "a1", agent_type, tool_input: { file_path: "/r/a.ts" } }, "", fake), false);
      assert.deepEqual(fake.appended, []);
    });
  }

  it("writes nothing for an unusable payload or outside a repository", () => {
    const payloads: unknown[] = [
      null,
      "text",
      { cwd: "/r", tool_input: { file_path: "/r/a.ts" } },
      { session_id: "s1", cwd: "/r", tool_input: {} },
      { session_id: "s1", cwd: "relative", tool_input: { file_path: "/r/a.ts" } },
      { session_id: "s1", cwd: "/elsewhere", tool_input: { file_path: "/elsewhere/a.ts" } },
    ];
    for (const payload of payloads) {
      const fake = io(["/r/.git", RECORD]);
      assert.equal(writeRecord(payload, "", fake), false, JSON.stringify(payload));
      assert.deepEqual(fake.appended, []);
    }
  });
});

describe("answer", () => {
  /** A session with its record open: `start` and `write` are the payloads of one agent, `write` returns the note it is given. */
  function session(open = true) {
    const files = new Map<string, string>(open ? [[RECORD, "# run: x\n"]] : []);
    const fake: RecordIo = {
      exists: (path) => path === "/r/.git" || files.has(path),
      append: (path, text) => void files.set(path, (files.get(path) ?? "") + text),
      text: (path) => files.get(path) ?? null,
      real: () => null,
    };
    const send = (event: string, agent: string, type: string, file?: string): string =>
      answer({ hook_event_name: event, session_id: "s1", cwd: "/r", agent_id: agent, agent_type: type, tool_input: { file_path: file } }, "", fake);
    return {
      files,
      start: (agent: string) => send("SubagentStart", agent, "viber:task-coder"),
      write: (agent: string, file: string, type = "viber:task-coder"): string => {
        const out = send("PostToolUse", agent, type, file);
        if (out === "") return "";
        const { hookEventName, additionalContext } = JSON.parse(out).hookSpecificOutput;
        assert.equal(hookEventName, "PostToolUse");
        return /changed: (.*?)\. Read/.exec(additionalContext)?.[1] ?? "no path";
      },
    };
  }

  it("tells each of two coders at once of the write of the other to a file both wrote, once a write", () => {
    const run = session();
    assert.equal(run.start("a1") + run.start("a2"), "");
    assert.equal(run.write("a1", "/r/pl.ts"), "");
    assert.equal(run.write("a2", "/r/pl.ts"), "pl.ts");
    assert.equal(run.write("a2", "/r/pl.ts"), "");
    assert.equal(run.write("a1", "/r/b.ts"), "pl.ts");
    assert.equal(run.write("a1", "/r/b.ts"), "");
    run.write("a2", "/r/pl.ts");
    assert.equal(run.write("a1", "/r/b.ts"), "pl.ts");
  });

  it("tells of a write made before the coder touched that file, when an earlier note was of another file", () => {
    const run = session();
    run.start("a1");
    run.start("a2");
    run.write("a2", "/r/x.ts");
    run.write("a2", "/r/y.ts");
    assert.equal(run.write("a1", "/r/x.ts"), "x.ts");
    assert.equal(run.write("a1", "/r/y.ts"), "y.ts");
  });

  it("says nothing of a write made before the coder started, of a file it did not write, or of an agent that is no coder", () => {
    const run = session();
    run.start("a1");
    run.write("a1", "/r/a.ts");
    run.start("a2");
    run.write("w1", "/r/b.ts", "viber:memory-writer");
    assert.equal(run.write("a2", "/r/a.ts"), "");
    assert.equal(run.write("a2", "/r/b.ts"), "");
    run.write("a1", "/r/c.ts");
    assert.equal(run.write("a2", "/r/d.ts"), "");
  });

  it("writes and says nothing while no record is open", () => {
    const run = session(false);
    run.start("a1");
    assert.equal(run.write("a1", "/r/a.ts"), "");
    assert.equal(run.files.size, 0);
  });

  it("leaves the entries the build reads as they were", () => {
    const run = session();
    run.start("a1");
    run.start("a2");
    run.write("a1", "/r/a.ts");
    run.write("a2", "/r/a.ts");
    const entries = run.files.get(RECORD)!.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
    assert.deepEqual(entries, ["/r/a.ts", "/r/a.ts"]);
  });
});
