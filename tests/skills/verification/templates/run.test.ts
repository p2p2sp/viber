/*
 * The template run.test.mts of the verification skill, copied alone into a fresh
 * repository and run by the command the nightly job runs. GitHub is a local HTTP
 * server reached through GITHUB_API_URL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const RUNNER = ".claude/verification/run.test.mts";
const DEFS = ".claude/verification/defs";
const TEMPLATE = fs.readFileSync(`${REPO}/viber/skills/verification/templates/run.test.mts`, "utf-8");
const TOKEN = "t0ken";
const WHY = "an order total is never negative.";
const RUN_URL = "https://github.test/o/r/actions/runs/77";

/** `node step.cjs <label> <exit on broken> <exit on 1>`: notes its call in calls.log of the directory it runs in. */
const STEP = `const [label, broken, real] = process.argv.slice(2);
const mode = process.env.VIBER_VERIFICATION;
require("node:fs").appendFileSync("calls.log", label + " " + mode + "\\n");
console.error(label + " ran as " + mode);
process.exitCode = Number(mode === "broken" ? broken : real);
`;

const marker = (ids: string): string => `<!-- viber:verification ${ids} -->`;

const def = (kind: string, run: string, why = WHY): string => `export default { why: ${JSON.stringify(why)}, kind: ${JSON.stringify(kind)}, run: ${JSON.stringify(run)} };\n`;

/** The definition `id`, whose command ends with these exit codes. */
const steps = (id: string, broken: number, real: number): Record<string, string> => ({ [`${DEFS}/${id}.mts`]: def(id.split("-")[0], `node step.cjs ${id} ${broken} ${real}`) });

/** Who wrote an issue or a comment: the job when not said. */
const AUTHORS = {
  job: { user: { login: "github-actions[bot]", type: "Bot" }, author_association: "NONE" },
  member: { user: { login: "ann", type: "User" }, author_association: "MEMBER" },
  stranger: { user: { login: "eve", type: "User" }, author_association: "NONE" },
};
type Author = keyof typeof AUTHORS;

interface FakeIssue {
  number: number;
  state: string;
  title: string;
  body: string | null;
  comments: string[];
  by?: Author;
  /** The author of the comment at an index. */
  commentsBy?: Record<number, Author>;
  pull_request?: object;
}

const issue = (number: number, body: string | null, more: Partial<FakeIssue> = {}): FakeIssue => ({ number, state: "open", title: "Nightly verification failed", body, comments: [], ...more });

interface FakeGithub {
  url: string;
  issues: FakeIssue[];
  /** `<method> <path>` of every request. */
  calls: string[];
  close(): Promise<void>;
}

/** The issues of the repository o/r behind the REST API; `refuse` answers every request of a known token with that status. */
async function fakeGithub(issues: FakeIssue[], refuse?: { status: number; message: string }): Promise<FakeGithub> {
  const calls: string[] = [];
  const server = http.createServer((request, response) => {
    let text = "";
    request.setEncoding("utf-8");
    request.on("data", (chunk) => (text += chunk));
    request.on("end", () => {
      const url = new URL(request.url ?? "", "http://fake");
      calls.push(`${request.method} ${url.pathname}`);
      const answer = (status: number, value: unknown): void => {
        response.writeHead(status, { "content-type": "application/json" });
        response.end(JSON.stringify(value));
      };
      const paged = <T>(all: T[]): T[] => {
        const [size, page] = [Number(url.searchParams.get("per_page") ?? 30), Number(url.searchParams.get("page") ?? 1)];
        return all.slice((page - 1) * size, page * size);
      };
      if (request.headers.authorization !== `Bearer ${TOKEN}`) return answer(401, { message: "Bad credentials" });
      if (refuse !== undefined) return answer(refuse.status, { message: refuse.message });
      const sent = text === "" ? {} : JSON.parse(text);
      const [path, number, comments] = /^\/repos\/o\/r\/issues(?:\/(\d+)(\/comments)?)?$/.exec(url.pathname) ?? [];
      const found = issues.find((one) => one.number === Number(number));
      if (path === undefined || (number !== undefined && found === undefined)) return answer(404, { message: "Not Found" });
      if (found === undefined) {
        if (request.method === "POST") {
          issues.push(issue(Math.max(0, ...issues.map((one) => one.number)) + 1, sent.body, { title: sent.title }));
          return answer(201, {});
        }
        // The newest first, as GitHub lists them.
        const open = issues.filter((one) => one.state === url.searchParams.get("state") && AUTHORS[one.by ?? "job"].user.login === (url.searchParams.get("creator") ?? AUTHORS[one.by ?? "job"].user.login)).sort((a, b) => b.number - a.number);
        return answer(200, paged(open).map((one) => ({ ...one, comments: one.comments.length, ...AUTHORS[one.by ?? "job"] })));
      }
      if (comments === undefined) {
        Object.assign(found, sent);
        return answer(200, {});
      }
      if (request.method === "POST") {
        found.comments.push(sent.body);
        return answer(201, {});
      }
      return answer(200, paged(found.comments.map((body, index) => ({ body, ...AUTHORS[found.commentsBy?.[index] ?? "job"] }))));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    issues,
    calls,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

interface Ran {
  status: number | null;
  output: string;
  /** The lines of calls.log: `<label> <mode>` of each command that ran, in order. */
  steps: string[];
  issues: FakeIssue[];
  /** The requests that change GitHub. */
  writes: string[];
  requests: string[];
}

interface Options {
  issues?: FakeIssue[];
  refuse?: { status: number; message: string };
  /** Replaces variables of the job; undefined removes one. */
  env?: Record<string, string | undefined>;
  template?: string;
  /** Reads the repository before it is removed. */
  inspect?: (dir: string) => void;
}

/** Runs the runner in a fresh repository of these files, as a job of GitHub Actions. */
async function run(files: Record<string, string>, options: Options = {}): Promise<Ran> {
  const dir = tempDir();
  const github = await fakeGithub(options.issues ?? [], options.refuse);
  try {
    writeFiles(dir, { [RUNNER]: options.template ?? TEMPLATE, "step.cjs": STEP, ...files });
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      GITHUB_ACTIONS: "true",
      GITHUB_TOKEN: TOKEN,
      GITHUB_REPOSITORY: "o/r",
      GITHUB_API_URL: github.url,
      GITHUB_SERVER_URL: "https://github.test",
      GITHUB_RUN_ID: "77",
      ...options.env,
    };
    // Set by the test run around this one: with it a nested `node --test` runs nothing and exits 0.
    delete env.NODE_TEST_CONTEXT;
    const child = spawn(process.execPath, ["--test", RUNNER], { cwd: dir, env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding("utf-8").on("data", (chunk: string) => (output += chunk));
    const status = await new Promise<number | null>((resolve) => child.on("close", resolve));
    options.inspect?.(dir);
    const log = `${dir}/calls.log`;
    const steps = fs.existsSync(log) ? fs.readFileSync(log, "utf-8").split("\n").filter((line) => line !== "") : [];
    return { status, output, steps, issues: github.issues, writes: github.calls.filter((call) => !call.startsWith("GET ")), requests: github.calls };
  } finally {
    await github.close();
    removeDir(dir);
  }
}

function assertHolds(output: string, texts: string[]): void {
  for (const text of texts) assert.ok(output.includes(text), `no "${text}" in:\n${output}`);
}

for (const value of [undefined, "false"]) {
  test(`with GITHUB_ACTIONS ${value} the run fails with one sentence, loads no definition and runs no command`, async () => {
    const loaded = `import { appendFileSync } from "node:fs";\nappendFileSync("calls.log", "loaded\\n");\n${def("smoke", "node step.cjs smoke-a 0 0")}`;
    const { status, output, steps, requests } = await run({ [`${DEFS}/smoke-a.mts`]: loaded }, { env: { GITHUB_ACTIONS: value } });
    assert.equal(status, 1, output);
    assertHolds(output, ["The verification runs only in GitHub Actions"]);
    assert.deepEqual(steps, []);
    assert.deepEqual(requests, []);
  });
}

test("a repository with no definition passes and writes nothing to GitHub", async () => {
  const { status, output, writes } = await run({});
  assert.equal(status, 0, output);
  assert.deepEqual(writes, []);
});

for (const kind of ["property", "fuzz", "contract"]) {
  test(`a ${kind} runs from the repository root on its broken stand-in first, then on the real code`, async () => {
    const { status, output, steps: ran, writes } = await run(steps(`${kind}-a`, 1, 0));
    assert.equal(status, 0, output);
    assert.deepEqual(ran, [`${kind}-a broken`, `${kind}-a 1`]);
    assert.deepEqual(writes, []);
  });
}

for (const kind of ["smoke", "e2e"]) {
  test(`a ${kind} runs once, on the real code`, async () => {
    const { status, output, steps: ran } = await run(steps(`${kind}-a`, 0, 0));
    assert.equal(status, 0, output);
    assert.deepEqual(ran, [`${kind}-a 1`]);
  });
}

test("a test that passes on its broken stand-in is red, and its real run is left out", async () => {
  const { status, output, steps: ran } = await run(steps("property-a", 0, 0));
  assert.equal(status, 1, output);
  assertHolds(output, ["verification property-a fails", `why: ${WHY}`, "the test passed on its broken stand-in"]);
  assert.deepEqual(ran, ["property-a broken"]);
});

test("a test that fails on the real code is red, with its why, its exit code and its output", async () => {
  const { status, output, steps: ran } = await run({ ...steps("contract-a", 1, 3), ...steps("smoke-b", 0, 0) });
  assert.equal(status, 1, output);
  assertHolds(output, ["verification contract-a fails", `why: ${WHY}`, "`VIBER_VERIFICATION=1 node step.cjs contract-a 1 3` ended with exit code 3", "contract-a ran as 1"]);
  assert.deepEqual(ran, ["contract-a broken", "contract-a 1", "smoke-b 1"]);
});

test("a `node --test` command runs its tests although the runner is a test file itself", async () => {
  const failing = `import { test } from "node:test";\ntest("fails", () => {\n  throw new Error("boom");\n});\n`;
  const { status, output } = await run({ [`${DEFS}/smoke-a.mts`]: def("smoke", "node --test nested.test.mjs"), "nested.test.mjs": failing });
  assert.equal(status, 1, output);
  assertHolds(output, ["verification smoke-a fails", "ended with exit code 1"]);
});

test("a command that outlasts the limit is stopped with every process it started, its definition is red and the next one runs", async () => {
  // The limit is a constant of the runner, 30 minutes: the test shortens it in its copy.
  const short = TEMPLATE.replace("const LIMIT_MS = 30 * 60 * 1000;", "const LIMIT_MS = 2000;");
  assert.notEqual(short, TEMPLATE);
  const slow = `require("node:fs").writeFileSync("slow.pid", String(process.pid));\nsetTimeout(() => {}, 60000);\n`;
  let pid = 0;
  // The `&&` keeps the shell alive as the parent of node.
  const files = { [`${DEFS}/smoke-a.mts`]: def("smoke", "node slow.cjs && echo never"), "slow.cjs": slow, ...steps("smoke-b", 0, 0) };
  const { status, output, steps: ran, issues } = await run(files, { template: short, inspect: (dir) => (pid = Number(fs.readFileSync(`${dir}/slow.pid`, "utf-8"))) });
  assert.equal(status, 1, output);
  assertHolds(output, ["verification smoke-a fails", "`VIBER_VERIFICATION=1 node slow.cjs && echo never` was stopped after"]);
  assert.deepEqual(ran, ["smoke-b 1"]);
  assertHolds(issues[0].body ?? "", ["was stopped after", marker("smoke-a")]);
  const alive = (): boolean => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  for (let waited = 0; alive() && waited < 5000; waited += 50) await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(alive(), false, `process ${pid} still runs`);
});

const OFF = "node step.cjs off 0 0";

for (const [what, id, source, named] of [
  ["an empty why", "smoke-off", def("smoke", OFF, " "), "field `why`"],
  ["no why", "smoke-off", `export default { kind: "smoke", run: "${OFF}" };\n`, "field `why`"],
  ["an unknown kind", "load-off", def("load", OFF), "field `kind`"],
  ["a kind that differs from the prefix of its id", "fuzz-off", def("smoke", OFF), "the file name must be `smoke-<slug>.mts`"],
  ["a capital letter in its id", "smoke-Off", def("smoke", OFF), "the file name must be `smoke-<slug>.mts`"],
  ["an empty run", "smoke-off", def("smoke", " "), "field `run`"],
  ["no default export", "smoke-off", "export const why = 1;\n", "default export"],
  ["an error on load", "smoke-off", `throw new Error("boom");\n`, "cannot be loaded: boom"],
  ["a command that node refuses to start", "smoke-off", def("smoke", "echo a\u0000b"), "null bytes"],
]) {
  test(`a definition with ${what} is red and named in the issue, its command never runs and the others run`, async () => {
    const { status, output, steps: ran, issues } = await run({ [`${DEFS}/${id}.mts`]: source, ...steps("smoke-zz", 0, 0) });
    assert.equal(status, 1, output);
    assertHolds(output, [`verification ${id} fails`, named]);
    assert.deepEqual(ran, ["smoke-zz 1"]);
    assertHolds(issues[0].body ?? "", [`### ${id}`, named, marker(id)]);
  });
}

test("the runner and a typed definition run in a commonjs host", async () => {
  const typed = `import type { Verification } from "../run.test.mts";\n\nexport default {\n  why: "${WHY}",\n  kind: "smoke",\n  run: "node step.cjs smoke-a 0 0",\n} satisfies Verification;\n`;
  const { status, output, steps: ran } = await run({ "package.json": `{ "type": "commonjs" }\n`, [`${DEFS}/smoke-a.mts`]: typed });
  assert.equal(status, 0, output);
  assert.deepEqual(ran, ["smoke-a 1"]);
});

test("a red run with no open issue opens one: each red id, its why, the last 20 lines of its output, the link to the run and the marker", async () => {
  const noisy = `for (let n = 1; n <= 29; n++) console.log("line " + n + ".");\nconsole.error("\\x1b[31mline 30.\\x1b[0m \`\`\` " + process.env.VIBER_VERIFICATION);\nprocess.exitCode = 1;\n`;
  const files = { [`${DEFS}/smoke-b.mts`]: def("smoke", "node noisy.cjs", "the shop answers."), "noisy.cjs": noisy, ...steps("property-a", 0, 0), ...steps("e2e-c", 0, 0) };
  const { status, output, issues, writes } = await run(files, { issues: [issue(1, "no marker"), issue(2, marker("smoke-b"), { state: "closed" }), issue(3, marker("smoke-b"), { pull_request: {} })] });
  assert.equal(status, 1, output);
  assert.deepEqual(writes, ["POST /repos/o/r/issues"]);
  const opened = issues[3];
  assert.equal(opened.title, "Nightly verification failed");
  const body = opened.body ?? "";
  assertHolds(body, [RUN_URL, "### property-a\n", WHY, "the test passed on its broken stand-in", "property-a ran as broken", "### smoke-b\n", "the shop answers.", "ended with exit code 1"]);
  assert.ok(body.trimEnd().endsWith(marker("property-a,smoke-b")), body);
  assert.ok(!body.includes("e2e-c"), body);
  // Of 30 lines the first 10 are left out; the colours go, and the fence outlasts the backticks of the output.
  assert.ok(!body.includes("line 10."), body);
  assertHolds(body, ["````\nline 11.\n", "line 30. ``` 1\n````\n"]);
});

test("a red run with an open issue of the same red ids adds nothing", async () => {
  const { status, output, writes } = await run(steps("smoke-a", 0, 1), { issues: [issue(1, marker("smoke-a"))] });
  assert.equal(status, 1, output);
  assert.deepEqual(writes, []);
});

for (const [what, before, now] of [
  ["one more red id", "smoke-a", "smoke-a,smoke-b"],
  ["one red id fewer", "smoke-a,smoke-b", "smoke-b"],
]) {
  test(`a red run with an open issue and ${what} adds a comment of the report to it`, async () => {
    const files = { ...steps("smoke-a", 0, now.includes("smoke-a") ? 1 : 0), ...steps("smoke-b", 0, 1) };
    const { status, output, issues, writes } = await run(files, { issues: [issue(1, marker(before))] });
    assert.equal(status, 1, output);
    assert.deepEqual(writes, ["POST /repos/o/r/issues/1/comments"]);
    assert.equal(issues.length, 1);
    assert.equal(issues[0].state, "open");
    const [comment] = issues[0].comments;
    assertHolds(comment, [RUN_URL, "### smoke-b\n", WHY, "smoke-b ran as 1"]);
    assert.ok(comment.trimEnd().endsWith(marker(now)), comment);
  });
}

test("the red ids of the run before are those of the newest comment with a marker, not of the body", async () => {
  const open = (): FakeIssue[] => [issue(1, marker("smoke-a"), { comments: [`report\n${marker("smoke-a,smoke-b")}\n`, "I am on it."] })];
  const same = await run({ ...steps("smoke-a", 0, 1), ...steps("smoke-b", 0, 1) }, { issues: open() });
  assert.deepEqual(same.writes, []);
  const other = await run(steps("smoke-a", 0, 1), { issues: open() });
  assert.deepEqual(other.writes, ["POST /repos/o/r/issues/1/comments"]);
});

// Changed on purpose: GitHub picks the issues of the job, so one a member opened by hand no longer counts.
test("only an issue the job opened is the runner's, and the others are not read", async () => {
  for (const by of ["stranger", "member"] as const) {
    const others = Array.from({ length: 120 }, (_, index) => issue(index + 1, marker("smoke-a"), { by }));
    const { writes, requests } = await run(steps("smoke-a", 0, 1), { issues: others });
    assert.deepEqual(writes, ["POST /repos/o/r/issues"]);
    assert.deepEqual(requests.filter((call) => call.startsWith("GET ")), ["GET /repos/o/r/issues"]);
  }
});

test("a marker in a stranger's comment is not the run before", async () => {
  const issues = [issue(1, marker("smoke-a"), { comments: [marker("smoke-a,smoke-b")], commentsBy: { 0: "stranger" } })];
  const { status, output, writes } = await run(steps("smoke-a", 0, 1), { issues });
  assert.equal(status, 1, output);
  assert.deepEqual(writes, []);
});

for (const [what, file, ref] of [
  ["the installed workflow", ".github/workflows/viber-verification.yml", undefined],
  ["the workflow the job names", ".github/workflows/nightly.yml", "o/r/.github/workflows/nightly.yml@refs/heads/main"],
] as const) {
  test(`the issue masks the token and each secret of ${what}, and no other variable`, async () => {
    const workflow = `jobs:\n  verification:\n    steps:\n      - run: node --test ${RUNNER}\n        env:\n          GITHUB_TOKEN: \${{ github.token }}\n          SHOP_URL: \${{ vars.SHOP_URL }}\n          SHOP_KEY: \${{ secrets.SHOP_KEY }}\n`;
    const leaky = `console.log("key " + process.env.SHOP_KEY + " token " + process.env.GITHUB_TOKEN + " at " + process.env.SHOP_URL);\nprocess.exitCode = 1;\n`;
    const files = { [file]: workflow, "leaky.cjs": leaky, [`${DEFS}/smoke-a.mts`]: def("smoke", "node leaky.cjs") };
    const { status, output, issues } = await run(files, { env: { SHOP_KEY: "line-one\nline-two", SHOP_URL: "https://shop.test", GITHUB_WORKFLOW_REF: ref } });
    assert.equal(status, 1, output);
    const body = issues[0].body ?? "";
    assertHolds(body, ["key ***\n*** token *** at https://shop.test"]);
    for (const secret of ["line-one", "line-two", TOKEN]) assert.ok(!body.includes(secret), body);
  });
}

test("no command starts once the job is older than its budget: what is left is red and named in the issue", async () => {
  // The budget is a constant of the runner, 5 hours: the test shortens it in its copy.
  const short = TEMPLATE.replace("const BUDGET_MS = 5 * 60 * 60 * 1000;", "const BUDGET_MS = 1000;");
  assert.notEqual(short, TEMPLATE);
  const slow = `require("node:fs").appendFileSync("calls.log", "slow " + process.env.VIBER_VERIFICATION + "\\n");\nsetTimeout(() => {}, 2500);\n`;
  const files = { [`${DEFS}/property-a.mts`]: def("property", "node slow.cjs; exit 1"), "slow.cjs": slow, ...steps("smoke-b", 0, 0) };
  const { status, output, steps: ran, issues } = await run(files, { template: short });
  assert.equal(status, 1, output);
  assert.deepEqual(ran, ["slow broken"]);
  assertHolds(issues[0].body ?? "", ["### property-a\n", "### smoke-b\n", "was not run: no command starts once the job is", marker("property-a,smoke-b")]);
});

for (const [what, at] of [
  ["the last page", 105],
  ["an earlier page", 5],
] as const) {
  test(`the open issue is found past the first page of issues, and its newest marker on ${what} of its comments`, async () => {
    const comments = Array.from({ length: 130 }, (_, index) => (index === at ? marker("smoke-a") : `comment ${index}`));
    const issues = [issue(1, marker("smoke-old"), { comments }), ...Array.from({ length: 120 }, (_, index) => issue(index + 2, "no marker"))];
    const { status, output, writes } = await run(steps("smoke-a", 0, 1), { issues });
    assert.equal(status, 1, output);
    assert.deepEqual(writes, []);
  });
}

test("a green run with an open issue adds a comment and closes it", async () => {
  const { status, output, issues, writes } = await run(steps("smoke-a", 0, 0), { issues: [issue(1, marker("smoke-a"))] });
  assert.equal(status, 0, output);
  assert.deepEqual(writes, ["POST /repos/o/r/issues/1/comments", "PATCH /repos/o/r/issues/1"]);
  assert.equal(issues[0].state, "closed");
  assertHolds(issues[0].comments[0], ["Nightly verification passed", RUN_URL, marker("")]);
});

test("a report longer than an issue body holds names the red ids left out and keeps every id in the marker", async () => {
  const long = `for (let n = 0; n < 20; n++) console.log("x".repeat(400));\nprocess.exitCode = 1;\n`;
  const ids = Array.from({ length: 18 }, (_, index) => `smoke-n${String(index + 1).padStart(2, "0")}`);
  const files = Object.fromEntries(ids.map((id) => [`${DEFS}/${id}.mts`, def("smoke", "node long.cjs")]));
  const { status, output, issues } = await run({ ...files, "long.cjs": long });
  assert.equal(status, 1, output);
  const body = issues[0].body ?? "";
  assert.ok(body.length < 65536, `${body.length} characters`);
  assertHolds(body, ["### smoke-n01\n", "Also red, with no room here: ", ", smoke-n18\n"]);
  assert.ok(!body.includes("### smoke-n18"), body);
  assert.ok(body.trimEnd().endsWith(marker(ids.join(","))), body);
});

for (const [what, options, reason] of [
  ["no token", { env: { GITHUB_TOKEN: undefined } }, "the issue report failed: GITHUB_TOKEN is not set"],
  ["a token GitHub does not know", { env: { GITHUB_TOKEN: "other" } }, "the issue report failed: GitHub answered 401 to GET /issues?state=open&creator=github-actions%5Bbot%5D&per_page=100&page=1: Bad credentials"],
  ["no permission", { refuse: { status: 403, message: "Resource not accessible by integration" } }, "the issue report failed: GitHub answered 403 to GET /issues?state=open&creator=github-actions%5Bbot%5D&per_page=100&page=1: Resource not accessible by integration"],
  ["issues disabled", { refuse: { status: 410, message: "Issues are disabled for this repo" } }, "the issue report failed: GitHub answered 410 to GET /issues?state=open&creator=github-actions%5Bbot%5D&per_page=100&page=1: Issues are disabled for this repo"],
] as Array<[string, Options, string]>) {
  test(`with ${what} the run fails with the reason, the red definition still named`, async () => {
    const { status, output } = await run({ ...steps("smoke-a", 0, 1), ...steps("smoke-b", 0, 0) }, options);
    assert.equal(status, 1, output);
    assertHolds(output, ["verification smoke-a fails", "ended with exit code 1", reason]);
  });

  test(`with ${what} a run of green definitions fails with the reason`, async () => {
    const { status, output, steps: ran } = await run(steps("smoke-a", 0, 0), options);
    assert.equal(status, 1, output);
    assertHolds(output, [reason]);
    assert.deepEqual(ran, ["smoke-a 1"]);
  });
}
