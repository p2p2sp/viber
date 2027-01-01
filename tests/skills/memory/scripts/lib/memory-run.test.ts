/*
 * The calls of memory.ts in a temporary repository, by the contract of its header: the test writes what each agent
 * would, in the file its brief names, and reads the tree, the log and the decisions after each call.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, describe, it } from "node:test";
import { readLog, type Base } from "../../../../../viber/scripts/lib/memory-log.ts";
import { pathsOf } from "../../../../../viber/scripts/lib/rule-globs.ts";
import { entriesIn } from "../../../../../viber/skills/memory/scripts/lib/memory-prose.ts";
import { callEntry, commitAll, git, REPO, removeDir, tempDir, writeFiles, type Done } from "../../../../temp-repo.ts";

const ENTRY = "viber/skills/memory/scripts/memory.ts";
const ID = "r1";
const WORK = `.temp/viber/${ID}/memory`;
const LOG = ".claude/memory/log";
const RULES = ".claude/rules/viber";
const DEFS = ".claude/checks/defs";
const RUNNER = ".claude/checks/run.test.mts";
const TEMPLATE = fs.readFileSync(`${REPO}/viber/skills/setup/templates/run.test.mts`, "utf-8");
const SOURCE = "export const ttl = 60; // the gateway reuses tokens for the next user\n";
const QUOTE = "the gateway reuses tokens";

const two = (value: number): string => String(value).padStart(2, "0");
/** The local day `offset` days from today, as the script names it. */
function day(offset = 0): string {
  const at = new Date();
  at.setDate(at.getDate() + offset);
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}
const change = (n: number): string => `2026-${two(n)}-01-10-00-00_change-${n}`;

let dir = "";
afterEach(() => {
  if (dir === "") return;
  try {
    if (fs.existsSync(`${dir}/.git`)) {
      assert.equal(git(dir, "diff", "--cached", "--name-only"), "", "a call staged a file");
      assert.equal(git(dir, "log", "--format=%s"), "x\n", "a call committed");
    }
  } finally {
    removeDir(dir);
    dir = "";
  }
});

/** A repository with everything committed: the work directory ignored, one source file, and `files`. */
function repo(files: Record<string, string> = {}): void {
  dir = tempDir(true);
  writeFiles(dir, { ".gitignore": ".temp/\n", "src/a.ts": SOURCE, ...files });
  commitAll(dir);
}

const call = (...args: string[]): Done => callEntry(ENTRY, args, dir);
/** The stdout lines of a call that has to end well, the empty ones left out. */
function out(...args: string[]): string[] {
  const done = call(...args);
  assert.equal(done.status, 0, `${args.join(" ")}: ${done.stderr}${done.stdout}`);
  return done.stdout.split("\n").filter((line) => line !== "");
}
const start = (mode?: string): string[] => out("start", ID, ...(mode === undefined ? [] : [mode]));
const next = (): string[] => out("next", ID);
const answer = (...answers: string[]): string[] => out("answer", ID, ...answers);

const exists = (path: string): boolean => fs.existsSync(`${dir}/${path}`);
const text = (path: string): string | null => (exists(path) ? fs.readFileSync(`${dir}/${path}`, "utf-8") : null);
const put = (files: Record<string, string>): void => writeFiles(dir, files);
const status = (): string[] => git(dir, "status", "--porcelain", "-uall").split("\n").filter((line) => line !== "");

/** Every file of the repository but those of git and of `skip`, by path. */
function tree(...skip: string[]): Record<string, string> {
  const found: Record<string, string> = {};
  const walk = (rel: string): void => {
    for (const entry of fs.readdirSync(`${dir}/${rel}`, { withFileTypes: true })) {
      const path = rel === "" ? entry.name : `${rel}/${entry.name}`;
      if (path === ".git" || skip.includes(path)) continue;
      if (entry.isDirectory()) walk(path);
      else found[path] = fs.readFileSync(`${dir}/${path}`, "utf-8");
    }
  };
  walk("");
  return found;
}

const valuesOf = (lines: string[], label: string): string[] => lines.filter((line) => line.startsWith(`${label}: `)).map((line) => line.slice(label.length + 2));
const firstOf = (lines: string[], label: string): string => valuesOf(lines, label)[0] ?? "";

/** An agent a call has dispatched: the lines of its prompt and those of the brief they name. */
interface Sent {
  agent: string;
  prompt: string[];
  brief: string[];
}

/** The agents of an output that holds `AGENT:` lines alone. */
function agents(lines: string[]): Sent[] {
  return lines.map((line) => {
    assert.match(line, /^AGENT: viber:[a-z-]+ \| /);
    const [agent, ...prompt] = line.slice("AGENT: ".length).split(" | ");
    return { agent, prompt, brief: fs.readFileSync(firstOf(prompt, "brief"), "utf-8").split("\n").filter((each) => each !== "") };
  });
}

const modeOf = (sent: Sent): string => firstOf(sent.brief, "mode");
function ofMode(sent: Sent[], mode: string): Sent {
  const found = sent.find((each) => modeOf(each) === mode);
  assert.ok(found, `no ${mode} brief among ${sent.map(modeOf).join(", ")}`);
  return found;
}

/** Writes the note of an agent where its brief asks for it. */
const note = (sent: Sent, ...lines: string[]): void => fs.writeFileSync(firstOf(sent.brief, "note"), `${lines.join("\n")}\n`);

/** The number of the line of a brief under `label` that holds the field `needle`. */
function numberOf(sent: Sent, label: string, needle: string): number {
  const line = sent.brief.find((each) => each.startsWith(`${label}: `) && each.split(" | ").slice(1).includes(needle));
  assert.ok(line, `no ${label} line with ${needle} in\n${sent.brief.join("\n")}`);
  return Number(/^[a-z ]+: (\d+)/.exec(line)?.[1]);
}

interface Question {
  n: number;
  what: string;
  lines: string[];
  options: string[];
  recommended: string;
}

/** The ASK block of an output: the lines before the first question, and the questions, numbered from 1 in order. */
function asked(lines: string[]): { head: string[]; all: Question[] } {
  assert.equal(lines[0], "ASK", lines.join("\n"));
  const head: string[] = [];
  const all: Question[] = [];
  for (const line of lines.slice(1)) {
    const opened = /^## (\d+) \| (.+)$/.exec(line);
    const last = all.at(-1);
    if (opened !== null) all.push({ n: Number(opened[1]), what: opened[2], lines: [], options: [], recommended: "" });
    else if (last === undefined) head.push(line);
    else if (line.startsWith("options: ")) last.options = line.slice("options: ".length).split(", ");
    else if (line.startsWith("recommended: ")) last.recommended = line.slice("recommended: ".length);
    else last.lines.push(line);
  }
  assert.deepEqual(all.map((question) => question.n), all.map((_, at) => at + 1));
  for (const question of all) assert.ok(question.options.includes(question.recommended), `question ${question.n} recommends ${question.recommended}`);
  return { head, all };
}

/** The question whose lines hold `needle`. */
function questionWith(all: Question[], needle: string): Question {
  const found = all.find((question) => question.lines.some((line) => line.includes(needle)));
  assert.ok(found, `no question with ${needle}`);
  return found;
}

/** The items of a section of a report. */
function section(lines: string[], heading: string): string[] {
  assert.equal(lines[0], "REPORT", lines.join("\n"));
  const from = lines.indexOf(`## ${heading}`);
  if (from < 0) return [];
  const rest = lines.slice(from + 1);
  const to = rest.findIndex((line) => !line.startsWith("- "));
  return rest.slice(0, to < 0 ? undefined : to).map((line) => line.slice(2));
}

function base(): Base {
  const at = `${dir}/${LOG}`;
  return readLog(fs.existsSync(at) ? fs.readdirSync(at).sort().map((name) => ({ name, text: fs.readFileSync(`${at}/${name}`, "utf-8") })) : []);
}
/** The sentences of the entries the log holds, sorted. */
const left = (): string[] => base().entries.map((entry) => entry.sentence).sort();
const decisions = (): string[] => base().decisions.map(({ subject, kind, target, text: said, date }) => [subject, kind, target, said, date].join(" | ")).sort();
const decisionFiles = (): string[] => (exists(LOG) ? fs.readdirSync(`${dir}/${LOG}`).filter((name) => name.startsWith("decisions-")) : []);

interface Spec {
  class?: string;
  kind?: string;
  state?: string;
  path?: string;
  date?: string;
  build?: string;
  critical?: boolean;
}

/** An entry line of the change `n`, its sentence the tag a test tells it by. */
const row = (tag: string, n: number, spec: Spec = {}): string =>
  `- ${[spec.class ?? "stale-cache-entry", spec.kind ?? "trap", spec.path ?? "src/a.ts", spec.state ?? "open", tag, spec.build ?? `${change(n)}-P1`, spec.date ?? day(-10), ...(spec.critical ? ["critical"] : [])].join(" | ")}`;
/** The entries of a class seen in three changes, `<class> 1` to `<class> 3`. */
const thrice = (name: string, spec: Spec = {}): string[] => [1, 2, 3].map((n) => row(`${name} ${n}`, n, { class: name, ...spec }));
/** The log file of the entry lines among `rows`, and the decisions file of the decision lines among them. */
function logOf(rows: string[], name = "builds.md"): Record<string, string> {
  const held = rows.filter((line) => line.split(" | ").length === 5);
  const entries = rows.filter((line) => !held.includes(line));
  return { ...(entries.length === 0 ? {} : { [`${LOG}/${name}`]: `${entries.join("\n")}\n` }), ...(held.length === 0 ? {} : { [`${LOG}/decisions-2026-11-01-10-00-00.md`]: `${held.join("\n")}\n` }) };
}
const decided = (subject: string, kind: string, target: string, said: string, date: string): string => `- ${[subject, kind, target, said, date].join(" | ")}`;
const rule = (globs: string[], ...entries: string[]): string => `---\npaths:\n${globs.map((glob) => `  - "${glob}"\n`).join("")}---\n\n${entries.map((entry) => `- ${entry}\n`).join("")}`;
/** A sentence that may be an entry, told apart by `what`. */
const sentence = (what: string): string => `Never cache a ${what} token, since the gateway hands it to the next user.`;
/** A RULE or NOTE verdict that stands, with its evidence. */
const proposal = (n: number, said: string, where = "src/**/*.ts", label = "RULE", basis = "knowledge"): string[] => [`${label} | ${n} | ${basis} | ${where} | ${said}`, `EVIDENCE | ${n} | src/a.ts | ${QUOTE}`];

/** A check of src/ that catches each call of `word`. */
const checkOf = (word: string, known = "{}"): string => `export default {
  why: "it breaks the build",
  files: ["src/**/*.ts"],
  bad: [{ path: "src/bad.ts", text: "${word}()\\n" }],
  good: [{ path: "src/good.ts", text: "fine\\n" }],
  known: ${known},
  check: (file) => file.text.split("\\n").flatMap((line, at) => (line.includes("${word}(") ? [{ line: at + 1, message: "no ${word}" }] : [])),
};
`;
const LEGACY = { [RUNNER]: TEMPLATE, "src/a.ts": `legacy()\n${SOURCE}` };

describe("a bad call", () => {
  /** Exit 2, one `error: memory.sh:` line on stderr, nothing on stdout. */
  function refused(done: Done, why = /./): void {
    assert.equal(done.status, 2, done.stdout);
    assert.equal(done.stdout, "");
    assert.match(done.stderr, /^error: memory\.sh: [^\n]+\n$/);
    assert.match(done.stderr, why);
  }

  it("an unknown command, a bad id, an unknown mode or a word too many ends with exit 2 and writes nothing", () => {
    repo();
    for (const args of [[], ["frob", ID], ["start"], ["start", "a/b"], ["start", ".."], ["start", "a b"], ["start", ID, "sweep"], ["start", ID, "review"].slice(0, 2).concat("Clean"), ["start", ID, "clean", "more"], ["next"], ["next", "../x"]]) {
      refused(call(...args));
      assert.ok(!exists(".temp"), args.join(" "));
    }
  });

  it("next and answer with no run, with a damaged state or with a word too many end with exit 2", () => {
    repo();
    refused(call("next", ID), /start/);
    refused(call("answer", ID, "1=yes"), /start/);
    start();
    refused(call("next", ID, "more"));
    put({ [`${WORK}/state.json`]: "{ not json" });
    refused(call("next", ID), /start/);
    refused(call("answer", ID, "1=yes"));
  });

  it("outside a git repository every call ends with exit 2", () => {
    dir = tempDir();
    refused(call("start", ID));
    refused(call("start", ID, "init"));
    assert.deepEqual(fs.readdirSync(dir), []);
  });

  it("an answer to a run with no open question ends with exit 2", () => {
    repo({ ...logOf([row("a", 1, { kind: "minor" })]) });
    start("init");
    refused(call("answer", ID, "1=yes"), /no question/);
    const [bugs] = agents(start());
    refused(call("answer", ID, "1=yes"), /no question/);
    note(bugs, "FIXED | 1 | gone");
    assert.equal(next()[0], "REPORT");
    refused(call("answer", ID), /no question/);
  });

  it("an answer with an unknown number, an unknown value or one number twice changes nothing on disk, a good answer beside it neither", () => {
    repo({ ...logOf([row("a", 1, { kind: "minor", path: "src/a.ts" }), ...thrice("some-linter-class")]) });
    const sent = agents(start());
    note(ofMode(sent, "bugs"), "OPEN | 1 | src/a.ts:1 | still wrong");
    note(ofMode(sent, "classes"), "LINTER | 1 | no-console | console calls");
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => question.what), ["bug package", "linter rule"]);
    const before = tree();
    for (const answers of [["3=yes"], ["0=yes"], ["1=maybe"], ["1=yes", "1=no"], ["1=yes", "2=sure"], ["2=yes", "x"], ["1"], ["1=replace:1"], ["2=replace:1"], ["1=no", "2=no", "3=later"]]) {
      refused(call("answer", ID, ...answers), /answer/);
      assert.deepEqual(tree(), before, answers.join(" "));
    }
    refused(call("next", ID), /answer/);
    assert.deepEqual(tree(), before);
  });
});

describe("a run", () => {
  it("clears its work directory on start, writes its report there and prints it again on a further next", () => {
    repo({ ...logOf([row("a", 1)]) });
    put({ [`${WORK}/stray.md`]: "old\n", [`${WORK}/bugs-note.md`]: "FIXED | 1 | x\n" });
    const report = start();
    assert.equal(report[0], "REPORT");
    assert.ok(!exists(`${WORK}/stray.md`) && !exists(`${WORK}/bugs-note.md`));
    assert.deepEqual((text(`${WORK}/report.md`) ?? "").split("\n").filter((line) => line !== ""), report.slice(1));
    assert.deepEqual(next(), report);
    assert.deepEqual(next(), report);
    assert.deepEqual(left(), ["a"]);
  });

  it("from a subdirectory works on the whole repository", () => {
    repo({ "src/deep/b.ts": "x\n", ...logOf([row("a", 1, { kind: "minor" })]) });
    const done = callEntry(ENTRY, ["start", ID], `${dir}/src/deep`);
    assert.equal(done.status, 0, done.stderr);
    assert.ok(exists(`${WORK}/bugs-brief.md`) && !exists(`src/deep/${WORK}`));
    assert.equal(firstOf((text(`${WORK}/bugs-brief.md`) ?? "").split("\n"), "root"), dir);
  });
});

describe("init", () => {
  const ROOT = "# shop\n\nAn order service.\n\n- One test file: `npm test -- <file>`\n";

  it("with no root CLAUDE.md the analyst is told where to write its text, and next makes the file of it", () => {
    repo();
    const [sent, ...more] = agents(start("init"));
    assert.deepEqual([sent.agent, more.length], ["viber:memory-analyst", 0]);
    assert.deepEqual(sent.brief, ["mode: init", `root: ${dir}`, `out: ${dir}/${WORK}/root.md`, `note: ${dir}/${WORK}/init-note.md`]);
    assert.match(fs.readFileSync(firstOf(sent.prompt, "prompts"), "utf-8"), /^## Root CLAUDE\.md\n[^]*^### Contents$/m);
    assert.ok(!exists("CLAUDE.md"));
    put({ [`${WORK}/root.md`]: `\n${ROOT}\n\n` });
    const report = next();
    assert.deepEqual(report.slice(0, 2), ["REPORT", "# Memory init report"]);
    assert.equal(text("CLAUDE.md"), ROOT);
    assert.deepEqual(status(), ["?? CLAUDE.md"]);
  });

  it("the report is also written to the work directory", () => {
    repo();
    start("init");
    put({ [`${WORK}/root.md`]: ROOT });
    const report = next();
    assert.deepEqual((text(`${WORK}/report.md`) ?? "").split("\n").filter((line) => line !== ""), report.slice(1));
  });

  it("a further next prints the report of a written root again", () => {
    repo();
    start("init");
    put({ [`${WORK}/root.md`]: ROOT });
    const report = next();
    assert.deepEqual(next(), report);
    assert.equal(text("CLAUDE.md"), ROOT);
  });

  it("a root that appeared meanwhile is not overwritten, and no text of the agent makes no file", () => {
    repo();
    start("init");
    put({ [`${WORK}/root.md`]: ROOT, "CLAUDE.md": "# mine\n" });
    assert.match(next().join("\n"), /not written/);
    assert.equal(text("CLAUDE.md"), "# mine\n");
    fs.rmSync(`${dir}/CLAUDE.md`);
    start("init");
    assert.match(next().join("\n"), /not written/);
    put({ [`${WORK}/root.md`]: "  \n" });
    assert.match(next().join("\n"), /not written/);
    assert.ok(!exists("CLAUDE.md"));
  });

  it("a root that is there is never changed: the analyst is told to read it and its lines are printed as it wrote them", () => {
    repo({ "CLAUDE.md": "# mine\n" });
    const [sent] = agents(start("init"));
    assert.deepEqual(sent.brief, ["mode: init", `root: ${dir}`, `existing: ${dir}/CLAUDE.md`, `note: ${dir}/${WORK}/init-note.md`]);
    put({ [`${WORK}/root.md`]: ROOT });
    note(sent, "LINE | - One test file: `npm test -- <file>`", "Some other words.", "- LINE | - Lint: `npx eslint <file>`");
    const report = next();
    assert.deepEqual(report.slice(0, 3), ["REPORT", "# Memory init report", "CLAUDE.md is there and was not changed. Lines to paste into it yourself:"]);
    assert.deepEqual(report.slice(3), ["- One test file: `npm test -- <file>`", "- Lint: `npx eslint <file>`"]);
    assert.equal(text("CLAUDE.md"), "# mine\n");
    assert.deepEqual(status(), []);
    assert.deepEqual(next(), report);
  });

  it("a project whose memory is .claude/CLAUDE.md gets lines to paste into it and no root CLAUDE.md", () => {
    repo({ ".claude/CLAUDE.md": "# mine\n" });
    const [sent] = agents(start("init"));
    assert.equal(firstOf(sent.brief, "existing"), `${dir}/.claude/CLAUDE.md`);
    note(sent, "LINE | - Lint: `npx eslint <file>`");
    assert.deepEqual(next().slice(2), [".claude/CLAUDE.md is there and was not changed. Lines to paste into it yourself:", "- Lint: `npx eslint <file>`"]);
    assert.ok(!exists("CLAUDE.md"));
  });

  it("a line to paste that holds a `|` is printed character for character", () => {
    repo({ "CLAUDE.md": "# mine\n" });
    const [sent] = agents(start("init"));
    note(sent, 'LINE | - Find a caller: `grep -rnE "create|update" src`', "LINE | - Run one test: `npm test -- <file> 2>&1 |  tee log`");
    assert.deepEqual(next().slice(3), ['- Find a caller: `grep -rnE "create|update" src`', "- Run one test: `npm test -- <file> 2>&1 |  tee log`"]);
  });

  it("a root that lacks no command gives a report with nothing to paste", () => {
    repo({ "CLAUDE.md": "# mine\n" });
    start("init");
    const report = next();
    assert.equal(report.length, 3);
    assert.match(report[2], /nothing to paste/);
    assert.equal(text("CLAUDE.md"), "# mine\n");
  });
});

describe("check", () => {
  it("without the runner of the checks is refused with exit 3, names /viber:setup and writes nothing", () => {
    repo({ [`${DEFS}/old.mts`]: checkOf("old") });
    const done = call("start", ID, "check");
    assert.equal(done.status, 3);
    assert.match(done.stdout, /^REFUSED: [^\n]*\/viber:setup[^\n]*\n$/);
    assert.ok(!exists(".temp"));
    assert.deepEqual(status(), []);
  });

  it("sends one check-writer whose prompt has no request line and whose prompts hold the part on a request; a green run keeps its check, unstaged", () => {
    repo(LEGACY);
    const lines = start("check");
    const [sent, ...more] = agents(lines);
    assert.deepEqual([sent.agent, more.length], ["viber:check-writer", 0]);
    assert.deepEqual(sent.prompt.map((line) => line.split(": ")[0]), ["prompts", "brief"]);
    assert.ok(!lines[0].includes("request"));
    assert.match(fs.readFileSync(firstOf(sent.prompt, "prompts"), "utf-8"), /^## Request$/m);
    assert.deepEqual(sent.brief, [`root: ${dir}`, `runner: ${dir}/${RUNNER}`, `note: ${dir}/${WORK}/check-note.md`]);

    put({ [`${DEFS}/no-legacy.mts`]: checkOf("legacy", `{ "src/a.ts": 1 }`) });
    note(sent, "- added: no-legacy | known: 1");
    const report = next();
    assert.deepEqual(report, ["REPORT", "# Memory check report", "## Checks", "- added: no-legacy | known: 1"]);
    assert.deepEqual(status(), [`?? ${DEFS}/no-legacy.mts`]);
    assert.deepEqual(next(), report);
  });

  it("the report is also written to the work directory", () => {
    repo(LEGACY);
    start("check");
    const report = next();
    assert.deepEqual((text(`${WORK}/report.md`) ?? "").split("\n").filter((line) => line !== ""), report.slice(1));
  });

  it("a red run sends the writer back once with the runner's output, a second one puts every check and the runner back", () => {
    const mine = `// mine\n${checkOf("old")}`;
    repo({ ...LEGACY, [`${DEFS}/old.mts`]: checkOf("old") });
    put({ [`${DEFS}/old.mts`]: mine });
    const [sent] = agents(start("check"));
    put({ [`${DEFS}/no-legacy.mts`]: checkOf("legacy"), [`${DEFS}/old.mts`]: checkOf("older"), [RUNNER]: "" });
    note(sent, "added: no-legacy | known: 0", "corrected: old | known: 0");
    const back = next();
    assert.deepEqual(back, [`AGENT: viber:check-writer | prompts: ${firstOf(sent.prompt, "prompts")} | brief: ${firstOf(sent.prompt, "brief")} | red: ${dir}/${WORK}/checks-1.log`]);
    assert.match(text(`${WORK}/checks-1.log`) ?? "", /check no-legacy fails[^]*src\/a\.ts:1 no legacy/);
    assert.match(fs.readFileSync(firstOf(sent.prompt, "prompts"), "utf-8"), /^## Request$/m);
    assert.equal(text(RUNNER), TEMPLATE);
    assert.equal(text(`${DEFS}/no-legacy.mts`), checkOf("legacy"));

    const report = next();
    assert.equal(report[0], "REPORT");
    assert.equal(text(`${DEFS}/old.mts`), mine);
    assert.ok(!exists(`${DEFS}/no-legacy.mts`));
    const restored = section(report, "Restored checks");
    for (const item of ["failed: no-legacy", `put back: ${DEFS}/no-legacy.mts`, `put back: ${DEFS}/old.mts`]) assert.ok(restored.includes(item), `${item} in ${restored.join("; ")}`);
    assert.deepEqual(section(report, "Checks"), []);
    assert.deepEqual(status(), [` M ${DEFS}/old.mts`]);
    assert.deepEqual(next(), report);
  });

  it("a check that was red before the writer and is not its own does not make its run red", () => {
    repo({ ...LEGACY, [`${DEFS}/no-legacy.mts`]: checkOf("legacy") });
    const [sent] = agents(start("check"));
    put({ [`${DEFS}/no-other.mts`]: checkOf("other") });
    note(sent, "added: no-other | known: 0");
    assert.deepEqual(section(next(), "Checks"), ["added: no-other | known: 0"]);
    assert.ok(exists(`${DEFS}/no-other.mts`));
  });

  it("a check red before that the writer says it corrected is its own: still red, it is sent back", () => {
    repo({ ...LEGACY, [`${DEFS}/no-legacy.mts`]: checkOf("legacy") });
    const [sent] = agents(start("check"));
    note(sent, "corrected: no-legacy | known: 0");
    assert.match(next()[0], /^AGENT: viber:check-writer \| .* \| red: /);
  });

  it("a writer that left no note is named in the report", () => {
    repo(LEGACY);
    start("check");
    assert.deepEqual(section(next(), "Missing notes"), [`${WORK}/check-note.md`]);
  });
});

describe("the review, on start", () => {
  it("drops what a decision settled, old nits and dead decisions, deletes a log file left empty and keeps the decisions in one file", () => {
    const at = day(-20);
    repo({
      [`${DEFS}/some-check.mts`]: checkOf("some"),
      "src/CLAUDE.md": "- Never cache a session token.\n",
      "docs/CLAUDE.md": "- Mine.\n",
      ...logOf(
        [
          row("closed trap", 1, { class: "closed-for-good" }),
          row("closed open bug", 1, { class: "closed-for-good", kind: "minor" }),
          row("closed handed bug", 1, { class: "closed-for-good", kind: "nit", state: "handed" }),
          row("guarded before", 1, { class: "guarded-by-check", date: day(-21) }),
          row("guarded that day", 2, { class: "guarded-by-check", date: at }),
          row("guarded after", 3, { class: "guarded-by-check", date: day(-19) }),
          row("guarded open bug", 1, { class: "guarded-by-check", kind: "critical", date: day(-30) }),
          row("prose before", 1, { class: "entry-holds-it", kind: "cause", state: "fixed", date: at }),
          row("linter before", 1, { class: "linter-rule-given", date: day(-40) }),
          row("dead check entry", 1, { class: "gone-check-class", date: day(-30) }),
          row("dead prose entry", 1, { class: "gone-entry-class", date: day(-30) }),
          row("refused entry", 1, { class: "check-was-refused", date: day(-30) }),
        ],
        "one.md",
      ),
      ...logOf([row("only settled", 2, { class: "closed-for-good" }), row("settled fixed bug", 2, { class: "closed-for-good", kind: "critical", state: "fixed" })], "two.md"),
      ...logOf([row("old nit", 4, { class: "old-nit-class", kind: "nit", date: day(-181) }), row("limit nit", 5, { class: "limit-nit-class", kind: "nit", date: day(-180) }), row("old minor", 6, { class: "old-minor-class", kind: "minor", date: day(-400) }), row("old handed nit", 7, { class: "old-handed-nit", kind: "nit", state: "handed", date: day(-400) })], "nits.md"),
      [`${LOG}/decisions-2026-11-01-10-00-00.md`]: `${[
        decided("closed-for-good", "rejected", "-", "-", at),
        decided("guarded-by-check", "check", "some-check", "-", at),
        decided("entry-holds-it", "prose", "src/CLAUDE.md", "Never cache a session token.", at),
        decided("gone-check-class", "check", "gone-check", "-", at),
      ].join("\n")}\n`,
      [`${LOG}/decisions-2026-11-02-10-00-00.md`]: `${[
        decided("linter-rule-given", "linter", "no-console", "-", at),
        decided("gone-entry-class", "prose", "src/CLAUDE.md", "A sentence that is gone.", at),
        decided("check-was-refused", "uncheckable", "-", "no pattern", at),
        decided("docs/CLAUDE.md", "own", "-", "-", at),
        decided("lib/CLAUDE.md", "own", "-", "-", at),
      ].join("\n")}\n`,
    });
    start();
    assert.deepEqual(left(), ["closed handed bug", "closed open bug", "dead check entry", "dead prose entry", "guarded after", "guarded open bug", "limit nit", "old handed nit", "old minor", "refused entry"]);
    assert.ok(!exists(`${LOG}/two.md`) && exists(`${LOG}/one.md`) && exists(`${LOG}/nits.md`));
    assert.deepEqual(decisions(), [
      decided("check-was-refused", "uncheckable", "-", "no pattern", at),
      decided("closed-for-good", "rejected", "-", "-", at),
      decided("docs/CLAUDE.md", "own", "-", "-", at),
      decided("entry-holds-it", "prose", "src/CLAUDE.md", "Never cache a session token.", at),
      decided("guarded-by-check", "check", "some-check", "-", at),
      decided("linter-rule-given", "linter", "no-console", "-", at),
    ].map((line) => line.slice(2)).sort());
    const files = decisionFiles();
    assert.equal(files.length, 1);
    assert.match(files[0], new RegExp(`^decisions-${day()}-\\d\\d-\\d\\d-\\d\\d\\.md$`));

    asked(next());
    const report = answer();
    assert.deepEqual(section(report, "Log"), ["removed, settled by a decision: 7", "removed, nits of one change older than 180 days: 1"]);
  });

  it("leaves a decisions file that says the same as it is, and makes none for a log with no decision", () => {
    repo({ ...logOf([row("a", 1)]) });
    start();
    assert.deepEqual(decisionFiles(), []);
    const file = `${LOG}/decisions-2026-11-01-10-00-00.md`;
    const held = `${[decided("closed-for-good", "rejected", "-", "-", day(-3)), decided("some-linter-class", "linter", "no-console", "-", day(-3)), decided("src/a.ts", "own", "-", "-", day(-3))].join("\n")}\n`;
    put({ [file]: held });
    const written = fs.statSync(`${dir}/${file}`).mtimeMs;
    start();
    assert.deepEqual(decisionFiles(), ["decisions-2026-11-01-10-00-00.md"]);
    assert.equal(text(file), held);
    assert.equal(fs.statSync(`${dir}/${file}`).mtimeMs, written);
  });
});

describe("the briefs of the review", () => {
  it("bugs: the open defects no unbuilt phase of their change lists, the handed first, then the gravest, each with its outcome", () => {
    const phases = (second: string): string => `# Phases\n\n### P1 - First (built)\n\n- done\n\n### P2 - Second${second}\n\n- Minor | src/a.ts:3 | the total is wrong | from P1\n- important | src/a.ts:9 | a lost order | from P1\n`;
    const fenced = "# Phases\n\n### P1 - First (built)\n\n### P2 - Second\n\n```\n- test | src/a.ts fails | from P1\n```\n";
    const old = `# Phases\n\n### P1 - First (built)\n\n### P2 - Second\n\n- Nit | src/a.ts:1 | a name | from ${change(3)}\n`;
    repo({
      [`docs/specs/2026/${change(1)}/phases.md`]: phases(""),
      [`docs/specs/2026/${change(1)}/P1/outcome.md`]: "x\n",
      [`docs/specs/2026/${change(2)}/phases.md`]: phases(" (built)"),
      [`docs/specs/2026/${change(2)}/P1/outcome.md`]: "x\n",
      [`docs/specs/2026/${change(3)}/outcome.md`]: "x\n",
      [`docs/specs/2026/${change(3)}/phases.md`]: old,
      [`docs/specs/${change(4)}/P2-2/outcome.md`]: "x\n",
      [`docs/specs/2026/${change(6)}/phases.md`]: fenced,
      ...logOf([
        row("planned", 1, { class: "bug-class-a", kind: "minor" }),
        row("planned critical", 1, { class: "bug-class-b", kind: "critical" }),
        row("planned in no line", 1, { class: "bug-class-k", kind: "nit" }),
        row("of another file", 1, { class: "bug-class-l", kind: "minor", path: "src/b.ts" }),
        row("old code", 1, { class: "bug-class-c", kind: "pre-existing" }),
        row("built meanwhile", 2, { class: "bug-class-d", kind: "minor" }),
        row("old layout planned", 3, { class: "bug-class-e", kind: "nit", build: change(3) }),
        row("handed one", 4, { class: "bug-class-f", kind: "nit", state: "handed", build: `${change(4)}-P2-2` }),
        row("gravest", 5, { class: "bug-class-g", kind: "critical", path: "-" }),
        row("fixed one", 5, { class: "bug-class-h", kind: "critical", state: "fixed" }),
        row("a trap", 5, { class: "bug-class-i" }),
        row("in a code block", 6, { class: "bug-class-j", kind: "test" }),
      ]),
    });
    const sent = agents(start());
    assert.ok(sent.every((each) => each.agent === "viber:memory-analyst"));
    const bugs = ofMode(sent, "bugs");
    assert.match(fs.readFileSync(firstOf(bugs.prompt, "prompts"), "utf-8"), /^## Bugs\n/);
    assert.deepEqual(bugs.brief, [
      "mode: bugs",
      `root: ${dir}`,
      `note: ${dir}/${WORK}/bugs-note.md`,
      `bug: 1 | nit | src/a.ts | handed one | docs/specs/${change(4)}/P2-2/outcome.md`,
      "bug: 2 | critical | - | gravest | -",
      "bug: 3 | test | src/a.ts | in a code block | -",
      `bug: 4 | minor | src/a.ts | built meanwhile | docs/specs/2026/${change(2)}/P1/outcome.md`,
      `bug: 5 | minor | src/b.ts | of another file | docs/specs/2026/${change(1)}/P1/outcome.md`,
      `bug: 6 | pre-existing | src/a.ts | old code | docs/specs/2026/${change(1)}/P1/outcome.md`,
      `bug: 7 | nit | src/a.ts | planned in no line | docs/specs/2026/${change(1)}/P1/outcome.md`,
    ]);
    const report = next();
    assert.ok(section(report, "Waiting").includes("open findings a phase of their change fixes first: 3"), report.join("\n"));
    assert.equal(left().length, 12);
  });

  it("at most 30 bugs and 10 classes are judged in one run, the report counts the rest", () => {
    const letters = "abcdefghijk".split("");
    repo({ ...logOf([...Array.from({ length: 31 }, (_, at) => row(`bug ${at + 1}`, 1, { class: "many-open-bugs", kind: "minor" })), ...letters.flatMap((letter) => thrice(`recurring-class-${letter}`))]) });
    const sent = agents(start());
    assert.deepEqual(valuesOf(ofMode(sent, "bugs").brief, "bug").map((line) => line.split(" | ")[0]), Array.from({ length: 30 }, (_, at) => String(at + 1)));
    const classes = ofMode(sent, "classes");
    assert.equal(valuesOf(classes.brief, "class").length, 10);
    assert.equal(valuesOf(classes.brief, "entry").length, 30);
    assert.equal(firstOf(classes.brief, "checks"), "off");
    assert.equal(valuesOf(ofMode(sent, "names").brief, "name").length, 12);
    const waiting = section(next(), "Waiting");
    for (const item of ["open findings not looked at in this run: 1", "classes seen in fewer than 3 changes: 1", "classes past what one run judges: 1"]) assert.ok(waiting.includes(item), `${item} in ${waiting.join("; ")}`);
    assert.equal(left().length, 64);
  });

  it("classes: those of three changes, with a critical mark or back after a linter rule, the gravest first, none a decision settled; names: those no decision holds", () => {
    const at = day(-20);
    repo({
      [RUNNER]: TEMPLATE,
      [`${DEFS}/some-check.mts`]: checkOf("some"),
      [`docs/specs/2026/${change(1)}/P1/outcome.md`]: "x\n",
      ...logOf([
        ...thrice("closed-for-good", { date: day(-5) }),
        ...thrice("guarded-by-check", { date: day(-25) }),
        row("linter back", 1, { class: "linter-back-class", date: day(-5) }),
        row("linter before", 2, { class: "linter-back-class", date: day(-25) }),
        ...thrice("refused-check-class"),
        row("waiting 1", 1, { class: "waiting-class-here" }),
        row("waiting 2", 2, { class: "waiting-class-here" }),
        row("an instruction", 3, { class: "waiting-class-here", kind: "instruction", path: "src/CLAUDE.md" }),
        ...thrice("graver-cause-class", { kind: "cause", state: "fixed", path: "src/b.ts" }),
        row("marked", 1, { class: "critical-trap-class", critical: true }),
        decided("closed-for-good", "rejected", "-", "-", at),
        decided("guarded-by-check", "check", "some-check", "-", at),
        decided("linter-back-class", "linter", "no-console", "-", at),
        decided("refused-check-class", "uncheckable", "-", "the text does not show it", at),
      ]),
    });
    const sent = agents(start());
    const classes = ofMode(sent, "classes");
    assert.match(fs.readFileSync(firstOf(classes.prompt, "prompts"), "utf-8"), /^## Classes\n[^]*^## The sentence of an entry$/m);
    assert.deepEqual(classes.brief, [
      "mode: classes",
      `root: ${dir}`,
      `note: ${dir}/${WORK}/classes-note.md`,
      "checks: on",
      "class: 1 | critical-trap-class | 1 changes",
      `entry: 1 | trap | open | src/a.ts | marked | docs/specs/2026/${change(1)}/P1/outcome.md | critical`,
      "class: 2 | graver-cause-class | 3 changes",
      `entry: 2 | cause | fixed | src/b.ts | graver-cause-class 1 | docs/specs/2026/${change(1)}/P1/outcome.md`,
      "entry: 2 | cause | fixed | src/b.ts | graver-cause-class 2 | -",
      "entry: 2 | cause | fixed | src/b.ts | graver-cause-class 3 | -",
      "class: 3 | refused-check-class | 3 changes",
      `entry: 3 | trap | open | src/a.ts | refused-check-class 1 | docs/specs/2026/${change(1)}/P1/outcome.md`,
      "entry: 3 | trap | open | src/a.ts | refused-check-class 2 | -",
      "entry: 3 | trap | open | src/a.ts | refused-check-class 3 | -",
      "check refused: 3 | the text does not show it",
      "class: 4 | linter-back-class | 1 changes",
      `entry: 4 | trap | open | src/a.ts | linter back | docs/specs/2026/${change(1)}/P1/outcome.md`,
      "linter proposed: 4 | no-console",
    ]);
    const names = ofMode(sent, "names");
    assert.deepEqual(names.brief.slice(0, 3), ["mode: names", `root: ${dir}`, `note: ${dir}/${WORK}/names-note.md`]);
    assert.deepEqual(valuesOf(names.brief, "name").map((line) => line.split(" | ")[0]).sort(), ["critical-trap-class", "graver-cause-class", "waiting-class-here"]);
    assert.deepEqual(left().filter((tag) => /^(closed-for-good|guarded-by-check|linter before)/.test(tag)), []);
  });

  it("names: no brief for one class alone", () => {
    repo({ ...logOf([row("a", 1), row("b", 2), row("c", 1, { class: "closed-for-good", kind: "minor" }), decided("closed-for-good", "rejected", "-", "-", day(-1))]) });
    assert.deepEqual(agents(start()).map(modeOf), ["bugs"]);
  });

  it("entries: every entry of a rule of viber/, of a CLAUDE.md below the root and of a CLAUDE.<topic>.md that did not differ from HEAD, and each reported instruction", () => {
    repo({
      "src/api/x.ts": "x\n",
      [`${RULES}/git-calls.md`]: rule(["src/**"], "Entry one.", "Entry two."),
      [`${RULES}/check-old.md`]: "Entry of a check that is gone.\n",
      [`${RULES}/check-kept.md`]: "Entry of a check that is there.\n",
      [`${DEFS}/kept.mts`]: checkOf("kept"),
      [`${RULES}/changed.md`]: rule(["src/**"], "Changed rule entry."),
      [`${RULES}/deep/inner.md`]: "- Nested rule entry.\n",
      ".claude/rules/team.md": "- Team entry.\n",
      ".claude/CLAUDE.md": "- Project entry.\n",
      "src/CLAUDE.md": "# src\n\nEntry three spans\ntwo lines.\n\n```sh\nnot an entry\n```\n",
      "src/api/CLAUDE.testing.md": "- Entry four.\n",
      "src/CLAUDE.local.md": "- Local entry.\n",
      "CLAUDE.md": "- Root entry.\n",
      "CLAUDE.api.md": "- Root topic entry.\n",
      "CLAUDE.local.md": "- Root local entry.\n",
      "lib/CLAUDE.md": "- Own entry.\n",
      "docs/CLAUDE.md": "- Dirty entry.\n",
      [`docs/specs/2026/${change(2)}/P1/outcome.md`]: "x\n",
      ...logOf([row("the build found no Makefile", 1, { kind: "instruction", path: "CLAUDE.md" }), row("the hooks run in another order", 2, { kind: "instruction", path: "src/CLAUDE.md" }), decided("lib/CLAUDE.md", "own", "-", "-", day(-3))]),
    });
    put({ "docs/CLAUDE.md": "- Dirty entry.\n- And one more.\n", [`${RULES}/untracked.md`]: "- Untracked entry.\n", [`${RULES}/changed.md`]: rule(["src/**"], "Changed rule entry, reworded.") });
    const sent = agents(start());
    assert.deepEqual(sent.map(modeOf), ["entries"]);
    assert.match(fs.readFileSync(firstOf(sent[0].prompt, "prompts"), "utf-8"), /^## Entries\n/);
    assert.deepEqual(sent[0].brief.slice(0, 3), ["mode: entries", `root: ${dir}`, `note: ${dir}/${WORK}/entries-note.md`]);
    assert.deepEqual(valuesOf(sent[0].brief, "entry").map((line) => line.slice(line.indexOf(" | ") + 3)).sort(), [
      `${RULES}/check-old.md | Entry of a check that is gone.`,
      `${RULES}/git-calls.md | Entry one.`,
      `${RULES}/git-calls.md | Entry two.`,
      "CLAUDE.api.md | Root topic entry.",
      "src/CLAUDE.md | Entry three spans two lines.",
      "src/api/CLAUDE.testing.md | Entry four.",
    ]);
    assert.deepEqual(sent[0].brief.slice(3).map((line) => line.split(" | ")[0]), ["entry: 1", "entry: 2", "entry: 3", "entry: 4", "entry: 5", "entry: 6", "instruction: 7", "instruction: 8"]);
    assert.deepEqual(sent[0].brief.slice(9), ["instruction: 7 | CLAUDE.md | the build found no Makefile | -", `instruction: 8 | src/CLAUDE.md | the hooks run in another order | docs/specs/2026/${change(2)}/P1/outcome.md`]);
    const report = next();
    assert.deepEqual(section(report, "Entries"), ["10 of 20"]);
    assert.deepEqual(section(report, "Not shown").sort(), [`${RULES}/changed.md`, `${RULES}/untracked.md`, "docs/CLAUDE.md"].map((file) => `${file} has uncommitted changes: its entries were not looked at`));
  });

  it("entries: with more than 20 in the repository only those of the files an instruction names are audited", () => {
    const many = Array.from({ length: 15 }, (_, at) => `Rule entry ${at + 1}.`);
    const few = Array.from({ length: 6 }, (_, at) => `Note entry ${at + 1}.`);
    repo({ [`${RULES}/many.md`]: rule(["src/**"], ...many), "src/CLAUDE.md": few.map((entry) => `- ${entry}\n`).join("") });
    const report = start();
    assert.deepEqual(section(report, "Entries"), ["21 of 20: over the limit, run /viber:memory clean"]);
    put(logOf([row("the hooks run in another order", 1, { kind: "instruction", path: "src/CLAUDE.md" })]));
    const sent = agents(start());
    assert.deepEqual(sent.map(modeOf), ["entries"]);
    assert.deepEqual(sent[0].brief.slice(3), [...few.map((entry, at) => `entry: ${at + 1} | src/CLAUDE.md | ${entry}`), "instruction: 7 | src/CLAUDE.md | the hooks run in another order | -"]);
  });
});

describe("the bugs of the review", () => {
  const BUGS = [
    row("gone bug", 1, { class: "missing-null-check", kind: "critical", path: "src/billing/gone.ts" }),
    row("total is wrong", 1, { class: "wrong-total-sum", kind: "minor", path: "src/billing/total.ts" }),
    row("rounding is off", 2, { class: "wrong-total-sum", kind: "minor", path: "src/api/round.ts" }),
    row("stale readme", 2, { class: "stale-docs-text", kind: "nit", path: "README.md" }),
    row("other area", 2, { class: "stale-docs-text", kind: "nit", path: "lib/x.ts" }),
    row("nobody looked", 2, { class: "stale-docs-text", kind: "nit", path: "src/c.ts" }),
    row("both ways", 2, { class: "wrong-total-sum", kind: "minor", path: "src/billing/both.ts" }),
  ];
  /** Starts a run and answers its bugs brief: `gone bug` fixed, `nobody looked` unanswered, `both ways` fixed and open, the others open. */
  function judged(): Question[] {
    const bugs = ofMode(agents(start()), "bugs");
    const line = (verdict: string, tag: string, said: string): string[] => (valuesOf(bugs.brief, "bug").some((each) => each.split(" | ").includes(tag)) ? [`${verdict} | ${numberOf(bugs, "bug", tag)} | ${said}`] : []);
    note(
      bugs,
      ...line("FIXED", "gone bug", "the file is gone"),
      ...line("- OPEN", "total is wrong", "src/billing/total.ts:12 | the sum skips the tax \r"),
      ...line("OPEN", "rounding is off", "src/api/round.ts:3 | it rounds down"),
      ...line("OPEN", "stale readme", "README.md:1 | it names a removed flag"),
      ...line("OPEN", "other area", "lib/x.ts:1 | still there"),
      ...line("OPEN", "both ways", "src/billing/both.ts:1 | still there"),
      ...line("FIXED", "both ways", "a test covers it"),
      "OPEN | 99 | x:1 | no such bug",
    );
    return asked(next()).all;
  }

  it("a bug found fixed leaves the log, one answered both ways counts as not answered; those found open of one area are offered as a package, which yes writes and hands over", () => {
    repo({ [`docs/specs/2026/${change(1)}/P1/outcome.md`]: "x\n", ...logOf(BUGS) });
    const all = judged();
    assert.deepEqual(left(), ["both ways", "nobody looked", "other area", "rounding is off", "stale readme", "total is wrong"]);
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["bug package", "yes,no,later", "yes"]]);
    assert.equal(all[0].lines[0], "area: src");
    assert.deepEqual(all[0].lines.filter((line) => line.startsWith("bug: ")).sort(), ["bug: minor | src/api/round.ts | rounding is off | now: src/api/round.ts:3 - it rounds down", "bug: minor | src/billing/total.ts | total is wrong | now: src/billing/total.ts:12 - the sum skips the tax"]);

    const report = answer("1=yes");
    assert.equal(report[0], "REPORT");
    const packages = fs.readdirSync(`${dir}/.temp/viber/memory`);
    assert.equal(packages.length, 1);
    assert.match(packages[0], new RegExp(`^bugs-${day()}-\\d\\d-\\d\\d-\\d\\d\\.md$`));
    const path = `.temp/viber/memory/${packages[0]}`;
    assert.equal(report.at(-1), `/viber:intent "${path}"`);
    assert.deepEqual(section(report, "Bug package"), [`2 bugs: ${path}`]);
    assert.ok(section(report, "Log").includes("removed, fixed in the code: 1"));
    assert.ok(section(report, "Waiting").includes("open findings outside this run's package: 2"));
    const written = text(path) ?? "";
    assert.match(written, /^# Bug package\n/);
    for (const part of [/^## [12] \| minor \| src\/billing\/total\.ts\n\ntotal is wrong\nNow: src\/billing\/total\.ts:12 - the sum skips the tax\n/m, new RegExp(`^From: ${change(1)}-P1 \\| docs/specs/2026/${change(1)}/P1/outcome\\.md \\| class wrong-total-sum$`, "m"), /^## [12] \| minor \| src\/api\/round\.ts\n\nrounding is off\n/m, new RegExp(`^From: ${change(2)}-P1 \\| - \\| class wrong-total-sum$`, "m")]) assert.match(written, part);
    assert.doesNotMatch(written, /stale readme|other area|gone bug|nobody looked|both ways/);
    assert.deepEqual(base().entries.map((entry) => `${entry.sentence}: ${entry.state}`).sort(), ["both ways: open", "nobody looked: open", "other area: open", "rounding is off: handed", "stale readme: open", "total is wrong: handed"]);
    assert.deepEqual(decisions(), []);

    const bugs = ofMode(agents(start()), "bugs");
    assert.deepEqual(valuesOf(bugs.brief, "bug").slice(0, 2).map((line) => line.split(" | ")[3]).sort(), ["rounding is off", "total is wrong"]);
    note(bugs, `FIXED | ${numberOf(bugs, "bug", "total is wrong")} | a test covers it`, `OPEN | ${numberOf(bugs, "bug", "rounding is off")} | src/api/round.ts:3 | it rounds down`);
    const again = asked(next()).all;
    assert.deepEqual(again[0].lines.filter((line) => line.startsWith("bug: ")), ["bug: minor | src/api/round.ts | rounding is off | now: src/api/round.ts:3 - it rounds down | handed over before"]);
    assert.deepEqual(left(), ["both ways", "nobody looked", "other area", "rounding is off", "stale readme"]);
  });

  it("no answer and later write nothing; no drops the bugs of the package from the log", () => {
    repo(logOf(BUGS));
    judged();
    const before = tree(".temp");
    assert.equal(answer()[0], "REPORT");
    assert.deepEqual(tree(".temp"), before);
    assert.ok(!exists(".temp/viber/memory"));
    judged();
    assert.equal(answer("1=later")[0], "REPORT");
    assert.deepEqual(tree(".temp"), before);

    judged();
    const report = answer("1=no");
    assert.deepEqual(left(), ["both ways", "nobody looked", "other area", "stale readme"]);
    assert.ok(section(report, "Log").includes("dropped on your word, not to be fixed: 2"));
    assert.ok(!report.some((line) => line.includes("/viber:intent")));
    assert.ok(!exists(".temp/viber/memory"));
  });

  it("a package holds at most 10 bugs, none of the root or without a path beside those of a directory", () => {
    repo(logOf([...Array.from({ length: 12 }, (_, at) => row(`deep ${at + 1}`, 1, { kind: "nit", state: "handed", path: `src/deep/f${at + 1}.ts` })), row("root file", 1, { kind: "critical", path: "README.md" }), row("no path", 1, { kind: "critical", path: "-" })]));
    const bugs = ofMode(agents(start()), "bugs");
    note(bugs, ...valuesOf(bugs.brief, "bug").map((line) => `OPEN | ${line.split(" | ")[0]} | x:1 | still wrong`));
    const [question] = asked(next()).all;
    const listed = question.lines.filter((line) => line.startsWith("bug: "));
    assert.equal(listed.length, 10);
    assert.ok(listed.every((line) => line.startsWith("bug: nit | src/deep/") && line.endsWith(" | handed over before")), listed.join("\n"));
    assert.ok(section(answer(), "Waiting").includes("open findings outside this run's package: 4"));
  });
});

describe("the verdicts on the classes", () => {
  const KNOWN = "An entry that says it already, since it was written before.";
  /** Starts a run over `classes`, each seen in three changes, and returns the classes brief. */
  function briefed(files: Record<string, string>, classes: string[], more: string[] = []): Sent {
    repo({ ...files, ...logOf([...classes.flatMap((name) => thrice(name)), ...more]) });
    return ofMode(agents(start()), "classes");
  }
  const backOf = (): Map<number, string> => new Map((text(`${WORK}/classes-back.md`) ?? "").split("\n").filter((line) => line !== "").map((line) => [Number(line.split(" | ")[0]), line.slice(line.indexOf(" | ") + 3)]));

  it("a RULE or NOTE whose sentence, place or evidence cannot stand goes back once with its number and the reason, then is dropped and named", () => {
    const off: Array<[string, (n: number) => string[], RegExp]> = [
      ["code-char-class", (n) => proposal(n, "Never call the gateway twice; it reuses tokens."), /^RULE: code characters[^;]*$/],
      ["names-path-class", (n) => proposal(n, "Never edit src/a.ts by hand, since the gateway reuses tokens."), /^RULE: it names the path src\/a\.ts$/],
      ["names-file-class", (n) => proposal(n, "Never edit known.md by hand, since the gateway reuses tokens."), /^RULE: it names the file known\.md$/],
      ["too-long-class", (n) => proposal(n, `Never cache a token, since ${"the gateway reuses it and ".repeat(8)}so on.`), /^RULE: it has \d+ bytes[^;]*$/],
      ["names-identifier-class", (n) => proposal(n, "Never call parseInput twice, since the gateway reuses tokens."), /^RULE: it names parseInput[^;]*$/],
      ["said-before-class", (n) => proposal(n, KNOWN), /^RULE: an entry already says it$/],
      ["no-file-glob-class", (n) => proposal(n, sentence("first"), "src/**/*.ts, nowhere/**"), /^RULE: each glob has to match a tracked file$/],
      ["empty-dir-class", (n) => proposal(n, sentence("second"), "nowhere", "NOTE"), /^NOTE: the directory has to hold tracked files and cannot be the root or \.claude$/],
      ["root-dir-class", (n) => proposal(n, sentence("third"), ".", "NOTE"), /^NOTE: the directory has to hold tracked files and cannot be the root or \.claude$/],
      ["false-quote-class", (n) => [proposal(n, sentence("fourth"))[0], `EVIDENCE | ${n} | src/a.ts | the gateway never reuses tokens`], /^RULE: the EVIDENCE line[^;]*$/],
    ];
    const classes = briefed({ [`${RULES}/known.md`]: rule(["src/**"], KNOWN), "src/b.ts": "export function parseInput(): void {}\n" }, off.map(([name]) => name));
    const n = (name: string): number => numberOf(classes, "class", name);
    note(classes, ...off.flatMap(([name, lines]) => lines(n(name))));
    const before = tree(".temp");

    const lines = next();
    assert.deepEqual(lines, [`AGENT: viber:memory-analyst | prompts: ${firstOf(classes.prompt, "prompts")} | brief: ${firstOf(classes.prompt, "brief")} | back: ${dir}/${WORK}/classes-back.md`]);
    assert.match(fs.readFileSync(firstOf(classes.prompt, "prompts"), "utf-8"), /^## Classes\n[^]*^## Back$/m);
    assert.deepEqual(agents(lines)[0].brief, classes.brief);
    const back = backOf();
    assert.equal(back.size, off.length);
    for (const [name, , why] of off) assert.match(back.get(n(name)) ?? "", why, name);

    const report = next();
    const hidden = section(report, "Not shown");
    assert.equal(hidden.length, off.length);
    for (const [name] of off) assert.ok(hidden.some((line) => line.startsWith(`${name}: `)), name);
    assert.deepEqual(tree(".temp"), before);
  });

  it("a verdict off the rules on its basis, its evidence or a refused check goes back once; one corrected then stands, one that stood is not sent back", () => {
    const at = day(-20);
    const classes = briefed(
      {},
      ["convention-free-class", "refused-check-class", "refused-rule-class", "odd-basis-class", "no-evidence-class", "fine-rule-class", "empty-check-class", "no-rule-linter", "no-reason-reject"],
      [
        row("marked", 1, { class: "critical-once-class", critical: true }),
        decided("refused-check-class", "uncheckable", "-", "no pattern", at),
        decided("refused-rule-class", "uncheckable", "-", "no pattern", at),
        decided("critical-once-class", "uncheckable", "-", "no pattern", at),
      ],
    );
    const n = (name: string): number => numberOf(classes, "class", name);
    const fine = proposal(n("fine-rule-class"), sentence("fine"));
    const others = [
      ...proposal(n("convention-free-class"), sentence("first"), "src/**/*.ts", "RULE", "convention"),
      ...proposal(n("critical-once-class"), sentence("second"), "src", "NOTE", "convention"),
      `CHECK | ${n("refused-check-class")} | Catch each second call of the gateway.`,
      ...proposal(n("refused-rule-class"), sentence("third"), "src/**/*.ts", "RULE", "convention"),
      ...proposal(n("odd-basis-class"), sentence("fourth"), "src/**/*.ts", "RULE", "habit"),
      `CHECK | ${n("empty-check-class")} | `,
      `LINTER | ${n("no-rule-linter")}`,
      `REJECT | ${n("no-reason-reject")}`,
    ];
    note(classes, ...fine, ...others, proposal(n("no-evidence-class"), sentence("fifth"))[0]);
    assert.equal(agents(next()).length, 1);
    const back = backOf();
    for (const [name, why] of [
      ["convention-free-class", /^RULE: a convention[^;]*$/],
      ["critical-once-class", /^NOTE: below 3 changes[^;]*$/],
      ["refused-check-class", /^CHECK: a check of this class was refused[^;]*$/],
      ["odd-basis-class", /^RULE: the basis is knowledge or convention$/],
      ["no-evidence-class", /^RULE: the EVIDENCE line[^;]*$/],
      ["empty-check-class", /^CHECK: /],
      ["no-rule-linter", /^LINTER: /],
      ["no-reason-reject", /^REJECT: /],
    ] as Array<[string, RegExp]>)
      assert.match(back.get(n(name)) ?? "", why, name);
    assert.equal(back.size, 8, [...back].join("\n"));

    note(classes, ...fine, ...others, ...proposal(n("no-evidence-class"), sentence("fifth")));
    const refuters = agents(next());
    assert.ok(refuters.every((each) => each.agent === "viber:memory-refuter"));
    assert.deepEqual(refuters.map((each) => firstOf(each.brief, "sentence")).sort(), [sentence("fifth"), sentence("fine"), sentence("third")].sort());
    assert.deepEqual(refuters.map((each) => firstOf(each.brief, "basis")).sort(), ["convention", "knowledge", "knowledge"]);

    const report = next();
    const hidden = section(report, "Not shown");
    for (const name of ["convention-free-class", "critical-once-class", "refused-check-class", "odd-basis-class", "empty-check-class", "no-rule-linter", "no-reason-reject"]) assert.ok(hidden.some((line) => line.startsWith(`${name}: `)), name);
    assert.ok(hidden.includes("proposed entries nobody verified, back in the next run: 3"), hidden.join("\n"));
    assert.ok(!hidden.some((line) => /^(fine-rule-class|no-evidence-class|refused-rule-class): /.test(line)));
  });

  it("a RULE or NOTE that would change a file with uncommitted changes is not proposed", () => {
    const classes = briefed({ [`${RULES}/known.md`]: rule(["lib/**"], KNOWN), "lib/x.ts": "x\n", "lib/CLAUDE.md": "- One.\n", "docs/a.txt": "x\n" }, ["dirty-rule-class", "dirty-note-class", "new-note-class"]);
    put({ [`${RULES}/known.md`]: rule(["lib/**"], KNOWN, "Added by hand."), "lib/CLAUDE.md": "- One, reworded.\n", "docs/CLAUDE.md": "- Not committed yet.\n" });
    assert.equal(ofMode(agents(start()), "classes").brief.length, classes.brief.length);
    const n = (name: string): number => numberOf(classes, "class", name);
    note(classes, ...proposal(n("dirty-rule-class"), sentence("first"), "lib/**"), ...proposal(n("dirty-note-class"), sentence("second"), "lib", "NOTE"), ...proposal(n("new-note-class"), sentence("third"), "docs/", "NOTE"));
    const before = tree(".temp");
    const report = next();
    const shown = section(report, "Not shown");
    assert.deepEqual(shown.filter((line) => line.endsWith("its entries were not looked at")).sort(), [`${RULES}/known.md has uncommitted changes: its entries were not looked at`, "docs/CLAUDE.md has uncommitted changes: its entries were not looked at", "lib/CLAUDE.md has uncommitted changes: its entries were not looked at"]);
    assert.deepEqual(shown.filter((line) => line.endsWith("so the class waits")).sort(), [`dirty-note-class: lib/CLAUDE.md has uncommitted changes, so the class waits`, `dirty-rule-class: ${RULES}/known.md has uncommitted changes, so the class waits`, "new-note-class: docs/CLAUDE.md has uncommitted changes, so the class waits"]);
    assert.deepEqual(tree(".temp"), before);
  });

  it("a CHECK or LINTER below 3 changes and a place in a file of the user go back; of two verdicts on a class the one written last holds", () => {
    const classes = briefed({ "lib/x.ts": "x\n", "lib/CLAUDE.md": "- Mine alone.\n" }, ["last-holds-class", "first-loses-class", "own-note-class"], [
      row("marked check", 1, { class: "critical-check-class", critical: true }),
      row("marked linter", 1, { class: "critical-linter-class", critical: true }),
      row("marked reject", 1, { class: "critical-reject-class", critical: true }),
      decided("lib/CLAUDE.md", "own", "-", "-", day(-3)),
    ]);
    const n = (name: string): number => numberOf(classes, "class", name);
    note(
      classes,
      `CHECK | ${n("critical-check-class")} | Catch each second call of the gateway.`,
      `LINTER | ${n("critical-linter-class")} | no-console | console calls`,
      `REJECT | ${n("critical-reject-class")} | a comment already tells it`,
      ...proposal(n("last-holds-class"), sentence("first"), "src/**/*.ts", "RULE", "habit"),
      `REJECT | ${n("last-holds-class")} | a test already shows it`,
      `REJECT | ${n("first-loses-class")} | a test already shows it`,
      `LINTER | ${n("first-loses-class")} | no-debugger | debugger statements`,
      ...proposal(n("own-note-class"), sentence("second"), "lib", "NOTE"),
    );
    assert.equal(agents(next()).length, 1);
    const back = backOf();
    assert.match(back.get(n("critical-check-class")) ?? "", /^CHECK: below 3 changes only critical knowledge is recorded/);
    assert.match(back.get(n("critical-linter-class")) ?? "", /^LINTER: below 3 changes only critical knowledge is recorded/);
    assert.match(back.get(n("own-note-class")) ?? "", /^NOTE: lib\/CLAUDE\.md is the user's own file[^;]*$/);
    assert.equal(back.size, 3, [...back].join("\n"));

    const { all } = asked(next());
    assert.deepEqual(all.map((question) => [question.what, question.lines[0].split(" | ")[0]]).sort(), [["close a class", "class: critical-reject-class"], ["close a class", "class: last-holds-class"], ["linter rule", "class: first-loses-class"]]);
    const hidden = section(answer(), "Not shown");
    for (const name of ["critical-check-class", "critical-linter-class", "own-note-class"]) assert.ok(hidden.some((line) => line.startsWith(`${name}: `)), name);
    assert.equal(text("lib/CLAUDE.md"), "- Mine alone.\n");
  });

  it("a NOTE for the directory .claude never makes or changes .claude/CLAUDE.md, the memory of the whole project", () => {
    const classes = briefed({ ".claude/settings.json": "{}\n" }, ["dot-claude-class"]);
    note(classes, ...proposal(1, sentence("first"), ".claude", "NOTE"));
    let lines = next();
    if (lines[0].startsWith("AGENT: viber:memory-analyst")) lines = next();
    if (lines[0].startsWith("AGENT: ")) {
      for (const refuter of agents(lines)) note(refuter, "HOLDS");
      lines = next();
    }
    if (lines[0] === "ASK") answer(...asked(lines).all.map((question) => `${question.n}=yes`));
    assert.ok(!exists(".claude/CLAUDE.md"), text(".claude/CLAUDE.md") ?? "");
  });
});

describe("the entries the review proposes", () => {
  /** Runs a review up to its questions: `verdicts` gives the note on the classes, every refuter but those of `doubted` holds. */
  function proposed(verdicts: (classes: Sent) => string[], doubted: (refuter: Sent) => string[] | null = () => null): { head: string[]; all: Question[]; refuters: Sent[] } {
    const classes = ofMode(agents(start()), "classes");
    note(classes, ...verdicts(classes));
    const refuters = agents(next());
    for (const refuter of refuters) {
      const lines = doubted(refuter) ?? ["HOLDS"];
      if (lines.length > 0) note(refuter, ...lines);
    }
    return { ...asked(next()), refuters };
  }

  it("yes writes a RULE as a rule of its globs, or into the rule holding exactly those globs, a NOTE into the CLAUDE.md of its directory, and settles the class", () => {
    const pool = "Close the pool on exit, since the driver leaks sockets.";
    const hooks = "# src\n\n- Keep the hooks in order, since the later one reads the earlier.\n";
    repo({
      "lib/pool.ts": "x\n",
      "tools/run.sh": "x\n",
      [`${RULES}/known.md`]: rule(["lib/**"], pool),
      "src/CLAUDE.md": hooks,
      ...logOf([...thrice("new-rule-class"), ...thrice("old-rule-class"), ...thrice("src-note-class"), ...thrice("tools-note-class"), row("open defect", 1, { class: "new-rule-class", kind: "minor" })]),
    });
    const { head, all, refuters } = proposed((classes) => {
      const n = (name: string): number => numberOf(classes, "class", name);
      return [...proposal(n("new-rule-class"), sentence("first"), "src/**/*.ts, lib/*.ts"), ...proposal(n("old-rule-class"), sentence("second"), "lib/**"), ...proposal(n("src-note-class"), sentence("third"), "src", "NOTE"), ...proposal(n("tools-note-class"), sentence("fourth"), "tools/", "NOTE")];
    });
    assert.deepEqual(refuters.map((each) => [each.agent, firstOf(each.brief, "sentence"), firstOf(each.brief, "applies to"), firstOf(each.brief, "basis")]).sort((a, b) => a[1].localeCompare(b[1])), [
      ["viber:memory-refuter", sentence("first"), "src/**/*.ts, lib/*.ts", "knowledge"],
      ["viber:memory-refuter", sentence("fourth"), "tools/", "knowledge"],
      ["viber:memory-refuter", sentence("second"), "lib/**", "knowledge"],
      ["viber:memory-refuter", sentence("third"), "src/", "knowledge"],
    ]);
    for (const refuter of refuters) {
      assert.deepEqual(refuter.brief.map((line) => line.split(": ")[0]), ["root", "sentence", "applies to", "basis", "note"]);
      assert.doesNotMatch(refuter.brief.join("\n"), /-class|EVIDENCE|gateway reuses tokens|new-rule-class 1/);
      assert.deepEqual(refuter.prompt.map((line) => line.split(": ")[0]), ["brief"]);
    }
    assert.equal(head[0], "entries: 2 of 20");
    assert.equal(head.length, 1);
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), Array.from({ length: 4 }, () => ["entry", "yes,no,later", "yes"]));
    const first = questionWith(all, `text: ${sentence("first")}`);
    assert.ok(first.lines.includes(`class: new-rule-class | 3 changes: ${change(1)}, ${change(2)}, ${change(3)}`));
    assert.ok(first.lines.includes("happened: trap | open | src/a.ts | new-rule-class 1 | -"));
    assert.ok(first.lines.includes(`place: ${RULES}/new-rule-class.md | paths: src/**/*.ts, lib/*.ts`));
    assert.ok(first.lines.includes(`evidence: src/a.ts | ${QUOTE}`));
    assert.ok(questionWith(all, `text: ${sentence("second")}`).lines.includes(`place: ${RULES}/known.md | paths: lib/**`));
    assert.ok(questionWith(all, `text: ${sentence("third")}`).lines.includes("place: src/CLAUDE.md"));
    assert.ok(questionWith(all, `text: ${sentence("fourth")}`).lines.includes("place: tools/CLAUDE.md"));

    const before = tree(".temp");
    assert.deepEqual(status(), []);
    const report = answer("1=yes", "2=yes", "3=yes", "4=yes");
    const made = text(`${RULES}/new-rule-class.md`) ?? "";
    assert.deepEqual(pathsOf(made), ["src/**/*.ts", "lib/*.ts"]);
    assert.deepEqual(entriesIn(made).map((entry) => entry.text), [sentence("first")]);
    assert.equal(text(`${RULES}/known.md`), `${rule(["lib/**"], pool)}- ${sentence("second")}\n`);
    assert.equal(text("src/CLAUDE.md"), `${hooks}- ${sentence("third")}\n`);
    assert.equal(text("tools/CLAUDE.md"), `- ${sentence("fourth")}\n`);
    assert.deepEqual(decisions(), [
      `new-rule-class | prose | ${RULES}/new-rule-class.md | ${sentence("first")} | ${day()}`,
      `old-rule-class | prose | ${RULES}/known.md | ${sentence("second")} | ${day()}`,
      `src-note-class | prose | src/CLAUDE.md | ${sentence("third")} | ${day()}`,
      `tools-note-class | prose | tools/CLAUDE.md | ${sentence("fourth")} | ${day()}`,
    ]);
    assert.deepEqual(left(), ["open defect"]);
    assert.equal(section(report, "Added").length, 4);
    assert.deepEqual(section(report, "Entries"), ["6 of 20"]);
    assert.deepEqual(status().filter((line) => !line.includes(LOG)).sort(), [` M ${RULES}/known.md`, " M src/CLAUDE.md", `?? ${RULES}/new-rule-class.md`, "?? tools/CLAUDE.md"].sort());
    assert.deepEqual(Object.keys(tree(".temp")).filter((path) => !(path in before)).sort(), [`${LOG}/${decisionFiles()[0]}`, `${RULES}/new-rule-class.md`, "tools/CLAUDE.md"].sort());

    assert.deepEqual(agents(start()).map(modeOf), ["bugs"]);
    assert.equal(decisions().length, 4);
  });

  it("an entry written with two blanks in a row still holds its class in the next run", () => {
    const said = "Never cache a token,  since the gateway hands it to the next user.";
    repo(logOf(thrice("new-rule-class")));
    const { all } = proposed(() => proposal(1, said));
    assert.equal(all.length, 1);
    answer("1=yes");
    assert.equal(decisions().length, 1);
    start();
    assert.equal(decisions().length, 1, "the decision was dropped although its entry is there");
  });

  it("at most 5 go to a refuter: REFUTED drops a proposal, no note leaves it unshown, HOLDS shows it; no closes the class, later keeps it", () => {
    const names = ["a", "b", "c", "d", "e", "f", "g"].map((letter) => `proposed-class-${letter}`);
    repo(logOf(names.flatMap((name) => thrice(name))));
    const { all, refuters } = proposed(
      (classes) => names.flatMap((name) => proposal(numberOf(classes, "class", name), sentence(name))),
      (refuter) => {
        const said = firstOf(refuter.brief, "sentence");
        if (said === sentence(names[0])) return ["REFUTED | the code does the opposite | src/a.ts:1 | it caches on purpose"];
        if (said === sentence(names[1])) return [];
        if (said === sentence(names[2])) return ["HOLDS", "- REFUTED | it names a file | src/a.ts:1 | there"];
        return said === sentence(names[3]) ? ["- HOLDS \r"] : null;
      },
    );
    assert.deepEqual(refuters.map((each) => firstOf(each.brief, "sentence")), names.slice(0, 5).map(sentence));
    assert.deepEqual(all.map((question) => question.what), ["entry", "entry"]);
    assert.ok(all[0].lines.includes(`text: ${sentence(names[3])}`) && all[1].lines.includes(`text: ${sentence(names[4])}`));

    const report = answer("1=no", "2=later");
    assert.deepEqual(section(report, "Not shown").sort(), ["proposed entries nobody verified, back in the next run: 1", "proposed entries refuted on the code and dropped: 2"]);
    assert.ok(section(report, "Waiting").includes("entries past the 5 of one run: 2"));
    assert.deepEqual(section(report, "Decisions"), [`closed for good: ${names[3]}`]);
    assert.deepEqual(decisions(), [`${names[3]} | rejected | - | - | ${day()}`]);
    assert.deepEqual(left(), names.filter((name) => name !== names[3]).flatMap((name) => [1, 2, 3].map((n) => `${name} ${n}`)).sort());
    assert.ok(!exists(RULES));
    assert.deepEqual(section(report, "Entries"), ["0 of 20"]);

    put(logOf([row("back again", 4, { class: names[3], date: day(1) })], "later.md"));
    const classes = ofMode(agents(start()), "classes");
    assert.deepEqual(valuesOf(classes.brief, "class").map((line) => line.split(" | ")[1]).sort(), names.filter((name) => name !== names[3]));
    assert.ok(!left().includes("back again"));
  });

  it("with 20 entries a new one is written only in place of the entry E<k> named, which no file with uncommitted changes offers", () => {
    const rules = Array.from({ length: 12 }, (_, at) => `Rule entry ${at + 1}.`);
    const notes = Array.from({ length: 7 }, (_, at) => `Note entry ${at + 1}.`);
    repo({ [`${RULES}/many.md`]: rule(["src/**"], ...rules), "src/CLAUDE.md": notes.map((entry) => `- ${entry}\n`).join(""), "docs/CLAUDE.md": "- Docs entry.\n", "docs/a.txt": "x\n", ...logOf(thrice("new-rule-class")) });
    put({ "docs/CLAUDE.md": "- Docs entry, reworded.\n" });
    const ask = (): ReturnType<typeof proposed> => proposed(() => proposal(1, sentence("first")));
    const { head, all } = ask();
    assert.equal(head[0], "entries: 20 of 20");
    assert.deepEqual(head.filter((line) => /^E\d+: /.test(line)), [...rules.map((entry, at) => `E${at + 1}: ${RULES}/many.md | ${entry}`), ...notes.map((entry, at) => `E${at + 13}: src/CLAUDE.md | ${entry}`)]);
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["entry", "yes,no,later,replace:<k>", "later"]]);

    const before = tree(".temp");
    const full = answer("1=yes");
    assert.deepEqual(tree(".temp"), before);
    assert.ok(section(full, "Waiting").some((line) => line.startsWith("new-rule-class: not added")), full.join("\n"));
    assert.deepEqual(section(full, "Added"), []);

    ask();
    for (const bad of ["1=replace:20", "1=replace:0", "1=replace:", "1=replace:x"]) assert.equal(call("answer", ID, bad).status, 2, bad);
    assert.deepEqual(tree(".temp"), before);
    const report = answer("1=replace:14");
    assert.equal(text("src/CLAUDE.md"), notes.filter((_, at) => at !== 1).map((entry) => `- ${entry}\n`).join(""));
    assert.deepEqual(entriesIn(text(`${RULES}/new-rule-class.md`) ?? "").map((entry) => entry.text), [sentence("first")]);
    assert.deepEqual(section(report, "Removed"), ["src/CLAUDE.md: Note entry 2."]);
    assert.deepEqual(section(report, "Entries"), ["20 of 20"]);
    assert.deepEqual(decisions(), [`new-rule-class | prose | ${RULES}/new-rule-class.md | ${sentence("first")} | ${day()}`]);
    assert.deepEqual(left(), []);
  });

  for (const [what, given] of [
    ["a plain yes", (): string => "yes"],
    ["a replace naming that very entry", (head: string[]): string => `replace:${head.find((line) => line.endsWith("| Rule entry 7."))?.slice(1).split(":")[0]}`],
  ] as Array<[string, (head: string[]) => string]>)
    it(`an entry removed in the same answer makes room for the one added by ${what}`, () => {
      const rules = Array.from({ length: 20 }, (_, at) => `Rule entry ${at + 1}.`);
      repo({ [`${RULES}/many.md`]: rule(["src/**"], ...rules), ...logOf(thrice("new-rule-class")) });
      const sent = agents(start());
      note(ofMode(sent, "classes"), ...proposal(1, sentence("first"), "src/*.ts"));
      note(ofMode(sent, "entries"), `STALE | ${numberOf(ofMode(sent, "entries"), "entry", "Rule entry 7.")} | the code does the opposite`);
      for (const refuter of agents(next())) note(refuter, "HOLDS");
      const { head, all } = asked(next());
      assert.deepEqual(all.map((question) => [question.what, question.recommended]).sort(), [["entry the code contradicts", "yes"], ["entry", "yes"]]);
      const report = answer(...all.map((question) => `${question.n}=${question.what === "entry" ? given(head) : "yes"}`));
      assert.deepEqual(section(report, "Added"), [`${RULES}/new-rule-class.md: ${sentence("first")}`]);
      assert.deepEqual(section(report, "Entries"), ["20 of 20"]);
      assert.deepEqual(entriesIn(text(`${RULES}/many.md`) ?? "").map((entry) => entry.text), rules.filter((entry) => entry !== "Rule entry 7."));
    });

  it("with more than 20 entries no replace is offered or taken, later is recommended, and a yes adds nothing, which the report says", () => {
    const rules = Array.from({ length: 21 }, (_, at) => `Rule entry ${at + 1}.`);
    repo({ [`${RULES}/many.md`]: rule(["src/**"], ...rules), ...logOf(thrice("new-rule-class")) });
    const { head, all } = proposed(() => proposal(1, sentence("first"), "src/*.ts"));
    assert.equal(head[0], "entries: 21 of 20");
    assert.deepEqual(head.filter((line) => /^E\d+: /.test(line)), []);
    assert.ok(head.some((line) => line.includes("/viber:memory clean")));
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["entry", "yes,no,later", "later"]]);
    const before = tree(".temp");
    assert.equal(call("answer", ID, "1=replace:3").status, 2);
    const report = answer("1=yes");
    assert.deepEqual(tree(".temp"), before);
    assert.ok(section(report, "Waiting").some((line) => line.startsWith("new-rule-class: not added")), report.join("\n"));
    assert.deepEqual([section(report, "Added"), section(report, "Removed"), decisions()], [[], [], []]);
    assert.equal(left().length, 3);
  });

  it("proposals of one answer: two for one directory are both written, a glob with a brace group or a character class and a quote holding a | stand, a class opening on check- gets a rule of its own", () => {
    const pipe = "ttl: number | null = 60";
    repo({ "src/c.ts": `export let ${pipe};\n`, "src/d.tsx": "x\n", "src/e.js": "x\n", "tools/run.sh": "x\n", ...logOf([...thrice("first-src-note"), ...thrice("second-src-note"), ...thrice("brace-glob-class"), ...thrice("check-result-ignored")]) });
    const { all } = proposed((classes) => {
      const n = (name: string): number => numberOf(classes, "class", name);
      return [
        ...proposal(n("first-src-note"), sentence("first"), "src", "NOTE"),
        ...proposal(n("second-src-note"), sentence("second"), "src/", "NOTE"),
        `RULE | ${n("brace-glob-class")} | knowledge | src/**/*.{ts,tsx}, src/*.[jt]s | ${sentence("third")}`,
        `EVIDENCE | ${n("brace-glob-class")} | src/c.ts | ${pipe}`,
        ...proposal(n("check-result-ignored"), sentence("fourth"), "tools/*.sh"),
      ];
    });
    assert.deepEqual(all.map((question) => question.what), ["entry", "entry", "entry", "entry"]);
    const brace = questionWith(all, `text: ${sentence("third")}`);
    assert.ok(brace.lines.includes(`evidence: src/c.ts | ${pipe}`), brace.lines.join("\n"));
    assert.ok(brace.lines.includes(`place: ${RULES}/brace-glob-class.md | paths: src/**/*.{ts,tsx}, src/*.[jt]s`), brace.lines.join("\n"));
    assert.ok(questionWith(all, `text: ${sentence("fourth")}`).lines.includes(`place: ${RULES}/rule-check-result-ignored.md | paths: tools/*.sh`));
    const report = answer(...all.map((question) => `${question.n}=yes`));
    assert.deepEqual(entriesIn(text("src/CLAUDE.md") ?? "").map((entry) => entry.text).sort(), [sentence("first"), sentence("second")]);
    assert.deepEqual(pathsOf(text(`${RULES}/brace-glob-class.md`) ?? ""), ["src/**/*.ts", "src/**/*.tsx", "src/*.[jt]s"]);
    assert.deepEqual(entriesIn(text(`${RULES}/rule-check-result-ignored.md`) ?? "").map((entry) => entry.text), [sentence("fourth")]);
    assert.ok(!exists(`${RULES}/check-result-ignored.md`));
    assert.equal(section(report, "Added").length, 4);
    assert.deepEqual(section(report, "Entries"), ["4 of 20"]);
    assert.equal(decisions().length, 4);
    assert.deepEqual(left(), []);
    start();
    assert.equal(decisions().length, 4);
  });

  it("a file the user changed between the questions and the answer is neither written nor removed, and each is named", () => {
    const known = "Close the pool on exit, since the driver leaks sockets.";
    const held = "Never cache a session token.";
    repo({
      "lib/x.ts": "x\n",
      [`${RULES}/known.md`]: rule(["lib/**"], known),
      [`${RULES}/audit.md`]: rule(["src/**"], "Stale entry here.", "Holding entry here."),
      [`${RULES}/dead.md`]: rule(["gone/**"], "Dead rule entry."),
      [`${RULES}/revived.md`]: rule(["new/**"], "Entry of a rule whose files come back."),
      [`${RULES}/fresh.md`]: rule(["fresh/**"], "Entry of a rule of new files."),
      [`${RULES}/tokens.md`]: rule(["src/**"], held, "Another entry."),
      ...logOf([...thrice("old-rule-class"), row("before", 1, { date: day(-25) }), row("after", 2, { date: day(-5) }), decided("stale-cache-entry", "prose", `${RULES}/tokens.md`, held, day(-20))]),
    });
    put({ "fresh/y.ts": "x\n" });
    const sent = agents(start());
    note(ofMode(sent, "classes"), ...proposal(1, sentence("first"), "lib/**"));
    note(ofMode(sent, "entries"), `STALE | ${numberOf(ofMode(sent, "entries"), "entry", "Stale entry here.")} | the code does the opposite`);
    for (const refuter of agents(next())) note(refuter, "HOLDS");
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => question.what).sort(), ["entry", "entry that did not help", "entry the code contradicts", "rule of no file", "rule of no file"]);
    assert.ok(!all.some((question) => question.lines.includes(`rule: ${RULES}/fresh.md`)));
    const mine = {
      [`${RULES}/known.md`]: rule(["lib/**"], known, "Added by hand."),
      [`${RULES}/audit.md`]: rule(["src/**"], "Stale entry here.", "Holding entry here.", "Added by hand."),
      [`${RULES}/dead.md`]: rule(["gone/**"], "Dead rule entry, reworded."),
      [`${RULES}/tokens.md`]: rule(["src/**"], held, "Another entry.", "Added by hand."),
      "new/z.ts": "x\n",
    };
    put(mine);
    const before = tree(".temp");
    const report = answer(...all.map((question) => `${question.n}=${question.what === "entry that did not help" ? "remove" : "yes"}`));
    assert.deepEqual(tree(".temp"), before);
    assert.deepEqual([section(report, "Added"), section(report, "Removed")], [[], []]);
    const hidden = section(report, "Not shown");
    for (const path of [`${RULES}/known.md`, `${RULES}/audit.md`, `${RULES}/dead.md`, `${RULES}/revived.md`, `${RULES}/tokens.md`]) assert.ok(hidden.some((line) => line.includes(path) && line.includes("meanwhile")), `${path} in ${hidden.join("; ")}`);
    assert.deepEqual(decisions(), [`stale-cache-entry | prose | ${RULES}/tokens.md | ${held} | ${day(-20)}`]);
    assert.equal(left().length, 4);
  });
});

describe("the audit of the entries", () => {
  const FILES = {
    [`${RULES}/audit.md`]: rule(["src/**"], "Stale entry here.", "Covered entry here.", "Holding entry here.", "Entry of an unknown check."),
    [`${RULES}/single.md`]: rule(["src/**"], "Only stale entry."),
    [`${RULES}/dead.md`]: rule(["gone/**", "lost/*.ts"], "Dead rule entry."),
    [`${RULES}/everywhere.md`]: "- Entry of a rule with no paths.\n",
    [`${DEFS}/some-check.mts`]: checkOf("some"),
    ...logOf([row("says make exists", 1, { kind: "instruction", path: "CLAUDE.md" }), row("says tabs", 2, { kind: "instruction", path: "src/CLAUDE.md" }), row("nobody judged", 3, { kind: "instruction", path: "src/CLAUDE.md" }), row("answered both ways", 4, { kind: "instruction", path: "src/CLAUDE.md" })]),
  };
  function audited(): Question[] {
    const entries = ofMode(agents(start()), "entries");
    assert.ok(!entries.brief.some((line) => line.includes("Dead rule entry.")));
    const n = (label: string, needle: string): number => numberOf(entries, label, needle);
    const held = valuesOf(entries.brief, "instruction").some((line) => line.includes("says make exists")) ? [`HOLDS | ${n("instruction", "says make exists")}`] : [];
    note(
      entries,
      `STALE | ${n("entry", "Stale entry here.")} | the code does the opposite`,
      `- COVERED | ${n("entry", "Covered entry here.")} | \`some-check\``,
      `HOLDS | ${n("entry", "Holding entry here.")}`,
      `COVERED | ${n("entry", "Entry of an unknown check.")} | no-such-check`,
      `STALE | ${n("entry", "Only stale entry.")} | its subject is gone`,
      ...held,
      `STALE | ${n("instruction", "says tabs")} | the file still says tabs`,
      `HOLDS | ${n("instruction", "answered both ways")}`,
      `STALE | ${n("instruction", "answered both ways")} | or maybe not`,
    );
    return asked(next()).all;
  }

  it("asks about an entry the code contradicts, one a check enforces and a rule of no file; a held instruction leaves the log, a stale one is told, one answered both ways counts as not answered", () => {
    repo(FILES);
    const all = audited();
    assert.deepEqual(left(), ["answered both ways", "nobody judged", "says tabs"]);
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]).sort(), [
      ["entry a check enforces", "yes,later", "yes"],
      ["entry the code contradicts", "yes,later", "yes"],
      ["entry the code contradicts", "yes,later", "yes"],
      ["rule of no file", "yes,later", "yes"],
    ]);
    assert.ok(questionWith(all, "Covered entry here.").lines.some((line) => line.includes("some-check")));
    assert.ok(questionWith(all, "Stale entry here.").lines.includes("reason: the code does the opposite"));
    assert.ok(questionWith(all, `${RULES}/dead.md`).what === "rule of no file");

    const before = tree(".temp");
    const silent = answer();
    assert.deepEqual(tree(".temp"), before);
    assert.deepEqual(section(silent, "Correct yourself").length, 1);
    assert.match(section(silent, "Correct yourself")[0], /^src\/CLAUDE\.md: says tabs/);
    assert.deepEqual(section(silent, "Removed"), []);

    const again = audited();
    const report = answer(...again.map((question) => `${question.n}=yes`));
    assert.equal(text(`${RULES}/audit.md`), rule(["src/**"], "Holding entry here.", "Entry of an unknown check."));
    assert.ok(!exists(`${RULES}/single.md`) && !exists(`${RULES}/dead.md`));
    assert.equal(text(`${RULES}/everywhere.md`), "- Entry of a rule with no paths.\n");
    assert.equal(section(report, "Removed").length, 4);
    assert.deepEqual(section(report, "Entries"), ["3 of 20"]);
    assert.deepEqual(left(), ["answered both ways", "nobody judged", "says tabs"]);
    assert.deepEqual(status().filter((line) => !line.includes(LOG)).sort(), [` D ${RULES}/dead.md`, ` D ${RULES}/single.md`, ` M ${RULES}/audit.md`].sort());
  });
});

describe("the files a run does not write", () => {
  const S = sentence("first");

  it("a rule whose globs match only names opening on a dot, or a file at any depth by a glob without a slash, is no rule of no file", () => {
    repo({ ".github/workflows/ci.yml": "x\n", ".env": "x\n", [`${RULES}/ci.md`]: rule(["**/*.yml"], "One."), [`${RULES}/env.md`]: rule(["**/*.env"], "Two."), [`${RULES}/deep.md`]: rule(["*.ts"], "Three."), [`${RULES}/top.md`]: rule(["/*.ts"], "Four."), [`${RULES}/gone.md`]: rule(["**/*.rb"], "Five.") });
    start();
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => question.lines[0]), [`rule: ${RULES}/gone.md`, `rule: ${RULES}/top.md`]);
  });

  it("entries git ignores are counted and compared, their files never written, those of an ignored directory elsewhere left out", () => {
    const rules = Object.fromEntries(Array.from({ length: 18 }, (_, at) => [`${RULES}/r${at}.md`, rule(["lib/**"], `Rule entry ${at}.`)]));
    repo({ ".gitignore": ".temp/\n.claude/rules/\nCLAUDE.md\nnode_modules/\n", ...rules, [`${RULES}/said.md`]: rule(["src/**"], S), "src/CLAUDE.md": "- Note entry.\n", "node_modules/p/CLAUDE.md": "- Not ours.\n", ...logOf(thrice("new-rule-class")) });
    const classes = ofMode(agents(start()), "classes");
    note(classes, ...proposal(1, S, "src/*.ts"));
    const [back] = agents(next());
    assert.match(text(`${WORK}/classes-back.md`) ?? "", /an entry already says it/);
    note(back, ...proposal(1, sentence("second"), "src/*.ts"));
    for (const refuter of agents(next())) note(refuter, "HOLDS");
    const { head } = asked(next());
    assert.equal(head[0], "entries: 20 of 20");
    assert.deepEqual(head.filter((line) => /^E\d+: /.test(line)), []);
    const before = tree(".temp");
    assert.deepEqual(section(answer("1=yes"), "Entries"), ["20 of 20"]);
    assert.deepEqual(tree(".temp"), before);
  });

  it("a CLAUDE.md that is a symbolic link holds no entry and is no place of one: what it leads to stays as it is", { skip: process.platform === "win32" }, () => {
    dir = tempDir(true);
    writeFiles(dir, { ".gitignore": ".temp/\n", "CLAUDE.md": "- Root entry.\n", "src/a.ts": SOURCE, ...logOf(thrice("new-rule-class")) });
    fs.symlinkSync("../CLAUDE.md", `${dir}/src/CLAUDE.md`);
    commitAll(dir);
    assert.deepEqual(section(start("clean"), "Left as it is"), ["src/CLAUDE.md: it lies behind a symbolic link"]);

    const sent = agents(start());
    assert.ok(!sent.some((each) => modeOf(each) === "entries"));
    note(ofMode(sent, "classes"), ...proposal(1, S, "src", "NOTE"));
    agents(next());
    assert.match(text(`${WORK}/classes-back.md`) ?? "", /behind a symbolic link/);
    assert.equal(next()[0], "REPORT");
    assert.equal(text("CLAUDE.md"), "- Root entry.\n");
  });
});

describe("a call cut off in the run of the checks", () => {
  /** The runner, which first keeps the state as the call running it has saved it. */
  const SPY = { ...LEGACY, [RUNNER]: `${TEMPLATE}\nimport { copyFileSync as keepState } from "node:fs";\nkeepState(\`\${import.meta.dirname}/../../${WORK}/state.json\`, \`\${import.meta.dirname}/../../.temp/kept.json\`);\n` };
  const cutOff = (): void => fs.copyFileSync(`${dir}/.temp/kept.json`, `${dir}/${WORK}/state.json`);

  it("the review: repeated, or gone on by next, it sends the same orders and writes no answer twice", () => {
    repo({ ...SPY, ...logOf([...thrice("check-class-a"), ...thrice("rule-class-b")]) });
    const classes = ofMode(agents(start()), "classes");
    const [a, b] = [numberOf(classes, "class", "check-class-a"), numberOf(classes, "class", "rule-class-b")];
    note(classes, `CHECK | ${a} | Catch the call.`, ...proposal(b, sentence("first"), "src", "NOTE"));
    for (const refuter of agents(next())) note(refuter, "HOLDS");
    const given = asked(next()).all.map((question) => `${question.n}=yes`);
    const sent = answer(...given);
    cutOff();
    assert.deepEqual(answer(...given), sent);
    cutOff();
    assert.deepEqual(next(), sent);
    const report = next();
    assert.deepEqual(section(report, "Added"), [`src/CLAUDE.md: ${sentence("first")}`]);
    assert.deepEqual(section(report, "Not shown"), []);
    assert.equal(text("src/CLAUDE.md"), `- ${sentence("first")}\n`);
  });

  it("clean: repeated it sends the same orders and writes no answer twice", () => {
    repo({ ...SPY, "src/CLAUDE.md": "- Goes away.\n- Becomes a check.\n" });
    const [sent] = agents(start("clean"));
    note(sent, "DROP | 1 | old", "CHECK | 2 | Catch the call.");
    asked(next());
    const ordered = answer("1=apply");
    cutOff();
    assert.deepEqual(answer("1=apply"), ordered);
    const report = next();
    assert.deepEqual(section(report, "Removed"), ["src/CLAUDE.md: Goes away. - old"]);
    assert.equal(text("src/CLAUDE.md"), "- Becomes a check.\n");
  });
});

describe("the other answers on a class", () => {
  it("a linter rule: yes settles the class and names the rule, no closes it; nothing to record: yes closes it; a check is not asked without the runner; the decision of another session made meanwhile stays", () => {
    repo(logOf([...thrice("linter-yes-class"), row("open defect", 1, { class: "linter-yes-class", kind: "minor" }), ...thrice("linter-no-class"), ...thrice("nothing-new-class"), ...thrice("kept-open-class"), ...thrice("wants-check-class")]));
    const classes = ofMode(agents(start()), "classes");
    const n = (name: string): number => numberOf(classes, "class", name);
    note(classes, `LINTER | ${n("linter-yes-class")} | no-console | console calls reach production`, `- LINTER | ${n("linter-no-class")} | no-debugger | debugger statements`, `REJECT | ${n("nothing-new-class")} | a comment already tells it`, `REJECT | ${n("kept-open-class")} | a test already shows it`, `CHECK | ${n("wants-check-class")} | Catch each call of the legacy client.`);
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]).sort(), [
      ["close a class", "yes,later", "yes"],
      ["close a class", "yes,later", "yes"],
      ["linter rule", "yes,no,later", "yes"],
      ["linter rule", "yes,no,later", "yes"],
    ]);
    assert.ok(questionWith(all, "class: nothing-new-class").lines.includes("nothing to record: a comment already tells it"));
    assert.ok(questionWith(all, "class: linter-yes-class").lines.some((line) => line.startsWith("linter rule: no-console")));
    assert.equal(call("answer", ID, `${questionWith(all, "class: nothing-new-class").n}=no`).status, 2);

    const other = decided("other-session-class", "rejected", "-", "-", day());
    put({ [`${LOG}/decisions-other-session.md`]: `${other}\n` });
    const report = answer(`${questionWith(all, "class: linter-yes-class").n}=yes`, `${questionWith(all, "class: linter-no-class").n}=no`, `${questionWith(all, "class: nothing-new-class").n}=yes`);
    assert.deepEqual(decisions(), [`linter-no-class | rejected | - | - | ${day()}`, `linter-yes-class | linter | no-console | - | ${day()}`, `nothing-new-class | rejected | - | - | ${day()}`, other.slice(2)]);
    assert.equal(decisionFiles().length, 1);
    assert.deepEqual(left(), [...[1, 2, 3].map((k) => `kept-open-class ${k}`), "open defect", ...[1, 2, 3].map((k) => `wants-check-class ${k}`)]);
    assert.deepEqual(section(report, "Linter rules to enable"), ["no-console - console calls reach production (linter-yes-class)"]);
    assert.deepEqual(section(report, "Decisions").sort(), ["closed for good: linter-no-class", "closed for good: nothing-new-class"]);
    assert.ok(section(report, "Waiting").some((line) => line.startsWith("wants-check-class: ") && line.includes("/viber:setup")), report.join("\n"));
    assert.deepEqual(status().map((line) => line.slice(0, 2)).sort(), [" M", "??"]);

    put(logOf([row("linter back", 4, { class: "linter-yes-class", date: day(1) }), row("closed back", 4, { class: "nothing-new-class", date: day(1) })], "later.md"));
    const second = ofMode(agents(start()), "classes");
    assert.deepEqual(valuesOf(second.brief, "class").map((line) => line.split(" | ").slice(1).join(" | ")).sort(), ["kept-open-class | 3 changes", "linter-yes-class | 1 changes", "wants-check-class | 3 changes"]);
    assert.deepEqual(valuesOf(second.brief, "linter proposed"), [`${numberOf(second, "class", "linter-yes-class")} | no-console`]);
    assert.ok(!left().includes("closed back") && left().includes("linter back"));
  });

  it("names: the entries of the second class take the name of the first at the end of the run, never when a decision holds either by then", () => {
    repo(logOf([row("a1", 1, { class: "kept-name-class" }), row("b1", 2, { class: "merged-name-class" }), row("b2", 2, { class: "merged-name-class", kind: "minor" }), ...thrice("closed-here-class"), row("closed defect", 1, { class: "closed-here-class", kind: "minor" }), row("e1", 1, { class: "other-free-class" }), row("f1", 2, { class: "wants-closed-name" })]));
    const sent = agents(start());
    const names = ofMode(sent, "names");
    assert.match(fs.readFileSync(firstOf(names.prompt, "prompts"), "utf-8"), /^## Names\n/);
    assert.equal(valuesOf(names.brief, "name").length, 5);
    note(names, "SAME | kept-name-class | merged-name-class", "- SAME | other-free-class | closed-here-class", "SAME | closed-here-class | wants-closed-name", "SAME | kept-name-class | no-such-class", "SAME | not a class | other-free-class");
    note(ofMode(sent, "classes"), "REJECT | 1 | a comment already tells it");
    const { all } = asked(next());
    assert.deepEqual(base().entries.filter((entry) => entry.class === "merged-name-class").length, 2);
    const report = answer(`${questionWith(all, "class: closed-here-class").n}=yes`);
    assert.deepEqual(base().entries.map((entry) => `${entry.sentence}: ${entry.class} ${entry.kind} ${entry.state}`).sort(), ["a1: kept-name-class trap open", "b1: kept-name-class trap open", "b2: kept-name-class minor open", "closed defect: closed-here-class minor open", "e1: other-free-class trap open", "f1: wants-closed-name trap open"]);
    assert.deepEqual(section(report, "Log"), ["classes merged as one problem: merged-name-class into kept-name-class"]);
  });
});

describe("the check-writer of a review", () => {
  const ORDER = "Catch each call of the legacy client in src, the new client takes its place.";
  /** Starts a review of one class seen in three changes, has a check proposed for it and answers yes: the check-writer sent. */
  function ordered(files: Record<string, string> = {}): Sent {
    repo({ ...LEGACY, ...files, ...logOf([...thrice("legacy-call-used"), row("open defect", 1, { class: "legacy-call-used", kind: "minor" })]) });
    const classes = ofMode(agents(start()), "classes");
    assert.equal(firstOf(classes.brief, "checks"), "on");
    note(classes, `CHECK | 1 | ${ORDER}`);
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["check", "yes,no,later", "yes"]]);
    assert.ok(all[0].lines.includes(`check: ${ORDER}`));
    const [writer, ...more] = agents(answer("1=yes"));
    assert.deepEqual([writer.agent, more.length], ["viber:check-writer", 0]);
    return writer;
  }

  it("a red run sends it back once with the runner's output; green with `covers:` the check settles its class, bar an open defect", () => {
    const writer = ordered();
    assert.deepEqual(writer.prompt.map((line) => line.split(": ")[0]), ["prompts", "brief"]);
    assert.match(fs.readFileSync(firstOf(writer.prompt, "prompts"), "utf-8"), /^## Candidates\n/);
    assert.deepEqual(writer.brief.map((line) => line.split(": ")[0]), ["root", "runner", "candidate", "note"]);
    const candidate = firstOf(writer.brief, "candidate");
    assert.ok(candidate.startsWith(`1 | ${ORDER}`), candidate);
    assert.ok(candidate.includes("legacy-call-used 1 (src/a.ts)"), candidate);
    assert.deepEqual([decisions(), left().length], [[], 4]);

    put({ [`${DEFS}/no-legacy.mts`]: checkOf("legacy") });
    note(writer, "added: no-legacy | known: 0", "covers: 1 | no-legacy | all");
    const back = next();
    assert.deepEqual(back, [`AGENT: viber:check-writer | prompts: ${firstOf(writer.prompt, "prompts")} | brief: ${firstOf(writer.prompt, "brief")} | red: ${dir}/${WORK}/checks-1.log`]);
    assert.match(text(`${WORK}/checks-1.log`) ?? "", /check no-legacy fails/);
    assert.match(fs.readFileSync(firstOf(writer.prompt, "prompts"), "utf-8"), /^## Candidates\n[^]*^## /m);
    assert.deepEqual([decisions(), left().length], [[], 4]);

    put({ [`${DEFS}/no-legacy.mts`]: checkOf("legacy", `{ "src/a.ts": 1 }`) });
    note(writer, "- added: no-legacy | known: 1", "- covers: 1 | `no-legacy` | all");
    const report = next();
    assert.deepEqual(section(report, "Checks"), ["added: no-legacy | known: 1"]);
    assert.deepEqual(section(report, "Decisions"), ["guarded by the check no-legacy: legacy-call-used"]);
    assert.deepEqual(decisions(), [`legacy-call-used | check | no-legacy | - | ${day()}`]);
    assert.deepEqual(left(), ["open defect"]);
    assert.ok(status().includes(`?? ${DEFS}/no-legacy.mts`));
    assert.deepEqual(next(), report);
  });

  it("red twice: every check is put back, the report says so and the class stays as it was", () => {
    const mine = `// mine\n${checkOf("old")}`;
    const writer = ordered({ [`${DEFS}/old.mts`]: checkOf("old") });
    const before = tree(".temp");
    put({ [`${DEFS}/no-legacy.mts`]: checkOf("legacy"), [`${DEFS}/old.mts`]: mine });
    note(writer, "added: no-legacy | known: 0", "covers: 1 | no-legacy | all");
    assert.match(next()[0], /^AGENT: viber:check-writer \| .* \| red: /);
    const report = next();
    assert.deepEqual(tree(".temp"), before);
    const restored = section(report, "Restored checks");
    for (const item of ["failed: no-legacy", `put back: ${DEFS}/no-legacy.mts`, `put back: ${DEFS}/old.mts`]) assert.ok(restored.includes(item), `${item} in ${restored.join("; ")}`);
    assert.deepEqual([section(report, "Checks"), section(report, "Decisions"), decisions()], [[], [], []]);
    assert.equal(left().length, 4);
  });

  it("a refusal marks the class uncheckable: the next run tells the analyst, takes no CHECK of it and lets a convention be a rule", () => {
    const writer = ordered();
    note(writer, "refused: 1 - gate 2 fails: the text alone does not show it");
    const report = next();
    assert.equal(section(report, "Refused checks").length, 1);
    assert.match(section(report, "Refused checks")[0], /gate 2 fails: the text alone does not show it$/);
    assert.deepEqual(decisions(), [`legacy-call-used | uncheckable | - | gate 2 fails: the text alone does not show it | ${day()}`]);
    assert.equal(left().length, 4);

    const classes = ofMode(agents(start()), "classes");
    assert.deepEqual(valuesOf(classes.brief, "check refused"), ["1 | gate 2 fails: the text alone does not show it"]);
    note(classes, `CHECK | 1 | ${ORDER}`);
    const back = agents(next());
    assert.deepEqual(back.map((each) => [each.agent, valuesOf(each.prompt, "back").length]), [["viber:memory-analyst", 1]]);
    assert.match(text(`${WORK}/classes-back.md`) ?? "", /^1 \| CHECK: /);
    note(classes, ...proposal(1, sentence("first"), "src/**/*.ts", "RULE", "convention"));
    assert.deepEqual(agents(next()).map((each) => [each.agent, firstOf(each.brief, "basis")]), [["viber:memory-refuter", "convention"]]);
  });

  it("a linter rule the writer names instead settles the class as a linter rule, an order it does not answer changes nothing; no to a check closes the class, later keeps it", () => {
    const names = ["linter-instead-class", "no-answer-class", "closed-check-class", "later-check-class"];
    repo({ ...LEGACY, ...logOf(names.flatMap((name) => thrice(name))) });
    const classes = ofMode(agents(start()), "classes");
    note(classes, ...names.map((name) => `CHECK | ${numberOf(classes, "class", name)} | Catch each call of the legacy client, found as ${name}.`));
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => question.what), ["check", "check", "check", "check"]);
    const of = (name: string): number => questionWith(all, `class: ${name} `).n;
    const [writer] = agents(answer(`${of("linter-instead-class")}=yes`, `${of("no-answer-class")}=yes`, `${of("closed-check-class")}=no`, `${of("later-check-class")}=later`));
    assert.equal(valuesOf(writer.brief, "candidate").length, 2);
    assert.deepEqual(decisions(), [`closed-check-class | rejected | - | - | ${day()}`]);
    const n = Number(valuesOf(writer.brief, "candidate").find((line) => line.includes("linter-instead-class 1"))?.split(" | ")[0]);
    note(writer, `linter: ${n} - no-console - console calls reach production`);
    const report = next();
    assert.deepEqual(decisions(), [`closed-check-class | rejected | - | - | ${day()}`, `linter-instead-class | linter | no-console | - | ${day()}`]);
    assert.deepEqual(left(), ["later-check-class", "no-answer-class"].flatMap((name) => [1, 2, 3].map((k) => `${name} ${k}`)));
    assert.equal(section(report, "Linter rules to enable").length, 1);
    assert.deepEqual(status().filter((line) => !line.includes(LOG)), []);
  });
});

describe("a class that came back", () => {
  const AT = day(-20);
  const BACK = [row("before", 1, { date: day(-25) }), row("after", 2, { date: day(-5) })];

  it("after its check: correct has the check corrected, which settles the class anew", () => {
    repo({ ...LEGACY, [`${DEFS}/no-legacy.mts`]: checkOf("legacy", `{ "src/a.ts": 1 }`), ...logOf([...BACK, decided("stale-cache-entry", "check", "no-legacy", "-", AT)]) });
    const { all } = asked(start());
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["check that did not help", "correct,remove,later", "correct"]]);
    assert.ok(all[0].lines.includes("class: stale-cache-entry") && all[0].lines.includes("came back: trap | open | src/a.ts | after | -"));
    assert.ok(all[0].lines.some((line) => line.startsWith("check: no-legacy ")));
    assert.deepEqual(left(), ["after"]);
    const [writer] = agents(answer("1=correct"));
    assert.match(firstOf(writer.brief, "candidate"), /^1 \| Correct the check no-legacy .*after \(src\/a\.ts\)/);
    put({ [`${DEFS}/no-legacy.mts`]: checkOf("legacy", `{ "src/a.ts": 1, "src/b.ts": 0 }`) });
    note(writer, "corrected: no-legacy | known: 1", "covers: 1 | no-legacy | all");
    const report = next();
    assert.deepEqual(decisions(), [`stale-cache-entry | check | no-legacy | - | ${day()}`]);
    assert.deepEqual(left(), []);
    assert.deepEqual(section(report, "Checks"), ["corrected: no-legacy | known: 1"]);
  });

  it("after its check: remove has the check removed and the class is open again; later writes nothing", () => {
    repo({ ...LEGACY, [`${DEFS}/no-legacy.mts`]: checkOf("legacy", `{ "src/a.ts": 1 }`), ...logOf([...BACK, decided("stale-cache-entry", "check", "no-legacy", "-", AT)]) });
    asked(start());
    const before = tree(".temp");
    assert.equal(answer("1=later")[0], "REPORT");
    assert.deepEqual(tree(".temp"), before);

    asked(start());
    const [writer] = agents(answer("1=remove"));
    assert.match(firstOf(writer.brief, "candidate"), /^1 \| Remove the check no-legacy/);
    fs.rmSync(`${dir}/${DEFS}/no-legacy.mts`);
    note(writer, "removed: no-legacy - it did not prevent the class");
    const report = next();
    assert.deepEqual(decisions(), []);
    assert.deepEqual(decisionFiles(), []);
    assert.deepEqual(left(), ["after"]);
    assert.equal(section(report, "Decisions").length, 1);
    assert.match(section(report, "Decisions")[0], /no-legacy.*stale-cache-entry/);
  });

  const TOKENS = `${RULES}/tokens.md`;
  const HELD = "Never cache a session token.";
  const PROSE = { [TOKENS]: rule(["src/**"], HELD, "Another entry."), ...logOf([...BACK, decided("stale-cache-entry", "prose", TOKENS, HELD, AT)]) };

  it("after its entry, without the runner: remove takes the entry out and the class is open again; an entry in a file with uncommitted changes is not asked about", () => {
    repo(PROSE);
    put({ [TOKENS]: rule(["src/**"], HELD, "Another entry.", "Added by hand.") });
    start();
    assert.equal(next()[0], "REPORT");
    put({ [TOKENS]: PROSE[TOKENS] });

    start();
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["entry that did not help", "remove,later", "later"]]);
    assert.ok(all[0].lines.includes(`entry: ${TOKENS} | ${HELD}`) && all[0].lines.includes("came back: trap | open | src/a.ts | after | -"));
    assert.ok(all[0].lines.some((line) => line.includes("/viber:setup")));
    assert.equal(call("answer", ID, "1=check").status, 2);
    const report = answer("1=remove");
    assert.equal(text(TOKENS), rule(["src/**"], "Another entry."));
    assert.deepEqual([decisions(), left()], [[], ["after"]]);
    assert.deepEqual(section(report, "Removed"), [`${TOKENS}: ${HELD}`]);
  });

  it("after its entry, with the runner: check orders a check in its place, and the entry goes once the check stands", () => {
    repo({ ...LEGACY, ...PROSE });
    start();
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["entry that did not help", "check,remove,later", "check"]]);
    const [writer] = agents(answer("1=check"));
    const candidate = firstOf(writer.brief, "candidate");
    assert.ok(candidate.startsWith("1 | ") && candidate.includes(HELD) && candidate.includes("after (src/a.ts)"), candidate);
    assert.equal(text(TOKENS), PROSE[TOKENS]);
    put({ [`${DEFS}/no-cached-token.mts`]: checkOf("cacheToken") });
    note(writer, "added: no-cached-token | known: 0", "covers: 1 | no-cached-token | all");
    const report = next();
    assert.equal(text(TOKENS), rule(["src/**"], "Another entry."));
    assert.deepEqual(decisions(), [`stale-cache-entry | check | no-cached-token | - | ${day()}`]);
    assert.deepEqual(left(), []);
    assert.deepEqual(section(report, "Removed"), [`${TOKENS}: ${HELD}`]);
  });

  it("after its entry in a file of the user: only a check is offered, which settles the class and leaves the entry; without the runner nothing is asked", () => {
    const own = { [TOKENS]: PROSE[TOKENS], ...logOf([...BACK, decided("stale-cache-entry", "prose", TOKENS, HELD, AT), decided(TOKENS, "own", "-", "-", AT)]) };
    repo(own);
    assert.ok(section(start(), "Not shown").some((line) => line.startsWith("stale-cache-entry: ")));
    removeDir(dir);

    repo({ ...LEGACY, ...own });
    const { all } = asked(start());
    assert.deepEqual(all.map((question) => [question.what, question.options.join(), question.recommended]), [["entry that did not help", "check,later", "check"]]);
    const [writer] = agents(answer("1=check"));
    put({ [`${DEFS}/no-cached-token.mts`]: checkOf("cacheToken") });
    note(writer, "added: no-cached-token | known: 0", "covers: 1 | no-cached-token | all");
    next();
    assert.equal(text(TOKENS), PROSE[TOKENS]);
    assert.ok(decisions().includes(`stale-cache-entry | check | no-cached-token | - | ${day()}`));
    assert.deepEqual(left(), []);
  });

  it("after its entry, with the runner: a check that covers only a part leaves the entry, and the class stays held by it", () => {
    repo({ ...LEGACY, ...PROSE });
    start();
    asked(next());
    const [writer] = agents(answer("1=check"));
    put({ [`${DEFS}/no-cached-token.mts`]: checkOf("cacheToken") });
    note(writer, "added: no-cached-token | known: 0", "covers: 1 | no-cached-token | the cache in src alone");
    const report = next();
    assert.equal(text(TOKENS), PROSE[TOKENS]);
    assert.deepEqual(decisions(), [`stale-cache-entry | prose | ${TOKENS} | ${HELD} | ${AT}`]);
    assert.deepEqual(left(), ["after"]);
    assert.ok(section(report, "Waiting").some((line) => line.startsWith("stale-cache-entry: ") && line.includes("no-cached-token")), report.join("\n"));
    assert.deepEqual(section(report, "Removed"), []);
    assert.ok(exists(`${DEFS}/no-cached-token.mts`));
  });
});

describe("the questions of one run", () => {
  it("are at most 5 on checks and linter rules together, the report names the class left out", () => {
    const names = ["a", "b", "c", "d", "e", "f"].map((letter) => `guarded-class-${letter}`);
    repo({ [RUNNER]: TEMPLATE, ...logOf(names.flatMap((name) => thrice(name))) });
    const classes = ofMode(agents(start()), "classes");
    note(classes, ...names.map((name, at) => (at % 2 === 0 ? `CHECK | ${numberOf(classes, "class", name)} | Catch each call of the legacy client, found as ${name}.` : `LINTER | ${numberOf(classes, "class", name)} | no-console | console calls`)));
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => question.what).sort(), ["check", "check", "check", "linter rule", "linter rule"]);
    const waiting = section(answer(), "Waiting");
    assert.equal(waiting.filter((line) => /^guarded-class-[a-f]: /.test(line)).length, 1, waiting.join("\n"));
    assert.deepEqual(decisions(), []);
  });
});

describe("clean", () => {
  const list = (prefix: string, count: number): string[] => Array.from({ length: count }, (_, at) => `${prefix} entry ${at + 1}.`);
  /** Writes the verdicts of every clean brief: `verdicts` maps the text of a sentence to the lines of its verdict, `<n>` its number. */
  function judge(sent: Sent[], verdicts: Record<string, string[]>): void {
    for (const each of sent) {
      const lines = valuesOf(each.brief, "sentence").flatMap((line) => {
        const [n, , ...said] = line.split(" | ");
        return (verdicts[said.join(" | ")] ?? []).map((verdict) => verdict.replace("<n>", n));
      });
      note(each, ...lines);
    }
  }
  const fileQuestion = (all: Question[], file: string): Question => questionWith(all, `file: ${file}`);
  /** The numbered lines of a file question, with the `as:` lines under them. */
  const listed = (question: Question): string[] => question.lines.filter((line) => /^\d+\. |^ {2}as: /.test(line));
  const FILE_OPTIONS = "apply,drop:<i>,own,later";
  const TOPIC = "Keep the retries of the gateway under three, since it bans the client.";

  it("judges every entry, at most 40 a brief, a file never split, the numbers running on", () => {
    repo({ [`${RULES}/a.md`]: rule(["src/**"], ...list("A", 45)), [`${RULES}/b.md`]: rule(["src/**"], ...list("B", 25)), [`${RULES}/c.md`]: rule(["src/**"], ...list("C", 20)), [`${RULES}/d.md`]: rule(["src/**"], ...list("D", 10)), [`${RULES}/e.md`]: "# Nothing here\n", "CLAUDE.md": "- Root entry.\n", ".claude/CLAUDE.md": "- Project entry.\n", ".claude/rules/team.md": "- Team entry.\n" });
    const sent = agents(start("clean"));
    assert.ok(sent.every((each) => each.agent === "viber:memory-analyst" && modeOf(each) === "clean" && firstOf(each.brief, "checks") === "off"));
    assert.deepEqual(sent.map((each) => firstOf(each.brief, "note")), [1, 2, 3].map((k) => `${dir}/${WORK}/clean-${k}-note.md`));
    assert.match(fs.readFileSync(firstOf(sent[0].prompt, "prompts"), "utf-8"), /^## Clean\n[^]*^## The sentence of an entry$/m);
    const files = (each: Sent): string[] => [...new Set(valuesOf(each.brief, "sentence").map((line) => line.split(" | ")[1]))];
    assert.deepEqual(sent.map(files), [[`${RULES}/a.md`], [`${RULES}/b.md`], [`${RULES}/c.md`, `${RULES}/d.md`]]);
    assert.deepEqual(sent.flatMap((each) => valuesOf(each.brief, "sentence").map((line) => Number(line.split(" | ")[0]))), Array.from({ length: 100 }, (_, at) => at + 1));
    assert.equal(valuesOf(sent[2].brief, "sentence")[20], `91 | ${RULES}/d.md | D entry 1.`);
  });

  it("asks one question per file with its entries numbered; apply drops, rewrites and splits them, moves those of a topic file to the CLAUDE.md beside it and deletes a file left empty", () => {
    const keep = "Keep me as I am, since the gateway reuses tokens.";
    const mixed = ["Drop me please.", keep, "Split me into two facts.", "Nobody judges me.", "A check could take me."];
    const rooted = "Take the release lock before a deploy, since two deploys corrupt the bucket.";
    repo({
      [`${RULES}/mixed.md`]: rule(["src/**"], ...mixed),
      [`${RULES}/gone.md`]: rule(["src/**"], "Only dropped entry."),
      [`${RULES}/check-a.md`]: "Check rule a.\n",
      [`${RULES}/check-b.md`]: "Check rule b.\n",
      [`${RULES}/check-lost.md`]: "Rule of a check that is gone.\n",
      [`${DEFS}/a.mts`]: checkOf("a"),
      [`${DEFS}/b.mts`]: checkOf("b"),
      ".claude/checks/findings.md": "# Findings\n",
      "src/CLAUDE.api.md": `- ${TOPIC}\n- Topic entry to drop.\n`,
      "lib/x.ts": "x\n",
      "lib/CLAUDE.md": "# lib\n\n- Lib entry stays.\n",
      "lib/CLAUDE.db.md": "- Db entry in its old form.\n",
      "CLAUDE.md": "- Root entry.\n",
      "CLAUDE.release.md": "- Root topic entry in its old form.\n",
      ".claude/CLAUDE.md": "- Project entry.\n",
      ".claude/rules/team.md": "- Team entry.\n",
    });
    const sent = agents(start("clean"));
    assert.ok(!exists(".claude/checks/findings.md"));
    assert.equal(sent.length, 1);
    assert.ok(!sent[0].brief.some((line) => /Root entry\.|Project entry|Team entry|Check rule/.test(line)));
    judge(sent, {
      "Drop me please.": ["DROP | <n> | a comment tells it"],
      [keep]: [`KEEP | <n> | ${keep}`],
      "Split me into two facts.": ["- KEEP | <n> | Close the pool on exit, since the driver leaks sockets.", "KEEP | <n> | Open one pool a process, since the database caps the connections."],
      "A check could take me.": ["CHECK | <n> | Catch each call of the legacy client."],
      "Only dropped entry.": ["DROP | <n> | its subject is gone"],
      [TOPIC]: [`KEEP | <n> | ${TOPIC}`],
      "Topic entry to drop.": ["DROP | <n> | the code tells it"],
      "Lib entry stays.": ["KEEP | <n> | Lib entry stays."],
      "Db entry in its old form.": ["KEEP | <n> | Take the database lock before a migration, since two runs corrupt the history."],
      "Root topic entry in its old form.": [`KEEP | <n> | ${rooted}`],
    });
    const before = tree(".temp");
    const { head, all } = asked(next());
    assert.deepEqual(tree(".temp"), before);
    assert.deepEqual(head, ["entries kept by what is listed: 10 of 20"]);
    assert.deepEqual(all.map((question) => question.what), [...Array.from({ length: 7 }, () => "file"), "rule files of checks"]);
    for (const question of all.slice(0, 7)) assert.deepEqual([question.options.join(), question.recommended], [FILE_OPTIONS, "apply"]);
    assert.deepEqual([all[7].options.join(), all[7].recommended], ["yes,later", "yes"]);
    assert.ok(all[7].lines.some((line) => line.includes("check-a.md") && line.includes("check-b.md") && !line.includes("check-lost.md")));
    assert.deepEqual(listed(fileQuestion(all, `${RULES}/mixed.md`)), [
      "1. drop: Drop me please. - a comment tells it",
      `2. keep: ${keep}`,
      "3. rewrite: Split me into two facts.",
      "  as: Close the pool on exit, since the driver leaks sockets.",
      "  as: Open one pool a process, since the database caps the connections.",
      "4. left: Nobody judges me. - no verdict was given",
      "5. left: A check could take me. - a check could take its place once the runner is installed: run /viber:setup",
    ]);
    assert.deepEqual(listed(fileQuestion(all, `${RULES}/check-lost.md`)), ["1. left: Rule of a check that is gone. - no verdict was given"]);
    assert.ok(fileQuestion(all, "src/CLAUDE.api.md").lines.some((line) => line.includes("moves to src/CLAUDE.md")));
    assert.ok(!fileQuestion(all, "CLAUDE.release.md").lines.some((line) => line.includes("moves to")));

    const report = answer(...all.map((question) => `${question.n}=${question.recommended}`));
    assert.equal(text(`${RULES}/mixed.md`), rule(["src/**"], keep, "Close the pool on exit, since the driver leaks sockets.", "Open one pool a process, since the database caps the connections.", "Nobody judges me.", "A check could take me."));
    assert.ok(!exists(`${RULES}/gone.md`) && !exists("src/CLAUDE.api.md") && !exists("lib/CLAUDE.db.md") && !exists(`${RULES}/check-a.md`) && !exists(`${RULES}/check-b.md`));
    assert.equal(text(`${RULES}/check-lost.md`), "Rule of a check that is gone.\n");
    assert.equal(text("src/CLAUDE.md"), `- ${TOPIC}\n`);
    assert.equal(text("lib/CLAUDE.md"), "# lib\n\n- Lib entry stays.\n- Take the database lock before a migration, since two runs corrupt the history.\n");
    assert.equal(text("CLAUDE.release.md"), `- ${rooted}\n`);
    assert.equal(text("CLAUDE.md"), "- Root entry.\n");
    assert.equal(text(".claude/CLAUDE.md"), "- Project entry.\n");
    assert.equal(text(".claude/rules/team.md"), "- Team entry.\n");
    assert.deepEqual(section(report, "Entries"), ["10 of 20"]);
    for (const heading of ["Removed", "Rewritten", "Kept", "Left as it is"]) assert.ok(section(report, heading).length > 0, heading);
    assert.ok(section(report, "Removed").some((line) => line.includes("findings.md")));
    assert.deepEqual(decisions(), []);
    assert.deepEqual(next(), report);
    assert.deepEqual((text(`${WORK}/report.md`) ?? "").split("\n").filter((line) => line !== ""), report.slice(1));
  });

  it("tells how far what is listed is over the limit; drop:<i> applies and drops the entries of these numbers too, whatever their verdict; a bad number changes nothing", () => {
    const entries = list("Many", 22);
    repo({ [`${RULES}/many.md`]: rule(["src/**"], ...entries), [`${RULES}/check-a.md`]: "Check rule a.\n", [`${DEFS}/a.mts`]: checkOf("a") });
    const sent = agents(start("clean"));
    judge(sent, { "Many entry 1.": ["KEEP | <n> | Close the pool on exit, since the driver leaks sockets."], "Many entry 2.": ["KEEP | <n> | Open one pool a process, since the database caps the connections."] });
    const { head, all } = asked(next());
    assert.equal(head[0], "entries kept by what is listed: 22 of 20");
    assert.equal(head.length, 2);
    assert.match(head[1], /^That is 2 over the limit: /);
    assert.deepEqual(all.map((question) => question.options.join()), [FILE_OPTIONS, "yes,later"]);
    const before = tree();
    for (const bad of ["1=drop:23", "1=drop:0", "1=drop:", "1=drop:x", "1=drop:1,,2", "1=drop:1,23", "1=drop: 1", "2=drop:1", "1=drop:1 2"]) {
      assert.equal(call("answer", ID, bad).status, 2, bad);
      assert.deepEqual(tree(), before, bad);
    }
    const report = answer("1=drop:1,4");
    assert.equal(text(`${RULES}/many.md`), rule(["src/**"], "Open one pool a process, since the database caps the connections.", "Many entry 3.", ...entries.slice(4)));
    assert.deepEqual(section(report, "Entries"), ["20 of 20"]);
    assert.ok(exists(`${RULES}/check-a.md`));
    assert.equal(section(report, "Removed").filter((line) => line.startsWith(`${RULES}/many.md: `)).length, 2);
  });

  it("of two verdicts on a sentence the one written last holds, KEEP lines in a row adding up", () => {
    const names = ["Dropped then kept.", "Kept then dropped.", "Kept twice in a row.", "Kept off the form, then dropped.", "Kept, dropped, kept anew.", "Checked then dropped."];
    const [a, b, c, d] = ["Close the pool on exit, since the driver leaks sockets.", "Open one pool a process, since the database caps the connections.", "Take the release lock before a deploy, since two deploys corrupt the bucket.", "Renew the token before it ends, since the gateway drops the session."];
    repo({ [`${RULES}/one.md`]: rule(["src/**"], ...names) });
    const sent = agents(start("clean"));
    judge(sent, {
      [names[0]]: ["DROP | <n> | gone", `KEEP | <n> | ${a}`],
      [names[1]]: [`KEEP | <n> | ${a}`, "DROP | <n> | the code tells it"],
      [names[2]]: [`KEEP | <n> | ${b}`, `KEEP | <n> | ${c}`],
      [names[3]]: ["KEEP | <n> | Never call retry() by hand.", "DROP | <n> | a test shows it"],
      [names[4]]: [`KEEP | <n> | ${a}`, "DROP | <n> | gone", `KEEP | <n> | ${d}`],
      [names[5]]: ["CHECK | <n> | Catch it.", "DROP | <n> | the linter has it"],
    });
    const { all } = asked(next());
    assert.deepEqual(listed(all[0]), [
      `1. rewrite: ${names[0]}`,
      `  as: ${a}`,
      `2. drop: ${names[1]} - the code tells it`,
      `3. rewrite: ${names[2]}`,
      `  as: ${b}`,
      `  as: ${c}`,
      `4. drop: ${names[3]} - a test shows it`,
      `5. rewrite: ${names[4]}`,
      `  as: ${d}`,
      `6. drop: ${names[5]} - the linter has it`,
    ]);
    answer("1=apply");
    assert.equal(text(`${RULES}/one.md`), rule(["src/**"], a, b, c, d));
  });

  it("own makes a file the user's: never judged, audited or counted again; later and no answer change nothing; the decision of another session made meanwhile stays", () => {
    repo({ [`${RULES}/one.md`]: rule(["src/**"], "First entry."), [`${RULES}/two.md`]: rule(["src/**"], "Second entry."), [`${RULES}/three.md`]: rule(["src/**"], "Third entry."), [`${RULES}/check-a.md`]: "Check rule a.\n", [`${DEFS}/a.mts`]: checkOf("a") });
    const sent = agents(start("clean"));
    judge(sent, { "First entry.": ["DROP | <n> | gone"], "Second entry.": ["DROP | <n> | gone"], "Third entry.": ["DROP | <n> | gone"] });
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => question.what), ["file", "file", "file", "rule files of checks"]);
    assert.equal(call("answer", ID, "4=apply").status, 2);
    const other = decided("other-session-class", "rejected", "-", "-", day());
    put({ [`${LOG}/decisions-other-session.md`]: `${other}\n` });
    const before = tree(".temp", `${LOG}/decisions-other-session.md`);
    const report = answer(`${fileQuestion(all, `${RULES}/one.md`).n}=own`, `${fileQuestion(all, `${RULES}/two.md`).n}=later`);
    assert.deepEqual(decisions(), [`${RULES}/one.md | own | - | - | ${day()}`, other.slice(2)]);
    assert.equal(decisionFiles().length, 1);
    assert.deepEqual(tree(".temp", `${LOG}/${decisionFiles()[0]}`), before);
    assert.deepEqual(section(report, "Your own files"), [`${RULES}/one.md`]);
    assert.deepEqual(section(report, "Entries"), ["2 of 20"]);
    assert.equal(call("answer", ID, "1=own").status, 2);

    const again = agents(start("clean"));
    assert.deepEqual(again.flatMap((each) => valuesOf(each.brief, "sentence")), [`1 | ${RULES}/three.md | Third entry.`, `2 | ${RULES}/two.md | Second entry.`]);
    const audit = agents(start());
    assert.deepEqual(valuesOf(ofMode(audit, "entries").brief, "entry"), [`1 | ${RULES}/three.md | Third entry.`, `2 | ${RULES}/two.md | Second entry.`]);
    assert.deepEqual(section(next(), "Entries"), ["2 of 20"]);
    assert.deepEqual(decisions(), [`${RULES}/one.md | own | - | - | ${day()}`, other.slice(2)]);
  });

  it("a topic file applied and the CLAUDE.md beside it taken as the user's own in one answer: nothing is written to that CLAUDE.md, the kept sentence stays where it is", () => {
    repo({ "src/CLAUDE.md": "- Mine from now on.\n", "src/CLAUDE.api.md": `- ${TOPIC}\n- Topic entry to drop.\n` });
    const sent = agents(start("clean"));
    judge(sent, { [TOPIC]: [`KEEP | <n> | ${TOPIC}`], "Topic entry to drop.": ["DROP | <n> | gone"], "Mine from now on.": ["DROP | <n> | gone"] });
    const { all } = asked(next());
    assert.ok(fileQuestion(all, "src/CLAUDE.api.md").n < fileQuestion(all, "src/CLAUDE.md").n);
    answer(`${fileQuestion(all, "src/CLAUDE.api.md").n}=apply`, `${fileQuestion(all, "src/CLAUDE.md").n}=own`);
    assert.equal(text("src/CLAUDE.md"), "- Mine from now on.\n");
    assert.equal(text("src/CLAUDE.api.md"), `- ${TOPIC}\n`);
    assert.deepEqual(decisions(), [`src/CLAUDE.md | own | - | - | ${day()}`]);
  });

  it("a KEEP whose sentence is off the form goes back once with its number and the reason; still off, its entry is left as it is", () => {
    repo({ "src/b.ts": "export function parseInput(): void {}\n", [`${RULES}/one.md`]: rule(["src/**"], "First entry.", "Second entry.", "Third entry.") });
    const sent = agents(start("clean"));
    judge(sent, { "First entry.": ["KEEP | <n> | Never call retry() by hand."], "Second entry.": ["KEEP | <n> | Never call parseInput twice, since the gateway reuses tokens."], "Third entry.": ["KEEP | <n> | Third entry."] });
    const lines = next();
    assert.deepEqual(lines, [`AGENT: viber:memory-analyst | prompts: ${firstOf(sent[0].prompt, "prompts")} | brief: ${firstOf(sent[0].prompt, "brief")} | back: ${dir}/${WORK}/clean-1-back.md`]);
    assert.match(fs.readFileSync(firstOf(sent[0].prompt, "prompts"), "utf-8"), /^## Clean\n[^]*^## Back$/m);
    assert.deepEqual(agents(lines)[0].brief, sent[0].brief);
    const back = (text(`${WORK}/clean-1-back.md`) ?? "").split("\n").filter((line) => line !== "");
    assert.equal(back.length, 2);
    assert.match(back[0], /^1 \| .*code characters/);
    assert.match(back[1], /^2 \| .*parseInput/);

    judge(sent, { "First entry.": ["KEEP | <n> | Never call retry() by hand."], "Second entry.": ["KEEP | <n> | Never parse the input twice, since the gateway reuses tokens."], "Third entry.": ["KEEP | <n> | Third entry."] });
    const { all } = asked(next());
    assert.equal(all.length, 1);
    const shown = listed(all[0]);
    assert.match(shown[0], /^1\. left: First entry\. - /);
    assert.deepEqual(shown.slice(1), ["2. rewrite: Second entry.", "  as: Never parse the input twice, since the gateway reuses tokens.", "3. keep: Third entry."]);
    answer("1=apply");
    assert.equal(text(`${RULES}/one.md`), rule(["src/**"], "First entry.", "Never parse the input twice, since the gateway reuses tokens.", "Third entry."));
  });

  it("leaves a file with uncommitted changes alone: a rule, a rule file of a check and the registry", () => {
    repo({ [`${RULES}/clean.md`]: rule(["src/**"], "Clean entry."), [`${RULES}/dirty.md`]: rule(["src/**"], "Dirty entry."), [`${RULES}/check-a.md`]: "Check rule a.\n", [`${DEFS}/a.mts`]: checkOf("a"), ".claude/checks/findings.md": "# Findings\n" });
    put({ [`${RULES}/dirty.md`]: rule(["src/**"], "Dirty entry, reworded."), [`${RULES}/check-a.md`]: "Check rule a, reworded.\n", ".claude/checks/findings.md": "# Findings\n\n- mine\n", [`${RULES}/new.md`]: "- Not committed yet.\n" });
    const before = tree(".temp");
    const sent = agents(start("clean"));
    assert.deepEqual(sent.flatMap((each) => valuesOf(each.brief, "sentence")), [`1 | ${RULES}/clean.md | Clean entry.`]);
    const { all } = asked(next());
    assert.deepEqual(all.map((question) => question.what), ["file"]);
    const report = answer("1=apply");
    assert.deepEqual(tree(".temp"), before);
    const kept = section(report, "Left as it is");
    for (const path of [`${RULES}/dirty.md`, `${RULES}/check-a.md`, ".claude/checks/findings.md", `${RULES}/new.md`]) assert.ok(kept.some((line) => line.startsWith(`${path}: `) && line.includes("uncommitted")), `${path} in ${kept.join("; ")}`);
    assert.deepEqual(section(report, "Entries"), ["3 of 20"]);
  });

  it("a file the user changed between the questions and the answer is neither written nor removed, and is named", () => {
    repo({
      [`${RULES}/edited.md`]: rule(["src/**"], "Entry to drop.", "Entry to keep."),
      [`${RULES}/steady.md`]: rule(["src/**"], "Steady entry to drop.", "Steady entry to keep."),
      [`${RULES}/check-a.md`]: "Check rule a.\n",
      [`${RULES}/check-b.md`]: "Check rule b.\n",
      [`${DEFS}/a.mts`]: checkOf("a"),
      [`${DEFS}/b.mts`]: checkOf("b"),
      "src/CLAUDE.md": "- Node entry.\n",
      "src/CLAUDE.api.md": `- ${TOPIC}\n`,
    });
    const sent = agents(start("clean"));
    judge(sent, { "Entry to drop.": ["DROP | <n> | gone"], "Steady entry to drop.": ["DROP | <n> | gone"], [TOPIC]: [`KEEP | <n> | ${TOPIC}`], "Node entry.": ["KEEP | <n> | Node entry."] });
    const { all } = asked(next());
    const mine = { [`${RULES}/edited.md`]: rule(["src/**"], "Entry to drop.", "Entry to keep.", "Added by hand."), [`${RULES}/check-a.md`]: "Check rule a, reworded.\n", "src/CLAUDE.md": "- Node entry.\n- Added by hand.\n" };
    put(mine);
    const report = answer(...all.map((question) => `${question.n}=${question.recommended}`));
    for (const [path, said] of Object.entries(mine)) assert.equal(text(path), said, path);
    assert.equal(text(`${RULES}/steady.md`), rule(["src/**"], "Steady entry to keep."));
    assert.ok(!exists(`${RULES}/check-b.md`));
    assert.equal(text("src/CLAUDE.api.md"), `- ${TOPIC}\n`);
    const kept = section(report, "Left as it is");
    for (const path of [`${RULES}/edited.md`, `${RULES}/check-a.md`]) assert.ok(kept.some((line) => line.startsWith(`${path}: `) && line.includes("meanwhile")), `${path} in ${kept.join("; ")}`);
  });

  it("with the runner a CHECK is an order to the check-writer: its entry goes once a check covers all of it, and stays when one covers a part or none", () => {
    const entries = ["Never call the legacy client in src.", "Keep the retries under three.", "Nobody writes a check of me."];
    repo({ ...LEGACY, [`${RULES}/api.md`]: rule(["src/**"], ...entries) });
    const sent = agents(start("clean"));
    assert.equal(firstOf(sent[0].brief, "checks"), "on");
    judge(sent, Object.fromEntries(entries.map((entry) => [entry, ["CHECK | <n> | Catch what breaks it."]])));
    const { all } = asked(next());
    assert.deepEqual(listed(all[0]), entries.map((entry, at) => `${at + 1}. check: ${entry} - Catch what breaks it.`));
    const [writer, ...more] = agents(answer("1=apply"));
    assert.deepEqual([writer.agent, more.length], ["viber:check-writer", 0]);
    assert.deepEqual(valuesOf(writer.brief, "candidate").map((line) => [line.split(" | ")[0], entries.some((entry) => line.includes(entry)) && line.includes(`${RULES}/api.md`)]), [["1", true], ["2", true], ["3", true]]);
    assert.equal(text(`${RULES}/api.md`), rule(["src/**"], ...entries));
    put({ [`${DEFS}/no-legacy.mts`]: checkOf("legacy", `{ "src/a.ts": 1 }`) });
    note(writer, "added: no-legacy | known: 1", "covers: 1 | `no-legacy` | all", "covers: 2 | no-legacy | the count in src alone");
    const report = next();
    assert.equal(text(`${RULES}/api.md`), rule(["src/**"], entries[1], entries[2]));
    assert.equal(section(report, "Removed").length, 1);
    assert.match(section(report, "Removed")[0], /Never call the legacy client in src\..*no-legacy/);
    assert.equal(section(report, "Left as it is").length, 2);
    assert.deepEqual(section(report, "Checks"), ["added: no-legacy | known: 1"]);
    assert.deepEqual(section(report, "Entries"), ["2 of 20"]);
  });

  it("the decision that holds a class by an entry follows the entry to its new words and its new file, so the next review keeps it", () => {
    const [held, moved] = ["Never cache a session token.", "Never log a session token."];
    const [anew, there] = ["Never cache a token of a session, since the gateway hands it to the next user.", "Never log a token of a session, since the log is shipped abroad."];
    repo({
      [`${RULES}/tokens.md`]: rule(["src/**"], held, "Another entry."),
      "src/CLAUDE.api.md": `- ${moved}\n`,
      ...logOf([decided("stale-cache-entry", "prose", `${RULES}/tokens.md`, held, day(-20)), decided("token-in-logs", "prose", "src/CLAUDE.api.md", moved, day(-20)), row("after", 1, { class: "other-free-class" })]),
    });
    const sent = agents(start("clean"));
    judge(sent, { [held]: [`KEEP | <n> | ${anew}`], "Another entry.": ["KEEP | <n> | Another entry."], [moved]: [`KEEP | <n> | ${there}`] });
    const { all } = asked(next());
    answer(...all.map((question) => `${question.n}=apply`));
    assert.equal(text(`${RULES}/tokens.md`), rule(["src/**"], anew, "Another entry."));
    assert.equal(text("src/CLAUDE.md"), `- ${there}\n`);
    const expected = [`stale-cache-entry | prose | ${RULES}/tokens.md | ${anew} | ${day(-20)}`, `token-in-logs | prose | src/CLAUDE.md | ${there} | ${day(-20)}`];
    assert.deepEqual(decisions(), expected);
    start();
    assert.deepEqual(decisions(), expected);
  });

  /** Cleans a repository whose one topic file holds an entry that is kept, and applies it. */
  function moved(file = "src/CLAUDE.api.md"): void {
    const sent = agents(start("clean"));
    judge(sent, { [TOPIC]: [`KEEP | <n> | ${TOPIC}`] });
    const { all } = asked(next());
    answer(...all.filter((question) => question.lines.includes(`file: ${file}`)).map((question) => `${question.n}=apply`));
  }

  it("a kept sentence of a topic file is not written into a CLAUDE.md that had uncommitted changes when the run began: it stays where it is", () => {
    repo({ "src/CLAUDE.md": "- Committed entry.\n", "src/CLAUDE.api.md": `- ${TOPIC}\n` });
    put({ "src/CLAUDE.md": "- Committed entry, reworded by hand.\n" });
    moved();
    assert.equal(text("src/CLAUDE.md"), "- Committed entry, reworded by hand.\n");
    assert.equal(text("src/CLAUDE.api.md"), `- ${TOPIC}\n`);
  });

  it("a kept sentence of a topic file is not written into a CLAUDE.md the user called his own: it stays where it is", () => {
    repo({ "src/CLAUDE.md": "- Mine alone.\n", "src/CLAUDE.api.md": `- ${TOPIC}\n`, ...logOf([decided("src/CLAUDE.md", "own", "-", "-", day(-3))]) });
    moved();
    assert.equal(text("src/CLAUDE.md"), "- Mine alone.\n");
    assert.equal(text("src/CLAUDE.api.md"), `- ${TOPIC}\n`);
  });

  it("a CLAUDE file of .claude, the memory of the whole project and a topic file beside it, is never judged or changed", () => {
    repo({ ".claude/CLAUDE.md": "- Project entry.\n", ".claude/CLAUDE.api.md": `- ${TOPIC}\n` });
    assert.deepEqual(start("clean"), ["REPORT", "# Memory clean report", "## Entries", "- 0 of 20"]);
    assert.equal(text(".claude/CLAUDE.md"), "- Project entry.\n");
    assert.equal(text(".claude/CLAUDE.api.md"), `- ${TOPIC}\n`);
  });

  it("with nothing to judge reports at once and asks nothing", () => {
    repo({ "CLAUDE.md": "- Root entry.\n", ".claude/CLAUDE.md": "- Project entry.\n" });
    const report = start("clean");
    assert.deepEqual(report, ["REPORT", "# Memory clean report", "## Entries", "- 0 of 20"]);
    assert.deepEqual(status(), []);
  });
});
