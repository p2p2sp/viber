/*
 * issue-read.ts - prints one GitHub issue, its metadata, text and every
 * comment, and saves the images embedded in them, so the `issue-read` skill can
 * open them. The logic that touches no command lives in lib/issue-images.ts.
 *
 * It exists because the markdown of an issue links an uploaded image by an
 * address that asks for a browser login in a private repository, while the
 * rendered HTML of the same API answer holds a signed link that needs none and
 * expires within minutes: the images are fetched here, right after the text.
 * Callers run it through the wrapper issue-read.sh, which keeps its call line.
 *
 * Contract:
 *   argv   : `<issue> <session-id>`. <issue> is <N>, #<N> or
 *            https://<host>/<owner>/<repo>/issues/<N> (a URL's #... fragment or
 *            ?... query is dropped). <session-id> is letters, digits, `.`, `_`
 *            and `-`, not only dots.
 *   cwd    : a bare number is resolved by gh against the repository of the cwd.
 *            Outside a repository the cwd stands for the root of `file`.
 *   env    : PATH must resolve `gh`, `git` and `curl`; gh reads its usual auth
 *            and host config.
 *   gh     : `gh api repos/<owner>/<repo>/issues/<N>`, then `gh api --paginate
 *            .../comments?per_page=100`, each with the header `Accept:
 *            application/vnd.github.full+json`, which gives `body` and
 *            `body_html` in one answer.
 *   curl   : one call per image, no Authorization header, https only,
 *            redirects followed. Requested are only the links of `body_html` to
 *            https://private-user-images.githubusercontent.com/... (signed) and
 *            https://github.com/user-attachments/assets/<uuid>, a video left
 *            out. An image on any other host is never requested.
 *   file   : <root>/.temp/viber/<session-id>/issue-images/<owner>/<repo>/<N>/<uuid>.<ext>,
 *            replaced on a rerun; <ext> is png, jpg, gif or webp, read from the
 *            bytes served. Content of any other type is removed.
 *   stdout : exit 0:
 *              ISSUE=<N>
 *              URL=<url>
 *              TITLE=<title>
 *              STATE=<open|closed>
 *              AUTHOR=<login>              (`ghost` when the account is gone)
 *              CREATED=<time>
 *              LABELS=<name>, <name>
 *              COMMENTS=<count>
 *              IMAGES_SAVED=<count>
 *              NOT_SAVED=<link> | <reason>  (0+: a failed image, one on another
 *                                          host, a video, another type, a file)
 *            then `## Body` and the markdown body, then per comment, oldest
 *            first, `## Comment <k> of <count> - <login> - <time>` and its
 *            markdown. The link of a saved image is its absolute local path; a
 *            failed one keeps its link, followed by `(image not downloaded:
 *            <reason>)`. Carriage returns are dropped and the value of a `jwt=`
 *            parameter is never printed, on stderr neither.
 *   exit   : 0 with the issue, whatever became of its images; 1 with one `ERROR
 *            issue-read.sh: ...` line on stderr and nothing on stdout when gh is
 *            missing or the issue or its comments could not be fetched; 2 the
 *            same way on bad arguments or a pull request.
 */

import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { findImages, hideTokens, imageType, localize, parseIssueRef } from "./lib/issue-images.ts";
import type { Outcome } from "./lib/issue-images.ts";
import { isSafeId } from "../../../scripts/lib/session-record.ts";

interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

interface Done {
  ok: boolean;
  code: string | number | null | undefined;
  out: string;
  err: string;
}

/** The fields read from an issue or a comment of the API. */
interface Post {
  body?: string | null;
  body_html?: string | null;
  user?: { login: string } | null;
  created_at: string;
}

interface Issue extends Post {
  number: number;
  html_url: string;
  title: string;
  state: string;
  labels: (string | { name: string })[];
  pull_request?: unknown;
}

const PARALLEL = 8;
const TIMEOUT_SECONDS = 30;

const fail = (exit: number, reason: string): Result => ({ stdout: "", stderr: `ERROR issue-read.sh: ${hideTokens(oneLine(reason))}\n`, exit });
const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();
const loginOf = (post: Post): string => post.user?.login ?? "ghost";

function run(cmd: string, args: string[]): Promise<Done> {
  // The default buffer of 1 MiB would turn a long discussion into a failure.
  return new Promise((done) => {
    const child = execFile(cmd, args, { encoding: "utf-8", maxBuffer: 1 << 28 }, (error, out, err) => done({ ok: error === null, code: error?.code, out, err }));
    child.stdin?.end();
  });
}

const api = (host: string, args: string[]): Promise<Done> =>
  run("gh", ["api", ...(host === "" ? [] : ["--hostname", host]), "-H", "Accept: application/vnd.github.full+json", ...args]);

async function download(url: string, base: string): Promise<Outcome> {
  const part = `${base}.part`;
  try {
    const done = await run("curl", ["--silent", "--fail", "--location", "--proto", "=https", "--proto-redir", "=https", "--max-time", String(TIMEOUT_SECONDS), "--output", part, "--write-out", "%{http_code}", url]);
    if (!done.ok) {
      // The error text of curl or node may hold the signed link: only the code is told.
      if (done.code === "ENOENT") return { failed: "curl not found on PATH" };
      if (done.code === 22) return { failed: `HTTP ${done.out.trim()}` };
      if (done.code === 28) return { failed: "timed out" };
      return { failed: `curl exit ${done.code}` };
    }
    const ext = imageType(readFileSync(part));
    if (ext === null) return { skipped: "not a PNG, JPG, GIF or WebP" };
    renameSync(part, `${base}.${ext}`);
    return { path: `${base}.${ext}` };
  } catch {
    return { failed: "could not save the file" };
  } finally {
    rmSync(part, { force: true });
  }
}

async function main(argv: string[]): Promise<Result> {
  if (argv.length !== 2) return fail(2, `need <issue number or url> <session-id>, got ${argv.length} arguments`);
  const [arg, session] = argv;
  const ref = parseIssueRef(arg);
  if (ref === null) return fail(2, `not an issue reference: ${arg}`);
  if (ref === "pull") return fail(2, `${arg} is a pull request, not an issue`);
  if (!isSafeId(session)) return fail(2, `not a session id: ${session}`);

  const path = `repos/${ref.slug}/issues/${ref.number}`;
  const got = await api(ref.host, [path]);
  if (got.code === "ENOENT") return fail(1, "gh not found on PATH");
  if (!got.ok) return fail(1, `could not fetch the issue: ${got.err}`);
  let issue: Issue;
  try {
    issue = JSON.parse(got.out) as Issue;
  } catch {
    return fail(1, "gh api returned an unreadable issue");
  }
  if (issue.pull_request) return fail(2, `${arg} is a pull request, not an issue`);
  // The answer names the repository of a bare number, and the new one of a moved issue.
  const home = parseIssueRef(String(issue.html_url));
  if (home === null || home === "pull" || home.host === "") return fail(1, "gh api returned no issue");

  // One JSON line per comment, so the pages of --paginate need no joining.
  const listed = await api(home.host, ["--paginate", `repos/${home.slug}/issues/${home.number}/comments?per_page=100`, "--jq", ".[] | @json"]);
  if (!listed.ok) return fail(1, `could not fetch the comments: ${listed.err}`);
  let comments: Post[];
  try {
    comments = listed.out.split("\n").filter((line) => line.trim() !== "").map((line) => JSON.parse(line) as Post);
  } catch {
    return fail(1, "gh api returned unreadable comments");
  }

  const found = findImages([issue, ...comments].map((post) => post.body_html ?? "").join("\n"));
  const outcomes = new Map<string, Outcome>();
  if (found.images.size > 0) {
    const top = await run("git", ["rev-parse", "--show-toplevel"]);
    const root = ((top.ok && top.out.trim()) || process.cwd()).replaceAll("\\", "/").replace(/\/$/, "");
    const dir = `${root}/.temp/viber/${session}/issue-images/${home.slug}/${home.number}`;
    try {
      mkdirSync(dir, { recursive: true });
    } catch {
      // Every download then fails to save, which its own outcome reports.
    }
    const images = [...found.images];
    for (let i = 0; i < images.length; i += PARALLEL) {
      await Promise.all(images.slice(i, i + PARALLEL).map(async ([uuid, url]) => outcomes.set(uuid, await download(url, `${dir}/${uuid}`))));
    }
  }

  const notSaved = [...found.others];
  for (const uuid of found.images.keys()) {
    const outcome = outcomes.get(uuid)!;
    if ("path" in outcome) continue;
    notSaved.push([`https://github.com/user-attachments/assets/${uuid}`, "failed" in outcome ? `image not downloaded: ${outcome.failed}` : outcome.skipped]);
  }
  const textOf = (post: Post): string => localize((post.body ?? "").replaceAll("\r", ""), outcomes);
  const lines = [
    `ISSUE=${home.number}`,
    `URL=${issue.html_url}`,
    `TITLE=${oneLine(issue.title)}`,
    `STATE=${issue.state}`,
    `AUTHOR=${loginOf(issue)}`,
    `CREATED=${issue.created_at}`,
    `LABELS=${issue.labels.map((label) => (typeof label === "string" ? label : label.name)).join(", ")}`,
    `COMMENTS=${comments.length}`,
    `IMAGES_SAVED=${[...outcomes.values()].filter((outcome) => "path" in outcome).length}`,
    ...notSaved.map(([link, reason]) => `NOT_SAVED=${link} | ${reason}`),
    "",
    "## Body",
    "",
    textOf(issue),
    ...comments.flatMap((post, i) => ["", `## Comment ${i + 1} of ${comments.length} - ${loginOf(post)} - ${post.created_at}`, "", textOf(post)]),
  ];
  return { stdout: `${hideTokens(lines.join("\n"))}\n`, stderr: "", exit: 0 };
}

const result = await main(process.argv.slice(2));
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
