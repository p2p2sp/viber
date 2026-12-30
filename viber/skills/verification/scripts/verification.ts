/*
 * verification.ts - the state the verification skill starts from, the draft of
 * the nightly workflow and the install of that workflow with the runner.
 *
 * It exists because a model must not parse .claude/viber.yml, and because the
 * lines that make the nightly job work (the token of the runner, the
 * permissions, the concurrency group) must outlive the model's edit of the
 * draft: the install refuses a draft that lost one.
 *
 * Contract:
 *   argv   : none -> the state.
 *            `draft <zone> <branch> <hour>...` -> writes the draft.
 *            `install [runner]` -> installs the draft and the runner; `runner`
 *            also replaces a runner that differs from its template.
 *   cwd    : any directory inside the host project: <root> is the repository
 *            root, the cwd outside a repository.
 *   reads  : <root>/.claude/viber.yml (`build.verification`), the URL of the
 *            remote `origin`, or without one of the first remote, and its
 *            `HEAD` ref (no network), the names in <root>/.github/workflows/,
 *            ../templates/viber-verification.yml and ../templates/run.test.mts.
 *   writes : `draft`: <root>/.temp/viber/verification/viber-verification.yml.
 *            `install`: <root>/.claude/verification/run.test.mts and
 *            <root>/.github/workflows/viber-verification.yml, each through
 *            `<target>.tmp` and a rename, an existing one copied first to
 *            <root>/.temp/viber/verification/<file name>.bak; the draft goes
 *            once it is installed. Never <root>/.claude/verification/defs/.
 *   stdout : every call, before anything else is read or written, one line
 *            alone when it holds:
 *              STOP=no-kinds   `build.verification` lists no kind
 *              STOP=no-github  the host of the remote is not GitHub, as
 *                              `on_github` of setup's bootstrap.sh tells it
 *            none ->
 *              KINDS=<kind>, <kind>
 *              ZONE=<the IANA time zone of the machine>
 *              BRANCH=<the default branch, of the remote's HEAD ref> | unknown
 *              WORKFLOWS=<path>, <path> | none
 *              WORKFLOW=absent | present
 *              RUNNER=absent | matches | differs
 *            WORKFLOWS: each other .yml and .yaml of .github/workflows/, sorted.
 *            draft ->
 *              STATUS=invalid-hour [<value>] | invalid-zone <value> | invalid-branch <value>
 *            (an hour is 0-23, at least one; a zone is one Intl knows, of
 *            letters, digits and `_+/-`; a branch holds letters, digits and
 *            `._/@+-` only), or
 *              STATUS=drafted
 *              DRAFT=<root>/.temp/viber/verification/viber-verification.yml
 *            the template with the hours (sorted, each once), the zone and the
 *            branch filled in, its `# {{PREPARE}}` line left.
 *            install ->
 *              STATUS=no-draft
 *              STATUS=invalid-draft <reason>
 *            (a `{{NAME}}` is left, or a line of the template is missing or out
 *            of order: comment lines aside, each stands in the draft as
 *            written, the value of `runs-on:` free), or one line for the
 *            runner, then one for the workflow, <path> repo-relative:
 *              <path>: created
 *              <path>: replaced (previous file saved to .temp/viber/verification/<file name>.bak)
 *              <path>: matches the template (left untouched)
 *              <path>: differs from the template (left untouched)
 *              <path>: backup failed - left untouched
 *              <path>: write failed
 *            A failed line is the last one: the workflow is not written
 *            without its runner.
 *   exit   : 0.
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { configPath, VERIFICATION_RUNNER, verificationKinds } from "../../full-implementor/scripts/lib/build-config.ts";

const WORKFLOWS = ".github/workflows";
const WORKFLOW = `${WORKFLOWS}/viber-verification.yml`;
const KEPT = ".temp/viber/verification";
const TEMPLATES = `${import.meta.dirname.replaceAll("\\", "/")}/../templates`;
/** What a filled `{{NAME}}` of the template may read. */
const FILLED: Record<string, string> = { HOURS: "\\d{1,2}(,\\d{1,2})*", ZONE: "[\\w+/-]+", BRANCH: "[\\w./@+-]+" };

function git(...args: string[]): string {
  try {
    return execFileSync("git", args, { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }).replace(/\r/g, "").trim();
  } catch {
    return "";
  }
}

const base = (git("rev-parse", "--show-toplevel") || process.cwd()).replaceAll("\\", "/");
const draftPath = `${base}/${KEPT}/viber-verification.yml`;
const remote = git("remote", "get-url", "origin") === "" ? git("remote").split("\n")[0] : "origin";

function onGithub(): boolean {
  const url = remote === "" ? "" : git("remote", "get-url", remote);
  const host = url.includes("://") ? url.split("://")[1].split("/")[0].replace(/^.*@/, "").replace(/:.*$/, "") : url.includes(":") ? url.split(":")[0].replace(/^.*@/, "") : "/";
  return !host.includes("/") && /github|\.ghe\.com$/.test(host.toLowerCase());
}

const same = (a: string, b: string): boolean => readFileSync(a).equals(readFileSync(b));
const runnerState = (): string => (!existsSync(`${base}/${VERIFICATION_RUNNER}`) ? "absent" : same(`${base}/${VERIFICATION_RUNNER}`, `${TEMPLATES}/run.test.mts`) ? "matches" : "differs");

function state(): string[] {
  const names = existsSync(`${base}/${WORKFLOWS}`) ? readdirSync(`${base}/${WORKFLOWS}`).filter((name) => /\.ya?ml$/.test(name)).sort() : [];
  const others = names.map((name) => `${WORKFLOWS}/${name}`).filter((path) => path !== WORKFLOW);
  return [
    `ZONE=${new Intl.DateTimeFormat().resolvedOptions().timeZone}`,
    `BRANCH=${git("symbolic-ref", "--quiet", "--short", `refs/remotes/${remote}/HEAD`).slice(remote.length + 1) || "unknown"}`,
    `WORKFLOWS=${others.join(", ") || "none"}`,
    `WORKFLOW=${existsSync(`${base}/${WORKFLOW}`) ? "present" : "absent"}`,
    `RUNNER=${runnerState()}`,
  ];
}

function isZone(zone: string): boolean {
  if (!new RegExp(`^${FILLED.ZONE}$`).test(zone)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function draft([zone = "", branch = "", ...hours]: string[]): string[] {
  const bad = hours.find((hour) => !/^([01]?\d|2[0-3])$/.test(hour));
  if (hours.length === 0 || bad !== undefined) return [`STATUS=invalid-hour ${bad ?? ""}`.trimEnd()];
  if (!isZone(zone)) return [`STATUS=invalid-zone ${zone}`];
  if (!new RegExp(`^${FILLED.BRANCH}$`).test(branch)) return [`STATUS=invalid-branch ${branch}`];
  const filled: Record<string, string> = { HOURS: [...new Set(hours.map(Number))].sort((a, b) => a - b).join(","), ZONE: zone, BRANCH: branch };
  mkdirSync(`${base}/${KEPT}`, { recursive: true });
  writeFileSync(draftPath, readFileSync(`${TEMPLATES}/viber-verification.yml`, "utf-8").replace(/\{\{([A-Z]+)\}\}/g, (found, name: string) => filled[name] ?? found));
  return ["STATUS=drafted", `DRAFT=${draftPath}`];
}

/** The first line of the template the draft lacks, read in the template's order; null when it holds them all. */
function lacking(text: string, template: string): string | null {
  const lines = text.split(/\r?\n/).map((line) => line.trimEnd());
  let from = 0;
  for (const line of template.split(/\r?\n/)) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    // The host names its own runner label.
    const [, label] = /^(\s*runs-on: )/.exec(line) ?? [];
    const pattern = label !== undefined ? `${label}\\S.*` : line.split(/\{\{([A-Z]+)\}\}/).map((part, index) => (index % 2 === 1 ? FILLED[part] : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("");
    const at = lines.findIndex((found, index) => index >= from && new RegExp(`^${pattern}$`).test(found));
    if (at < 0) return line.trim();
    from = at + 1;
  }
  return null;
}

/** Writes the file `from` to the repo-relative `path`, an existing one copied to KEPT first: the result line, and whether it failed. */
function put(from: string, path: string): [string, boolean] {
  const target = `${base}/${path}`;
  let done = "created";
  if (existsSync(target)) {
    const copy = `${KEPT}/${path.slice(path.lastIndexOf("/") + 1)}.bak`;
    try {
      mkdirSync(`${base}/${KEPT}`, { recursive: true });
      copyFileSync(target, `${base}/${copy}`);
    } catch {
      return [`${path}: backup failed - left untouched`, true];
    }
    done = `replaced (previous file saved to ${copy})`;
  }
  try {
    mkdirSync(target.slice(0, target.lastIndexOf("/")), { recursive: true });
    copyFileSync(from, `${target}.tmp`);
    renameSync(`${target}.tmp`, target);
  } catch {
    try {
      rmSync(`${target}.tmp`, { force: true });
    } catch {}
    return [`${path}: write failed`, true];
  }
  return [`${path}: ${done}`, false];
}

function install(replace: boolean): string[] {
  if (!existsSync(draftPath)) return ["STATUS=no-draft"];
  const text = readFileSync(draftPath, "utf-8");
  if (/(?<!\$)\{\{[A-Z]+\}\}/.test(text)) return ["STATUS=invalid-draft a {{NAME}} is left"];
  const lacks = lacking(text, readFileSync(`${TEMPLATES}/viber-verification.yml`, "utf-8"));
  if (lacks !== null) return [`STATUS=invalid-draft this line is missing or out of order: ${lacks}`];
  const found = runnerState();
  const [runner, failed] = found === "absent" || (found === "differs" && replace) ? put(`${TEMPLATES}/run.test.mts`, VERIFICATION_RUNNER) : [`${VERIFICATION_RUNNER}: ${found === "matches" ? "matches" : "differs from"} the template (left untouched)`, false];
  if (failed) return [runner];
  const [workflow, lost] = put(draftPath, WORKFLOW);
  if (!lost) rmSync(draftPath, { force: true });
  return [runner, workflow];
}

const kinds = verificationKinds(existsSync(configPath(base)) ? readFileSync(configPath(base), "utf-8") : null);
const stop = kinds.length === 0 ? "no-kinds" : onGithub() ? null : "no-github";
const [command, ...rest] = process.argv.slice(2);
const lines = stop !== null ? [`STOP=${stop}`] : command === "draft" ? draft(rest) : command === "install" ? install(rest[0] === "runner") : [`KINDS=${kinds.join(", ")}`, ...state()];
console.log(lines.join("\n"));
