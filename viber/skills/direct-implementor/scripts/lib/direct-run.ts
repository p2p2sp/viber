/*
 * direct-run.ts - one call of direct.ts: keeps what differed from HEAD before
 * the build, opens and closes the session's record of written files, words the
 * code review of the build's change or skips it and reads its result, puts the
 * checks the build changed back to HEAD, hands the commit skill the change the
 * build's agents left, names what the build left uncommitted and the checks its
 * coders reported as outdated. The contract lives in the header of ../direct.ts.
 */

import { CHECKS_DIR, isGuarded, outdatedSentences, restoreNotes, restoreSentences, restoreToHead, withOutdated, type Outdated } from "../../../../scripts/lib/checks.ts";
import { isIssueLink } from "../../../../scripts/lib/issue-link.ts";
import { closeRecord, isSafeId, openRecord, recordedPaths, recordFile } from "../../../../scripts/lib/session-record.ts";
import { withPrompts } from "../../../../scripts/lib/prompts.ts";
import { FIX_RUN_GOAL, TEST_RUN_GOAL } from "../../../../scripts/lib/final-test-run.ts";
import type { Tree } from "../../../full-planner/scripts/lib/ports.ts";
import { changePaths, commitLine, covers, leftLines, pathsOf, repoPath, runDirty } from "../../../simple-implementor/scripts/lib/simple-commit.ts";
import { REVIEW_FORMAT, reviewFindings } from "../../../simple-implementor/scripts/lib/simple-review.ts";
import { configPath, gatesLine } from "../../../full-implementor/scripts/lib/build-config.ts";
import { hintLines } from "../../../full-implementor/scripts/lib/build-hint.ts";
import { buildTimeLine } from "../../../full-implementor/scripts/lib/build-state.ts";
import type { Fs, Git } from "../../../full-implementor/scripts/lib/ports.ts";

const USAGE = ["usage: direct.sh <session-id> start <record-id> [MOCKUP] [<understanding>]", "       direct.sh <session-id> review [<FILES>]", "       direct.sh <session-id> done [<FILES> [BLOCKED] [LOST] [checks=<paths>] [<OUTDATED line>...] [<issue>...]]", "       direct.sh <session-id> committed"].join("\n");

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

interface Ports {
  fs: Fs;
  git: Git;
  tree: Tree;
  now?: () => Date;
}

interface State {
  /** The repo-relative paths that differed from HEAD at `start`: the user's own files. Null outside a git repository with a commit. */
  before: string[] | null;
  /** The session id keying the record of written files (`${CLAUDE_SESSION_ID}`). Absent in a state of an older version: no record. */
  record?: string;
  /** The repo-relative intent.md of the build, a path of the run. Absent with none. */
  understanding?: string;
  /** True when `start` was handed `MOCKUP`: the stages build against a mockup. Absent: no mockup. */
  mockup?: true;
  /** The paths of the FILES value of `done`. */
  reported: string[];
  /** The paths the record held at `done`. */
  recorded?: string[];
  /** The paths handed to the commit skill. */
  paths: string[];
  /** HEAD when they were handed over. */
  head: string;
  /** The time of `start`, ISO 8601. */
  started?: string;
  /** True when `done` was handed `BLOCKED`: the build did not finish, so no hint. Absent before `done`. */
  blocked?: boolean;
  /** The issues `done` was handed, in the order handed over. */
  issues?: string[];
  /** The restore notes of `done` (restoreNotes), each once; END words them. Absent before `done`. */
  checks?: string[];
  /** The checks the coders reported as outdated, each once. Absent: none, or before `done`. */
  outdated?: Outdated[];
  /** What the call `review` printed: the review asked for, or skipped. Absent: no such call. */
  review?: "asked" | "skipped";
  /** True when `done` was handed `LOST`: the review returned no numbers, its file may still hold findings. */
  reviewLost?: boolean;
}

/** One issue as `done` takes it: `#<n>` or a link to a GitHub issue. */
const isIssue = (arg: string): boolean => /^#\d+$/.test(arg) || isIssueLink(arg);

/** Stands for the `mockup:` line the caller adds: it chooses the prompts, its path is the caller's. */
const MOCKUP_LINE = "mockup: -";

/** The argument of `done` holding the checks the plan names. */
const NAMED = "checks=";

/** The level of the review: the first argument of code-review, else it reuses the level the user typed last. */
const REVIEW_LEVEL = "low";

/** Documentation and data: a change of such files alone is not reviewed. */
const NOT_REVIEWED = /\.(md|txt|json|ya?ml|toml|csv|svg|png|jpe?g|gif|webp|avif|bmp|ico|tiff?|heic)$/i;

/** What the review writes with no finding, so a file off the format is told from a clean result. */
const NO_FINDINGS = "No findings.";

/** The one line of arguments of code-review. `mixed`: the paths of `changed` the user had changed before the build. */
function reviewLine(changed: string[], mixed: string[], file: string, inGit: boolean): string {
  const what = inGit
    ? `the uncommitted change of these files against HEAD, a file HEAD lacks being new and reviewed whole, and no other uncommitted change: ${changed.join(", ")}`
    : `these files whole, as there is no git repository with a commit to compare with: ${changed.join(", ")}`;
  const users = mixed.length === 0 ? "" : ` (the user had changed these before the build, leave out what is the user's own earlier change: ${mixed.join(", ")})`;
  return `${REVIEW_LEVEL} review ${what}${users}; write the result to one markdown file at ${file}, ${REVIEW_FORMAT}, with no finding the one line \`${NO_FINDINGS}\`, and return only the number of findings and the number of them that are important`;
}

/** The END line on the review; none when the build never made the call. */
function reviewLines(state: State, file: string, text: string | null): string[] {
  if (state.review === undefined) return [];
  if (state.review === "skipped") return ["The code review was skipped: the build changed nothing but documentation or data."];
  const findings = reviewFindings(text);
  const clean = text !== null && (text.trim() === "" || /\bno findings\b/i.test(text));
  const important = findings.filter(({ severity }) => severity === "important").length;
  // The final coder fixes what the file holds, whether or not the review came to its end.
  if (state.reviewLost === true && important > 0) return [`The code review did not finish. Important findings its file already held, handed to the final coder: ${important}. Review file: ${file}`];
  if (state.reviewLost === true || (findings.length === 0 && !clean)) return ["The code review gave no result, so no finding was fixed."];
  return [`Review findings: ${findings.length}, important: ${important}. Review file: ${file}`];
}

const refuse = (text: string): Result => ({ stdout: "", stderr: `${text}\n`, exit: 2 });
const print = (...out: string[]): Result => ({ stdout: `${out.join("\n")}\n`, stderr: "", exit: 0 });

/** One call of direct.ts. Never throws. */
export function runDirect(argv: string[], rawCwd: string, ports: Ports): Result {
  const { fs, git, tree, now = () => new Date() } = ports;
  const word = argv[1] ?? "";
  if (!["start", "review", "done", "committed"].includes(word) || (word === "start" ? argv.length < 3 || argv.length > (argv[3] === "MOCKUP" ? 5 : 4) : word !== "done" && argv.length > (word === "review" ? 3 : 2))) return refuse(USAGE);
  const session = argv[0].trim();
  if (!isSafeId(session)) return refuse(`direct.sh: ${argv[0]} is no session id`);
  const record = word === "start" ? argv[2].trim() : "";
  if (word === "start" && recordFile("/", record) === null) return refuse(`direct.sh: ${argv[2]} is no session id`);
  const root = tree.root(rawCwd.replaceAll("\\", "/").replace(/\/$/, ""));
  const stateFile = `${root}/.temp/viber/${session}/direct/state.json`;
  const reviewFile = `${root}/.temp/viber/${session}/direct/code-review.md`;
  const dirty = (): string[] => runDirty(git.dirty(root, ["."]));
  // Each coder logs its runs to a directory of its own: stages built at once share no log number.
  const logs = `${root}/.temp/viber/${session}/direct/logs`;
  const coder = (step: string, lines: string[]): string[] => withPrompts("viber:simple-coder", lines, `${root}/.temp/viber/${session}/direct/prompts/${step}.md`, root, fs);
  const save = (state: State): boolean => fs.writeText(stateFile, `${JSON.stringify(state, null, 2)}\n`);
  const unsaved = (): Result => refuse(`direct.sh: cannot write ${stateFile}`);

  if (word === "start") {
    // No resume: a start replaces what an earlier build of this session kept.
    const understanding = repoPath(root, (argv[3] === "MOCKUP" ? argv[4] : argv[3]) ?? "");
    const before = git.head(root) === null ? null : dirty().filter((path) => path !== understanding);
    const state: State = { before, record, reported: [], paths: [], head: "", started: now().toISOString(), ...(understanding === null ? {} : { understanding }), ...(argv[3] === "MOCKUP" ? { mockup: true as const } : {}) };
    if (!save(state)) return unsaved();
    // Begun anew: a record a run left open with no END counts for nothing.
    return openRecord(fs, root, record) ? print("STARTED", ...coder("stage", state.mockup === true ? [MOCKUP_LINE] : []).slice(0, 1), `logs: ${logs}`) : refuse(`direct.sh: cannot write ${recordFile(root, record)}`);
  }

  let state: State | null = null;
  try {
    state = JSON.parse(fs.readText(stateFile) ?? "null");
  } catch {
    return refuse(`direct.sh: cannot read ${stateFile}`);
  }
  if (state === null) return refuse(`direct.sh: no build of this session: call 'direct.sh <session-id> start' first`);
  const { before } = state;
  const kept = state.understanding === undefined ? [] : [state.understanding];

  if (word === "review") {
    const own = [...pathsOf(root, argv[2] ?? ""), ...(state.record === undefined ? [] : recordedPaths(fs, root, state.record))];
    // With no commit to compare with, what the agents wrote or reported is the change.
    const all = before === null ? [...new Set(own)] : dirty().filter((path) => covers(own, path));
    const changed = all.filter((path) => !kept.includes(path));
    state.review = changed.every((path) => NOT_REVIEWED.test(path)) ? "skipped" : "asked";
    // The file of an earlier build of the session is no result of this one.
    fs.remove(reviewFile);
    if (!save(state)) return unsaved();
    const skipped = state.review === "skipped";
    // The coder that fixes the findings of a build against a mockup reads it too: the caller adds its line.
    const mockup = !skipped && state.mockup === true ? [MOCKUP_LINE] : [];
    const body = coder("final", [`goal: ${skipped ? TEST_RUN_GOAL : FIX_RUN_GOAL}`, ...(skipped ? [] : [`findings: ${reviewFile}`]), `before: ${stateFile}`, `logs: ${logs}/final`, ...gatesLine(root, fs.readText(configPath(root))), ...mockup]);
    const final = ["", "DISPATCH: viber:simple-coder", ...body.filter((line) => line !== MOCKUP_LINE)];
    if (skipped) return print("SKIPPED", ...final);
    return print("SKILL: code-review", reviewLine(changed, changed.filter((path) => before?.includes(path)), reviewFile, before !== null), ...final);
  }

  const time = buildTimeLine(state.started, now());
  const rest = argv.slice(3);
  if (word === "done") state.reviewLost = rest.includes("LOST");
  const review = reviewLines(state, reviewFile, fs.readText(reviewFile));
  // Every END closes the record: the hook then records nothing more for the session.
  const close = (): void => {
    if (state.record !== undefined) closeRecord(fs, root, state.record);
  };
  // A second `done` of one build keeps the reports of the first.
  const outdated = withOutdated(state.outdated ?? [], word === "done" ? argv.slice(2).join("\n") : "");
  if (outdated.length > 0) state.outdated = outdated;
  if (before === null) {
    close();
    return print("END", ...time, ...review, ...outdatedSentences(outdated), "No git repository with a commit: nothing is committed.");
  }
  // The hint of a build that did not end on `BLOCKED`, as the last lines: a branch of a type only (hintLines).
  const hint = (): string[] => (state.blocked === true ? [] : hintLines(fs.readText(configPath(root)), git.branch(root), state.issues ?? []));
  const end = (made: string): Result => {
    close();
    const own = [...state.reported, ...(state.recorded ?? []), ...kept];
    const checks = restoreSentences(state.checks ?? [], runDirty(git.dirty(root, [CHECKS_DIR])));
    return print("END", ...time, ...review, ...checks, ...outdatedSentences(outdated), made, ...leftLines(dirty(), before, own, state.paths), ...hint());
  };

  if (word === "committed") return end(state.paths.length === 0 ? "Nothing to commit." : commitLine("The change is", state.head, git.head(root)));
  state.reported = pathsOf(root, argv[2] ?? "");
  state.blocked = rest.includes("BLOCKED");
  state.issues = rest.filter(isIssue);
  state.recorded = state.record === undefined ? [] : recordedPaths(fs, root, state.record);
  // Before the change is read: a restored check no longer differs from HEAD, so it is in no commit.
  const named = argv.slice(2).filter((arg) => arg.startsWith(NAMED)).map((arg) => arg.slice(NAMED.length));
  const exempt = [...before, ...pathsOf(root, named.join(","))];
  // A second `done` of one build keeps the notes of the first.
  state.checks = [...new Set([...(state.checks ?? []), ...restoreNotes(restoreToHead(git, root, exempt, [...state.reported, ...state.recorded]))])];
  // Only the paths of the run's agents: the hook recorded it, a FILES: value names it or it is the understanding. Never a check git could not restore.
  state.paths = changePaths(dirty(), before, [...state.reported, ...state.recorded, ...kept]).filter((path) => !isGuarded(path, exempt));
  state.head = git.head(root) ?? "";
  if (!save(state)) return unsaved();
  return state.paths.length === 0 ? end("Nothing to commit.") : print("SKILL: viber:commit", state.paths.join(" "));
}
