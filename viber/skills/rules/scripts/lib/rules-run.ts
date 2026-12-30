/*
 * rules-run.ts - the subcommands of rules.ts, whose header is their
 * contract. Reads and writes the work tree and asks git directly: nothing here
 * stages or commits.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { relative, resolve } from "node:path";
import { isAbsolutePath } from "../../../../scripts/lib/session-record.ts";
import { matchingRules, pathsOf, RULES_DIR, VIBER_DIR } from "../../../full-implementor/scripts/lib/build-rules.ts";
import { checksOn, configPath } from "../../../full-implementor/scripts/lib/build-config.ts";
import { changedChecks, checkFile, checkIdOf, checkIds, checkRule, failingChecks, hasRunner, isCheckRule, isProven, loadableChecks, mismatches, regularText, restoreChecks, runChecks, RUNNER, saveChecks } from "../../../../scripts/lib/checks.ts";
import { globRegex } from "../../../full-planner/scripts/lib/plan-order.ts";
import { withPrompts, type PromptsPort } from "../../../../scripts/lib/prompts.ts";

// A constant, not configurable: the bytes of one rule.
const RULE_LIMIT = 2000;
// A constant, not configurable: the bytes of all of VIBER_DIR but the rule files of checks.
const DIR_LIMIT = 20000;

interface Target {
  /** Repo-relative, "" for the root. */
  dir: string;
  brief: string;
  note: string;
  rules: string[];
  room: number;
  sent: boolean;
  over: string[];
}

interface State {
  targets: Target[];
  /** Every rule of viberRules at prepare: its hash and byte size. */
  files: Record<string, { hash: string; size: number }>;
  dead: string[];
  /** Set by prepare when checkable rules become checks: the runner is installed and `build.checks` is on. */
  turns?: boolean;
  /** Set by prepare in the mode update: `turn` looks for checks with no rule file. */
  update?: boolean;
  /** Only after `request` or a `turn` that briefed one: the one check-writer of the run. */
  checks?: Writer;
  /** The rules `turn` gave the check-writer, numbered from 1 by their place. */
  candidates?: Candidate[];
  /** The ids of the checks `turn` briefed for the rule file they lack. */
  unpaired?: string[];
  /** The ids of the checks with no rule file that do not load: with no `files` to compare, none is briefed. */
  unloadable?: string[];
}

interface Candidate {
  /** The index of the target whose editor named it. */
  target: number;
  /** The rule file, repo-relative. */
  file: string;
  rule: string;
}

interface Writer {
  brief: string;
  note: string;
  /** The copy of the checks and their rule files made before the writer. */
  before: string;
  sent: boolean;
  /** Set once no further return of the writer is expected. */
  result?: "green" | "restored";
  /** The checks red before the writer: not its fault unless it settles them. */
  failing: string[];
  /** The checks the second failure is of, the excused ones left out. */
  failed?: string[];
  /** The log of the last run of the runner. */
  log?: string;
  /** The files put back after the second failure. */
  restored: string[];
  /** Set when that failure was of the pairs alone, the runner green but for excused checks. */
  mismatched?: boolean;
}

class Usage extends Error {}

function git(root: string, args: string[]): { exit: number; out: string } {
  const done = spawnSync("git", args, { cwd: root, env: { ...process.env, GIT_LITERAL_PATHSPECS: "1" }, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 * 1024 * 1024 });
  return { exit: done.status ?? 1, out: done.stdout ?? "" };
}

const read = (root: string, path: string): string | null => {
  try {
    return fs.readFileSync(`${root}/${path}`, "utf-8");
  } catch {
    return null;
  }
};

const sizeOf = (root: string, path: string): number => (fs.existsSync(`${root}/${path}`) ? fs.statSync(`${root}/${path}`).size : 0);
const hashOf = (root: string, path: string): string | null => {
  const text = read(root, path);
  return text === null ? null : createHash("sha1").update(text).digest("hex");
};
const tracked = (root: string): string[] => git(root, ["ls-files", "-z"]).out.split("\0").filter((name) => name !== "");
/** False only for a file tracked and equal to HEAD: untracked, ignored, staged, changed or a failed git count as dirty. */
function dirty(root: string, path: string): boolean {
  if (git(root, ["ls-files", "--error-unmatch", "--", path]).exit !== 0) return true;
  if (git(root, ["cat-file", "-e", `HEAD:${path}`]).exit !== 0) return true;
  const status = git(root, ["status", "--porcelain", "-z", "--", path]);
  return status.exit !== 0 || status.out !== "";
}
const label = (dir: string): string => (dir === "" ? "." : dir);
const abs = (root: string, path: string): string => (path === "" ? root : `${root}/${path}`);
/** The argument, resolved against base, as a repo-relative path, "" for the root; refused outside the repository. */
function norm(root: string, base: string, arg: string): string {
  const rel = relative(root, resolve(base, arg)).replaceAll("\\", "/");
  if (rel === ".." || rel.startsWith("../") || isAbsolutePath(rel)) throw new Usage(`outside the repository: ${arg}`);
  return rel;
}

/** The `.md` files at and below the repo-relative directory, sorted. */
function mdFiles(root: string, dir: string): string[] {
  const abs = `${root}/${dir}`.replace(/\/$/, "");
  if (!fs.existsSync(abs)) return [];
  return fs
    .readdirSync(abs, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => `${entry.parentPath.replaceAll("\\", "/")}/${entry.name}`.slice(root.length + 1))
    .sort();
}

/** The rules of VIBER_DIR these steps assign, delete and measure: all but the rule files of checks, which stand and fall with their check. */
const viberRules = (root: string): string[] => mdFiles(root, VIBER_DIR).filter((path) => !isCheckRule(path));

const own = (root: string): string[] => mdFiles(root, RULES_DIR).filter((path) => !path.startsWith(VIBER_DIR));

/** True when the repo-relative path lies in the directory, "" for the root. */
const inside = (path: string, dir: string): boolean => dir === "" || path.startsWith(`${dir}/`);

/** The index of the innermost target holding the file; -1 when none does. */
function holderOf(file: string, dirs: string[]): number {
  let best = -1;
  dirs.forEach((dir, i) => {
    if (inside(file, dir) && (best < 0 || dir.length > dirs[best].length)) best = i;
  });
  return best;
}

/** Per target, what the name of every file its editor creates opens with. The editors write one flat directory at the same time: two equal names lose a file. The dot ends the prefix, as no slug holds one. */
function namesOf(dirs: string[]): string[] {
  const slugs: string[] = [];
  for (const dir of dirs) {
    let base = dir.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "root";
    // check-<id>.md is the rule file of a check.
    if (/^check(-|$)/.test(base)) base = `dir-${base}`;
    let slug = base;
    for (let n = 2; slugs.includes(slug); n++) slug = `${base}-${n}`;
    slugs.push(slug);
  }
  return slugs.map((slug) => `${slug}.`);
}

/** The index of the target holding the most files the globs match, a file counted for the innermost target alone, the first on a tie; -1 when none holds one. */
function ownerOf(globs: string[], files: string[], dirs: string[]): number {
  const patterns = globs.map(globRegex);
  const holders = files.filter((file) => patterns.some((pattern) => pattern.test(file))).map((file) => holderOf(file, dirs));
  let best = -1;
  let most = 0;
  dirs.forEach((_, i) => {
    const count = holders.filter((holder) => holder === i).length;
    if (count > most) [best, most] = [i, count];
  });
  return best;
}

function workOf(root: string, id: string | undefined): string {
  if (id === undefined || !/^[\w.-]+$/.test(id) || /^\.+$/.test(id)) throw new Usage(`bad id: ${id ?? "none"}`);
  return `.temp/viber/${id}/rules`;
}

function loadState(root: string, work: string): State {
  const text = read(root, `${work}/state.json`);
  if (text === null) throw new Usage(`no ${work}/state.json: run prepare first`);
  return JSON.parse(text) as State;
}

function prepare(root: string, cwd: string, args: string[]): string[] {
  const work = workOf(root, args[0]);
  const mode = args[1];
  if (mode !== "update" && mode !== "rewrite") throw new Usage(`mode must be update or rewrite: ${mode ?? "none"}`);
  const cut = args.indexOf("--adopt");
  const dirs = [...new Set((cut < 0 ? args.slice(2) : args.slice(2, cut)).map((arg) => norm(root, cwd, arg)))];
  if (dirs.length === 0) dirs.push("");
  for (const dir of dirs) if (!fs.statSync(`${root}/${dir}`, { throwIfNoEntry: false })?.isDirectory()) throw new Usage(`no directory: ${dir}`);
  const picked = cut < 0 ? [] : args.slice(cut + 1).map((arg) => norm(root, cwd, arg));
  const before = viberRules(root);
  // Lower-cased: on a case-insensitive file system a rename would replace a rule.
  const names = new Set(before.map((path) => path.slice(path.lastIndexOf("/") + 1).toLowerCase()));
  for (const file of picked) {
    if (!file.startsWith(RULES_DIR) || file.startsWith(VIBER_DIR) || !file.endsWith(".md") || read(root, file) === null) throw new Usage(`not a user rule: ${file}`);
    const name = file.slice(file.lastIndexOf("/") + 1).toLowerCase();
    if (isCheckRule(`${VIBER_DIR}${name}`)) throw new Usage(`file name reserved for the rule file of a check: ${name}`);
    if (names.has(name)) throw new Usage(`file name taken in ${VIBER_DIR}: ${name}`);
    names.add(name);
  }

  const files = tracked(root);
  const tree = { root, files: () => before, fs: { readText: (path: string) => read(root, path.slice(root.length + 1)) } };
  const alive = new Set(matchingRules(tree, files.map((file) => `M\t${file}`).join("\n")));
  const dead = before.filter((rule) => !alive.has(rule) && pathsOf(read(root, rule) ?? "").length > 0);
  const owner = new Map<string, number>();
  for (const rule of before.filter((path) => !dead.includes(path))) {
    const globs = pathsOf(read(root, rule) ?? "");
    const index = globs.length === 0 ? 0 : ownerOf(globs, files, dirs);
    if (index >= 0) owner.set(rule, index);
  }
  const drop = mode === "update" ? [] : dirs.includes("") ? before.filter((path) => !dead.includes(path)) : [...owner.keys()];
  const refused = drop.filter((path) => dirty(root, path));
  if (refused.length > 0) return refused.map((path) => `REFUSED: ${path} has uncommitted changes`);

  const deadLines: string[] = [];
  const adopt: string[] = [];
  // Every file change from here on, named in the error when one fails.
  const done: string[] = [];
  try {
    fs.rmSync(`${root}/${work}`, { recursive: true, force: true });
    for (const rule of dead) {
      if (dirty(root, rule)) deadLines.push(`kept, uncommitted: ${rule}`);
      else {
        fs.rmSync(`${root}/${rule}`);
        deadLines.push(`deleted: ${rule}`);
        done.push(`deleted ${rule}`);
      }
    }
    for (const rule of drop) {
      fs.rmSync(`${root}/${rule}`);
      done.push(`deleted ${rule}`);
      owner.delete(rule);
    }
    for (const file of picked) {
      const globs = pathsOf(read(root, file) ?? "");
      if (globs.length === 0) {
        adopt.push(file);
        continue;
      }
      const dest = `${VIBER_DIR}${file.slice(file.lastIndexOf("/") + 1)}`;
      fs.mkdirSync(`${root}/${VIBER_DIR}`, { recursive: true });
      fs.renameSync(`${root}/${file}`, `${root}/${dest}`);
      done.push(`moved ${file} to ${dest}`);
      // An adopted rule is always verified: the first target when no target holds a file it matches.
      owner.set(dest, Math.max(0, ownerOf(globs, files, dirs)));
    }
    return write(root, work, mode, dirs, owner, adopt, deadLines);
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : String(error)}; done before it: ${done.join(", ") || "nothing"}`);
  }
}

/** Writes the briefs and state.json of prepare and returns its BRIEF lines. */
function write(root: string, work: string, mode: string, dirs: string[], owner: Map<string, number>, adopt: string[], deadLines: string[]): string[] {
  const after = viberRules(root);
  const total = after.reduce((sum, path) => sum + sizeOf(root, path), 0);
  const free = DIR_LIMIT - total;
  const owned = dirs.map((_, i) => after.filter((path) => owner.get(path) === i).reduce((sum, path) => sum + sizeOf(root, path), 0));
  const ownedAll = owned.reduce((sum, size) => sum + size, 0);
  // Over the limit, the excess is split by the bytes each target owns: a target owning none gets 0.
  const rooms = owned.map((size) => (free >= 0 ? Math.floor(free / dirs.length) : ownedAll === 0 ? 0 : -Math.ceil((-free * size) / ownedAll)));
  const others = own(root);
  const names = namesOf(dirs);
  const state: State = { targets: [], files: {}, dead: deadLines };
  if (hasRunner(root) && checksOn(read(root, configPath(root).slice(root.length + 1)))) state.turns = true;
  if (mode === "update") state.update = true;
  for (const path of after) state.files[path] = { hash: hashOf(root, path) ?? "", size: sizeOf(root, path) };
  const out: string[] = [];
  dirs.forEach((dir, i) => {
    const target: Target = { dir, brief: `${work}/brief-${i + 1}.md`, note: `${work}/note-${i + 1}.md`, rules: after.filter((path) => owner.get(path) === i), room: rooms[i], sent: false, over: [] };
    const lines = [`mode: ${mode}`, `target: ${abs(root, dir)}`, ...target.rules.map((path) => `rule: ${abs(root, path)}`), `rule limit: ${RULE_LIMIT} bytes`, `room: ${target.room} bytes`];
    lines.push(...others.filter((path) => i > 0 || !adopt.includes(path)).map((path) => `own: ${abs(root, path)}`));
    if (i === 0) lines.push(...adopt.map((path) => `adopt: ${abs(root, path)}`));
    if (dirs.length > 1) lines.push(`name: ${names[i]}`);
    lines.push(...dirs.filter((other) => other !== dir && inside(other, dir)).map((other) => `other: ${abs(root, other)}`));
    if (state.turns) lines.push("checks: on");
    lines.push(`note: ${abs(root, target.note)}`);
    fs.mkdirSync(`${root}/${work}`, { recursive: true });
    fs.writeFileSync(`${root}/${target.brief}`, `${lines.join("\n")}\n`);
    state.targets.push(target);
    out.push(`BRIEF: ${abs(root, target.brief)}`);
  });
  fs.writeFileSync(`${root}/${work}/state.json`, `${JSON.stringify(state, null, 2)}\n`);
  return out;
}

/** The lines of every note that open with the prefix after indentation and a `- ` or `* ` bullet, the prefix cut. */
const noted = (root: string, state: State, prefix: string): string[][] => state.targets.map((target) => notedIn(root, target.note, prefix));

function notedIn(root: string, note: string, prefix: string): string[] {
  return (read(root, note) ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*]\s+)?/, ""))
    .filter((line) => line.startsWith(prefix))
    .map((line) => line.slice(prefix.length).trim());
}

const repoRelative = (root: string, path: string): string => relative(root, resolve(root, path.trim())).replaceAll("\\", "/");
/** Per target, the path before the first `|` of each `file:` line of its note, absolute or repo-relative, as repo-relative. */
const claimsOf = (root: string, state: State): string[][] => noted(root, state, "file:").map((lines) => lines.map((line) => repoRelative(root, line.split("|")[0])));

function check(root: string, args: string[]): string[] {
  const work = workOf(root, args[0]);
  const state = loadState(root, work);
  const files = tracked(root);
  const dirs = state.targets.map((target) => target.dir);
  const claims = claimsOf(root, state);
  const paths = [...new Set([...viberRules(root), ...Object.keys(state.files)])];
  const changed = paths.filter((path) => hashOf(root, path) !== (state.files[path]?.hash ?? null));
  const mine: string[][] = dirs.map(() => []);
  for (const path of changed) {
    let index = claims.findIndex((claim) => claim.includes(path));
    if (index < 0) index = state.targets.findIndex((target) => target.rules.includes(path));
    if (index < 0) index = Math.max(0, ownerOf(pathsOf(read(root, path) ?? ""), files, dirs));
    mine[index].push(path);
  }
  const out: string[] = [];
  state.targets.forEach((target, i) => {
    const back: string[] = [];
    const over: string[] = [];
    let growth = 0;
    for (const path of mine[i]) {
      const text = read(root, path);
      const size = sizeOf(root, path);
      growth += size - (state.files[path]?.size ?? 0);
      if (text === null) continue;
      if (size > RULE_LIMIT) {
        back.push(`take off: ${size - RULE_LIMIT} bytes from ${path}`);
        over.push(`OVER: ${path} ${size - RULE_LIMIT} bytes`);
      }
      if (pathsOf(text).length === 0) {
        back.push(`no paths: ${path}`);
        over.push(`no paths: ${path}`);
      }
    }
    if (growth > target.room) {
      back.push(`take off: ${growth - target.room} bytes`);
      over.push(`OVER: ${label(target.dir)} ${growth - target.room} bytes`);
    }
    if (back.length > 0 && !target.sent) {
      target.sent = true;
      out.push(`BACK: ${abs(root, target.brief)} | ${back.join(" | ")}`);
    } else target.over = over;
  });
  fs.writeFileSync(`${root}/${work}/state.json`, `${JSON.stringify(state, null, 2)}\n`);
  return out.length > 0 ? out : ["DONE"];
}

function request(root: string, args: string[]): string[] {
  const work = workOf(root, args[0]);
  if (args.length > 1) throw new Usage("request takes the id only: the description goes to the check-writer");
  if (!hasRunner(root)) return [`REFUSED: the runner of the checks, ${RUNNER}, is not installed: run /viber:setup, then ask again`];
  fs.rmSync(`${root}/${work}`, { recursive: true, force: true });
  return brief(root, work, { targets: [], files: {}, dead: [] }, []);
}

const PORT: PromptsPort = {
  readText: (path) => (fs.existsSync(path) ? fs.readFileSync(path, "utf8") : null),
  writeText: (path, text) => {
    fs.writeFileSync(path, text);
    return true;
  },
  exists: (path) => fs.existsSync(path),
};

/** Writes the prompts of the check-writer beside its brief and returns their path; `asked`: it is handed a `request:`. */
function prompts(root: string, checks: Writer, asked: boolean, red?: string): string {
  const file = abs(root, checks.brief.replace(/brief\.md$/, "prompts.md"));
  withPrompts("viber:check-writer", [`brief: ${abs(root, checks.brief)}`, ...(asked ? ["request: -"] : []), ...(red === undefined ? [] : [`red: ${red}`])], file, root, PORT);
  return file;
}

/** The lines naming what the check-writer is handed. */
const sentTo = (root: string, checks: Writer, asked: boolean): string[] => [`BRIEF: ${abs(root, checks.brief)}`, `PROMPTS: ${prompts(root, checks, asked)}`];

/** Copies the checks and their rule files, runs the checks to tell those red before the writer, writes the brief of the check-writer with the extra lines, and state.json; returns the BRIEF line. */
function brief(root: string, work: string, state: State, extra: string[]): string[] {
  const checks: Writer = { brief: `${work}/check-brief.md`, note: `${work}/check-note.md`, before: `${work}/checks-before`, sent: false, failing: [], restored: [] };
  saveChecks(root, `${root}/${checks.before}`);
  checks.failing = failingChecks(runChecks(root).output);
  fs.writeFileSync(`${root}/${checks.brief}`, `${[`root: ${root}`, `runner: ${abs(root, RUNNER)}`, ...extra, `note: ${abs(root, checks.note)}`].join("\n")}\n`);
  fs.writeFileSync(`${root}/${work}/state.json`, `${JSON.stringify({ ...state, checks }, null, 2)}\n`);
  return sentTo(root, checks, state.candidates === undefined && state.unpaired === undefined);
}

function turn(root: string, args: string[]): string[] {
  const work = workOf(root, args[0]);
  const state = loadState(root, work);
  // A second copy of the checks would hold what the writer changed.
  if (state.checks !== undefined) return state.checks.result === undefined ? sentTo(root, state.checks, false) : ["DONE"];
  if (!state.turns) return ["DONE"];
  const candidates = noted(root, state, "checkable:").flatMap((lines, target) =>
    lines.flatMap((line): Candidate[] => {
      const cut = line.indexOf("|");
      return cut < 0 ? [] : [{ target, file: repoRelative(root, line.slice(0, cut)), rule: line.slice(cut + 1).trim() }];
    }),
  );
  const lacking = state.update ? checkIds(root).filter((id) => regularText(`${root}/${checkRule(id)}`) === null) : [];
  const unpaired = loadableChecks(root, lacking);
  state.unloadable = lacking.filter((id) => !unpaired.includes(id));
  fs.writeFileSync(`${root}/${work}/state.json`, `${JSON.stringify(state, null, 2)}\n`);
  if (candidates.length === 0 && unpaired.length === 0) return ["DONE"];
  return brief(root, work, { ...state, candidates, unpaired }, [
    ...candidates.map(({ file, rule }, i) => `candidate: ${i + 1} | ${abs(root, file)} | ${rule}`),
    ...unpaired.map((id) => `no rule file: ${id}`),
  ]);
}

/** The note lines `<n> <sep> <text>` of the check-writer under the prefix, by candidate number. */
function answers(root: string, checks: Writer, prefix: string): Map<number, string> {
  const found = notedIn(root, checks.note, prefix).map((line) => /^(\d+)\s*[-|]\s*(.+)$/.exec(line));
  return new Map(found.filter((match) => match !== null).map((match) => [Number(match[1]), match[2]]));
}

interface Cover {
  id: string;
  /** `all`, or the part of the rule the check covers. */
  part: string;
}

/** The `covers:` lines of the check-writer, by candidate number. */
function coversOf(root: string, checks: Writer): Map<number, Cover> {
  const out = new Map<number, Cover>();
  for (const [n, text] of answers(root, checks, "covers:")) {
    const match = /^([\w.-]+)\s*\|\s*(.+)$/.exec(text);
    if (match !== null) out.set(n, { id: match[1], part: match[2] });
  }
  return out;
}

/** The ids of the checks the writer answers for: those whose file or rule file it changed, those its note says it added, corrected or removed and those it names as covering a candidate. A check `turn` briefed for a missing rule file is none by that file alone. */
function settled(root: string, state: State, checks: Writer): string[] {
  const changed = changedChecks(root, `${root}/${checks.before}`).flatMap((path) => {
    const id = checkIdOf(path);
    return id === null || (path === checkRule(id) && state.unpaired?.includes(id)) ? [] : [id];
  });
  // The note tells a check corrected in a data file alone.
  const said = ["added:", "corrected:", "removed:"].flatMap((prefix) => notedIn(root, checks.note, prefix)).flatMap((line) => /^[\w.-]+/.exec(line)?.[0] ?? []);
  const covering = [...coversOf(root, checks)].filter(([n]) => state.candidates?.[n - 1] !== undefined).map(([, { id }]) => id);
  return [...changed, ...said, ...covering];
}

/** The candidates whose check stands, by number: prove accepted the run and the pair valid, the check is there and nothing else was answered for it. */
function covered(root: string, state: State): Map<number, Cover> {
  const out = new Map<number, Cover>();
  const checks = state.checks;
  if (checks?.result !== "green") return out;
  const others = [answers(root, checks, "refused:"), answers(root, checks, "linter:")];
  for (const [n, cover] of coversOf(root, checks)) {
    const path = checkFile(cover.id);
    if (!others.some((answer) => answer.has(n)) && fs.existsSync(`${root}/${path}`)) out.set(n, cover);
  }
  return out;
}

/** Writes, per target with a rule to cut, the file naming the cuts and returns its CUT line. */
function cuts(root: string, work: string, state: State): string[] {
  const covers = covered(root, state);
  return state.targets.flatMap((target, i) => {
    const lines = (state.candidates ?? []).flatMap(({ target: owner, file, rule }, at) => {
      const cover = covers.get(at + 1);
      return owner !== i || cover === undefined ? [] : [`rule: ${abs(root, file)} | ${rule}`, `check: ${cover.id}`, `covered: ${cover.part}`];
    });
    if (lines.length === 0) return [];
    const path = `${work}/cut-${i + 1}.md`;
    fs.writeFileSync(`${root}/${path}`, `${lines.join("\n")}\n`);
    return [`CUT: ${abs(root, target.brief)} | cut: ${abs(root, path)}`];
  });
}

function prove(root: string, args: string[]): string[] {
  const work = workOf(root, args[0]);
  const state = loadState(root, work);
  const checks = state.checks;
  if (checks === undefined) throw new Usage(`no check-writer in ${work}/state.json: run request or turn first`);
  if (checks.result !== undefined) return [...cuts(root, work, state), "DONE"];
  // A runner the writer changed proves nothing.
  restoreChecks(root, `${root}/${checks.before}`, RUNNER);
  const run = runChecks(root);
  checks.log = `${work}/checks-${checks.sent ? 2 : 1}.log`;
  // Told on a red run too: the writer is sent back once for both.
  const own = settled(root, state, checks);
  const wrong = mismatches(root, [...own, ...(state.unpaired ?? [])]);
  const excused = checks.failing.filter((id) => !own.includes(id));
  const proven = isProven(run, excused);
  fs.writeFileSync(`${root}/${checks.log}`, `${run.output}${wrong.map((line) => `${line}\n`).join("")}`);
  let out = ["DONE"];
  if (proven && wrong.length === 0) checks.result = "green";
  else if (checks.sent) {
    checks.restored = restoreChecks(root, `${root}/${checks.before}`);
    checks.result = "restored";
    checks.mismatched = proven;
    checks.failed = [...new Set([...failingChecks(run.output).filter((id) => !excused.includes(id)), ...failingChecks(wrong.join("\n"))])];
  } else {
    checks.sent = true;
    out = [`BACK: ${abs(root, checks.brief)} | red: ${abs(root, checks.log)} | prompts: ${prompts(root, checks, state.candidates === undefined && state.unpaired === undefined, abs(root, checks.log))}`];
  }
  fs.writeFileSync(`${root}/${work}/state.json`, `${JSON.stringify(state, null, 2)}\n`);
  return [...cuts(root, work, state), ...out];
}

/** The report sections of the check-writer. */
function writerSections(root: string, state: State, checks: Writer): [string, string[]][] {
  const candidates = state.candidates ?? [];
  // A candidate is answered by its number: the report gives the rule instead.
  const named = (line: string): string => {
    const rule = candidates[Number(/^\d+(?=\s*-)/.exec(line)?.[0]) - 1];
    return rule === undefined ? line : line.replace(/^\d+/, () => `${rule.file} | ${rule.rule}`);
  };
  const lines = (...labels: string[]): string[] => labels.flatMap((name) => notedIn(root, checks.note, `${name}:`).map((text) => `${name}: ${text}`));
  const undone = checks.result === "restored";
  return [
    ["Checks", undone ? [] : lines("added", "corrected", "removed", "rule file")],
    [
      "Restored checks",
      undone
        ? [
            `${checks.mismatched ? "a check and its rule file did not match" : "the runner was red"} after the correction too, so no change was kept: ${checks.log}`,
            ...(checks.failed ?? []).map((id) => `failed: ${id}`),
            ...checks.restored.map((path) => `put back: ${path}`),
          ]
        : [],
    ],
    ["Refused checks", notedIn(root, checks.note, "refused:").map(named)],
    ["Linter rules to enable", notedIn(root, checks.note, "linter:").map(named)],
  ];
}

/** The report sections on checks, those of the editors joined with those of the check-writer. */
function checkSections(root: string, state: State): [string, string[]][] {
  const sections = state.checks === undefined ? [] : writerSections(root, state, state.checks);
  if (!state.turns) return sections;
  const linter = [...noted(root, state, "linter:").flat(), ...(sections.find(([heading]) => heading === "Linter rules to enable")?.[1] ?? [])];
  const kept = noted(root, state, "text:").flat();
  const checks = state.checks;
  if (checks !== undefined) {
    const answered = [covered(root, state), answers(root, checks, "refused:"), answers(root, checks, "linter:")];
    const why = checks.result === "restored" ? "its check was put back, the correction failed too" : "the check-writer left no check and no reason";
    (state.candidates ?? []).forEach(({ file, rule }, i) => {
      if (!answered.some((answer) => answer.has(i + 1))) kept.push(`${file} | ${rule} - ${why}`);
    });
  }
  const claimed = new Set([...claimsOf(root, state).flat(), ...state.targets.flatMap((target) => target.rules)]);
  const given = [...kept, ...linter, ...(sections.find(([heading]) => heading === "Refused checks")?.[1] ?? [])];
  const silent = viberRules(root).filter((path) => claimed.has(path) && !given.some((line) => line.includes(path)));
  return [
    ...sections.filter(([heading]) => heading !== "Linter rules to enable"),
    ["Linter rules to enable", linter],
    ["Rules kept as text", [...kept, ...silent.map((path) => `no reason given: ${path}`)]],
  ];
}

function report(root: string, args: string[]): string[] {
  const work = workOf(root, args[0]);
  const state = loadState(root, work);
  const sections: [string, string[]][] = [
    ["Proposed checks", noted(root, state, "check:").flat()],
    ["CLAUDE.md", noted(root, state, "claude:").flat()],
    ["Removed rules", noted(root, state, "removed:").flat()],
    ["Dead rules", state.dead],
    ["Over budget", state.targets.flatMap((target) => target.over)],
    ...checkSections(root, state),
    ["Checks left with no rule file", (state.unloadable ?? []).map((id) => `${id}: the check does not load`)],
    ["Missing notes", [...state.targets, ...(state.checks === undefined ? [] : [state.checks])].filter(({ note }) => read(root, note) === null).map(({ note }) => note)],
  ];
  const out = ["# Rules report"];
  for (const [heading, items] of sections) if (items.length > 0) out.push("", `## ${heading}`, "", ...items.map((item) => `- ${item}`));
  fs.writeFileSync(`${root}/${work}/report.md`, `${out.join("\n")}\n`);
  return out;
}

/** Runs one call, prints its lines and returns the exit code. */
export function run(args: string[], cwd: string): number {
  try {
    const top = git(cwd, ["rev-parse", "--show-toplevel"]);
    if (top.exit !== 0) throw new Usage("not inside a git repository");
    const root = top.out.trim().replaceAll("\\", "/");
    const [command, ...rest] = args;
    let out: string[];
    if (command === "list") out = own(root).map((path) => `OWN: ${abs(root, path)}`);
    else if (command === "prepare") out = prepare(root, cwd, rest);
    else if (command === "check") out = check(root, rest);
    else if (command === "turn") out = turn(root, rest);
    else if (command === "request") out = request(root, rest);
    else if (command === "prove") out = prove(root, rest);
    else if (command === "report") out = report(root, rest);
    else throw new Usage("usage: rules.sh list | prepare <id> <update|rewrite> [<dir>...] [--adopt <file>...] | turn <id> | check <id> | request <id> | prove <id> | report <id>");
    if (out.length > 0) process.stdout.write(`${out.join("\n")}\n`);
    return out[0]?.startsWith("REFUSED:") ? 3 : 0;
  } catch (error) {
    process.stderr.write(`error: rules.sh: ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
}
