/*
 * run.test.mts - runs every verification of this repository, in GitHub Actions only,
 * and reports the red ones in one issue:
 *
 *   node --test .claude/verification/run.test.mts
 *
 * A verification is a file .claude/verification/defs/<kind>-<slug>.mts whose default
 * export is a `Verification`. Node 22.18+ runs it directly: erasable TypeScript only,
 * and imports only of `node:` modules.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

export interface Verification {
  /** The reason: what breaks when the verified rule is broken, one sentence. */
  why: string;
  /** The prefix of the file name. `property`, `fuzz` and `contract` run first on their broken stand-in. */
  kind: "property" | "fuzz" | "contract" | "smoke" | "e2e";
  /** One shell command, run from the repository root. */
  run: string;
}

type Mode = "broken" | "1";

interface Red {
  id: string;
  why?: string;
  problem: string;
  /** The last 20 lines the failing command printed. */
  output?: string;
}

const ROOT = join(import.meta.dirname, "..", "..");
const DEFS = join(import.meta.dirname, "defs");
const KINDS = ["property", "fuzz", "contract", "smoke", "e2e"];
const WITH_STAND_IN = ["property", "fuzz", "contract"];
/** Fixed: a command that runs longer is stopped and its definition is red. */
const LIMIT_MS = 30 * 60 * 1000;
/** Fixed: no command starts once the run is this old, so the job ends inside the 6 hours GitHub gives it. */
const BUDGET_MS = 5 * 60 * 60 * 1000;
const STARTED = Date.now();
const WINDOWS = process.platform === "win32";
const MARKER = /<!-- viber:verification (.*?) -->/g;
/** An issue body holds 65536 characters. */
const REPORT_ROOM = 60_000;
const OUTPUT_ROOM = 4_000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const reasonOf = (error: unknown): string => (error instanceof Error ? [error.message, ...(error.cause instanceof Error ? [error.cause.message] : [])].join(": ") : String(error));

const reds: Red[] = [];

function fail(lines: string[]): never {
  const error = new Error(lines.join("\n"));
  // The place in this runner says nothing about the verification.
  error.stack = error.message;
  throw error;
}

function contractProblems(id: string, found: unknown): string[] {
  if (!isObject(found)) return ["the default export must be an object that holds the verification"];
  const problems: string[] = [];
  if (!isText(found.why)) problems.push("field `why` must be a text that is not empty");
  if (!KINDS.includes(found.kind as string)) problems.push(`field \`kind\` must be one of ${KINDS.join(", ")}`);
  else if (!new RegExp(`^${found.kind}-[a-z0-9-]+$`).test(id)) problems.push(`the file name must be \`${found.kind}-<slug>.mts\`, the slug of lowercase letters, digits and hyphens`);
  if (!isText(found.run)) problems.push("field `run` must be a command that is not empty");
  return problems;
}

/** Kills the command with every process it started: a shell alone would leave them running. */
function stop(child: ChildProcess): void {
  if (child.pid === undefined) return;
  if (WINDOWS) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  else {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }
  }
}

interface Done {
  code: number | null;
  signal: string | null;
  stopped: boolean;
  /** The end of what it printed, standard output and error in the order they came. */
  output: string;
}

function execute(command: string, mode: Mode): Promise<Done> {
  return new Promise((resolve) => {
    const env: NodeJS.ProcessEnv = { ...process.env, VIBER_VERIFICATION: mode };
    // Set by the `node --test` that runs this file: with it a `node --test` of the command runs nothing and exits 0.
    delete env.NODE_TEST_CONTEXT;
    console.log(`\n$ VIBER_VERIFICATION=${mode} ${command}`);
    const child = spawn(command, { cwd: ROOT, env, shell: true, detached: !WINDOWS, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    let stopped = false;
    const end = (code: number | null, signal: string | null): void => {
      clearTimeout(timer);
      resolve({ code, signal, stopped, output });
    };
    const timer = setTimeout(() => {
      stopped = true;
      stop(child);
      // A process that outlives the kill keeps the pipes open: the run goes on without it.
      for (const stream of [child.stdout, child.stderr]) stream?.destroy();
      child.unref();
      end(null, null);
    }, LIMIT_MS);
    for (const stream of [child.stdout, child.stderr]) {
      stream?.setEncoding("utf-8").on("data", (chunk: string) => {
        process.stdout.write(chunk);
        output = (output + chunk).slice(-10 * OUTPUT_ROOM);
      });
    }
    child.on("error", (error) => {
      output += error.message;
      end(null, null);
    });
    child.on("close", end);
  });
}

/** What makes the definition red after this run of its command; undefined when it went as it must. */
function problemOf(command: string, mode: Mode, done: Done): string | undefined {
  const call = `\`VIBER_VERIFICATION=${mode} ${command}\``;
  if (done.stopped) return `${call} was stopped after ${LIMIT_MS / 60_000} minutes`;
  if (mode === "broken") return done.code === 0 ? `the test passed on its broken stand-in: ${call} ended with exit code 0` : undefined;
  if (done.code === 0) return undefined;
  return `${call} ended ${done.code === null ? `on ${done.signal ?? "an error"}` : `with exit code ${done.code}`}`;
}

/** The values the job holds as secrets: the token, and each variable its workflow sets from `secrets.`, line by line. */
function secrets(): string[] {
  const file = /^[^/]+\/[^/]+\/(.+)@/.exec(process.env.GITHUB_WORKFLOW_REF ?? "")?.[1] ?? ".github/workflows/viber-verification.yml";
  let workflow = "";
  try {
    workflow = readFileSync(join(ROOT, file), "utf-8");
  } catch {}
  const names = [...workflow.matchAll(/^\s*([A-Za-z_]\w*):.*\$\{\{\s*secrets\./gm)].map(([, name]) => name);
  const values = ["GITHUB_TOKEN", ...names].flatMap((name) => (process.env[name] ?? "").split(/\r?\n/));
  return [...new Set(values)].filter((value) => value.length >= 4).sort((a, b) => b.length - a.length);
}

const SECRETS = secrets();

/** The last 20 lines, without the escape sequences of colours and with every secret masked: an issue is not masked as the job's log is. */
function tail(output: string): string {
  const lines = SECRETS.reduce((text, value) => text.replaceAll(value, "***"), output).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").trimEnd().split(/\r?\n/);
  return lines.slice(-20).join("\n").slice(-OUTPUT_ROOM);
}

/** Loads the definition and runs it; what makes it red, undefined when it is green. */
async function redOf(id: string, name: string): Promise<Red | undefined> {
  let found: unknown;
  try {
    found = (await import(new URL(`defs/${encodeURIComponent(name)}`, import.meta.url).href)).default;
  } catch (error) {
    return { id, problem: `cannot be loaded: ${reasonOf(error)}` };
  }
  const problems = contractProblems(id, found);
  if (problems.length > 0) return { id, why: isObject(found) && isText(found.why) ? found.why : undefined, problem: problems.join("\n") };

  const { why, kind, run } = found as Verification;
  for (const mode of WITH_STAND_IN.includes(kind) ? (["broken", "1"] as const) : (["1"] as const)) {
    if (Date.now() - STARTED > BUDGET_MS) return { id, why, problem: `was not run: no command starts once the job is ${BUDGET_MS / 3_600_000} hours old` };
    const done = await execute(run, mode);
    const problem = problemOf(run, mode, done);
    if (problem !== undefined) return { id, why, problem, output: tail(done.output) };
  }
  return undefined;
}

function setting(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") throw new Error(`${name} is not set`);
  return value;
}

interface Written {
  body: string | null;
  user: { type: string } | null;
  author_association: string;
}

interface Issue extends Written {
  number: number;
  comments: number;
  pull_request?: unknown;
}

/** Written by the job or by someone who may write to the repository: a marker of anyone else is no marker. */
const trusted = ({ user, author_association }: Written): boolean => user?.type === "Bot" || ["OWNER", "MEMBER", "COLLABORATOR"].includes(author_association);

async function github(method: string, path: string, body?: Record<string, unknown>): Promise<unknown> {
  const response = await fetch(`${setting("GITHUB_API_URL")}/repos/${setting("GITHUB_REPOSITORY")}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${setting("GITHUB_TOKEN")}`,
      "content-type": "application/json",
      "user-agent": "viber-verification",
      "x-github-api-version": "2022-11-28",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await response.text();
  if (!response.ok) {
    let message = text;
    try {
      message = JSON.parse(text).message ?? text;
    } catch {}
    throw new Error(`GitHub answered ${response.status} to ${method} ${path}: ${message}`);
  }
  return text === "" ? null : JSON.parse(text);
}

/** The ids of the newest marker in the text; undefined with none. */
const idsIn = (text: string | null): string | undefined => [...(text ?? "").matchAll(MARKER)].at(-1)?.[1];

/** The open issue whose body carries the marker, opened by the job: GitHub picks its issues, so the others are never read. */
async function openIssue(): Promise<Issue | undefined> {
  for (let page = 1; ; page++) {
    const issues = (await github("GET", `/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100&page=${page}`)) as Issue[];
    const found = issues.find((issue) => issue.pull_request === undefined && trusted(issue) && idsIn(issue.body) !== undefined);
    if (found !== undefined || issues.length < 100) return found;
  }
}

/** The red ids of the run before: of the newest trusted comment that carries a marker, else of the body. */
async function idsBefore(issue: Issue): Promise<string | undefined> {
  for (let page = Math.ceil(issue.comments / 100); page >= 1; page--) {
    const comments = (await github("GET", `/issues/${issue.number}/comments?per_page=100&page=${page}`)) as Written[];
    for (const comment of comments.reverse()) {
      const ids = trusted(comment) ? idsIn(comment.body) : undefined;
      if (ids !== undefined) return ids;
    }
  }
  return idsIn(issue.body);
}

function sectionOf({ id, why, problem, output }: Red): string {
  // Longer than every run of backticks in the output, which so cannot end the block.
  const fence = "`".repeat(Math.max(3, ...[...(output ?? "").matchAll(/`+/g)].map(([ticks]) => ticks.length + 1)));
  return [`\n### ${id}\n`, ...(why === undefined ? [] : [why, ""]), problem, ...(output === undefined ? [] : ["", fence, output, fence]), ""].join("\n");
}

/** The marker stands last: a marker in the output of a command is never the newest. */
function reportOf(run: string, ids: string): string {
  let text = `Nightly verification failed: ${run}\n`;
  const left: string[] = [];
  for (const found of reds) {
    const section = sectionOf(found);
    if (text.length + section.length > REPORT_ROOM) left.push(found.id);
    else text += section;
  }
  if (left.length > 0) text += `\nAlso red, with no room here: ${left.join(", ")}\n`;
  return `${text}\n<!-- viber:verification ${ids} -->\n`;
}

async function report(): Promise<void> {
  const run = `${setting("GITHUB_SERVER_URL")}/${setting("GITHUB_REPOSITORY")}/actions/runs/${setting("GITHUB_RUN_ID")}`;
  const ids = reds.map(({ id }) => id).sort().join(",");
  const issue = await openIssue();
  if (reds.length === 0) {
    if (issue === undefined) return;
    await github("POST", `/issues/${issue.number}/comments`, { body: `Nightly verification passed: ${run}\n\n<!-- viber:verification  -->\n` });
    await github("PATCH", `/issues/${issue.number}`, { state: "closed" });
  } else if (issue === undefined) await github("POST", "/issues", { title: "Nightly verification failed", body: reportOf(run, ids) });
  else if ((await idsBefore(issue)) !== ids) await github("POST", `/issues/${issue.number}/comments`, { body: reportOf(run, ids) });
}

if (process.env.GITHUB_ACTIONS !== "true") {
  test("GitHub Actions", () => {
    fail(["The verification runs only in GitHub Actions: in a session the commands of its definitions would pass the user's deny rules by."]);
  });
} else {
  // The first verification creates the directory.
  const names = existsSync(DEFS) ? readdirSync(DEFS).filter((entry) => entry.endsWith(".mts")).sort() : [];

  for (const name of names) {
    const id = name.slice(0, -".mts".length);
    test(id, async () => {
      let found: Red | undefined;
      try {
        found = await redOf(id, name);
      } catch (error) {
        // Whatever fails here, the report must count the definition red.
        found = { id, problem: reasonOf(error) };
      }
      if (found === undefined) return;
      reds.push(found);
      fail([`verification ${id} fails`, ...(found.why === undefined ? [] : [`why: ${found.why}`]), found.problem, ...(found.output === undefined ? [] : [found.output])]);
    });
  }

  test("issue report", async () => {
    try {
      await report();
    } catch (error) {
      fail([`the issue report failed: ${reasonOf(error)}`]);
    }
  });
}
