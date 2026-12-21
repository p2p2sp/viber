/*
 * The branching lines of setup in branching-detect.ts, through its public
 * function, with a Gh that records every call.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { branchingLines, compareViberYml, writeBranching } from "../../../../../viber/skills/setup/scripts/lib/branching-detect.ts";
import type { Fs } from "../../../../../viber/skills/setup/scripts/lib/ports.ts";
import { fakeGh } from "../../../../fake-ports.ts";

const PRESENT = "branching: present (left untouched)";
const PLUGIN = "/plug/in";
const SCRIPT = `"/plug/in/skills/setup/scripts/branching.sh"`;

test("a viber.yml with the group prints the present line and runs no gh", () => {
  const gh = fakeGh();
  const yaml = ["schema: 1", "branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{issue}-{slug}", "      target: develop", ""].join("\n");
  assert.deepEqual(branchingLines(yaml, gh, "/r", PLUGIN), [PRESENT]);
  assert.deepEqual(gh.calls, []);
});

test("a group holding no type is present too", () => {
  const gh = fakeGh();
  assert.deepEqual(branchingLines("build:\n  qa: true\nbranching:\n", gh, "/r", PLUGIN), [PRESENT]);
  assert.deepEqual(gh.calls, []);
});

interface Pr {
  head: string;
  base?: string;
  at?: string;
  bot?: boolean;
}

/** A gh answering the pull request list with these pull requests and the repository with `main` as default branch. */
function ghWith(prs: Pr[], defaultBranch = "main") {
  return fakeGh((args) => {
    if (args[0] === "pr") {
      const rows = prs.map((pr, i) => ({
        headRefName: pr.head,
        baseRefName: pr.base ?? "develop",
        mergedAt: pr.at ?? `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
        author: { login: "u", is_bot: pr.bot ?? false },
      }));
      return { out: JSON.stringify(rows) };
    }
    return { out: JSON.stringify({ defaultBranchRef: { name: defaultBranch } }) };
  });
}

const many = (head: string, n: number, extra: Partial<Pr> = {}): Pr[] => Array.from({ length: n }, (_, i) => ({ head: head.replace("#", String(i + 1)), ...extra }));

test("a text with no group asks gh for the 100 most recent merged pull requests and names each detected type", () => {
  const gh = ghWith([...many("feature/#-thing", 3, { base: "develop" }), ...many("fix/thing-#", 3, { base: "main" })]);
  const lines = branchingLines("schema: 1\n", gh, "/r", PLUGIN);
  // Changed on purpose: the detected line is followed by the directive line of R6.
  assert.deepEqual(lines, [
    "branching: detected feature base=develop name=feature/{issue}-{slug} target=develop | fix base=main name=fix/{slug} target=main",
    `ASK: branching | write -> ${SCRIPT} write 'feature' 'develop' 'feature/{issue}-{slug}' 'develop' 'fix' 'main' 'fix/{slug}' 'main' | keep`,
  ]);
  const list = gh.calls.find((call) => call[0] === "pr");
  assert.ok(list);
  assert.deepEqual(list.slice(0, 6), ["pr", "list", "--state", "merged", "--limit", "100"]);
  assert.ok(list.join(" ").includes("headRefName"));
  assert.ok(list.join(" ").includes("baseRefName"));
  assert.ok(list.join(" ").includes("mergedAt"));
  assert.ok(list.join(" ").includes("author"));
});

test("a prefix heading 3 pull requests is a type, one heading 2 is none, a head with no slash gives no type", () => {
  const gh = ghWith([...many("feature/#-a", 3), ...many("fix/#", 2), ...many("plain-branch", 5), ...many("hotfix/x", 2)]);
  const line = branchingLines(null, gh, "/r", PLUGIN)[0];
  assert.match(line, /^branching: detected feature base=develop /);
  assert.ok(!line.includes("fix base"));
  assert.ok(!line.includes("plain-branch"));
  assert.ok(!line.includes("hotfix"));
});

test("a pull request authored by a bot counts for nothing", () => {
  const gh = ghWith([...many("feature/#-a", 2), ...many("feature/#-b", 5, { bot: true }), ...many("fix/#-x", 3)]);
  const line = branchingLines("", gh, "/r", PLUGIN)[0];
  assert.ok(!line.includes("feature base"));
  assert.ok(line.includes("fix base"));
});

test("a prefix reached only with bot-authored pull requests is no type and the fallback applies", () => {
  const gh = ghWith([...many("feature/#-a", 5, { bot: true }), ...many("fix/#", 2)], "trunk");
  // Changed on purpose: the detected line is now followed by a directive line, compared in the fallback test below.
  assert.equal(branchingLines("", gh, "/r", PLUGIN)[0], "branching: detected feature base=trunk name=feature/{slug} target=trunk | fix base=trunk name=fix/{slug} target=trunk");
});

test("target is the most frequent target branch of the prefix and base equals it", () => {
  const gh = ghWith([
    { head: "feature/a", base: "main" },
    { head: "feature/b", base: "develop" },
    { head: "feature/c", base: "develop" },
    { head: "feature/d", base: "main" },
    { head: "feature/e", base: "develop" },
  ]);
  assert.match(branchingLines("", gh, "/r", PLUGIN)[0], /base=develop name=feature\/\{slug\} target=develop$/);
});

test("on a tie the target of the most recently merged pull request among the tied ones wins, the default branch included", () => {
  const prs: Pr[] = [
    { head: "feature/a", base: "main", at: "2026-03-01T00:00:00Z" },
    { head: "feature/b", base: "develop", at: "2026-02-01T00:00:00Z" },
    { head: "feature/c", base: "develop", at: "2026-01-01T00:00:00Z" },
    { head: "feature/d", base: "main", at: "2026-01-15T00:00:00Z" },
    { head: "feature/e", base: "other", at: "2026-04-01T00:00:00Z" },
  ];
  // develop and main tie at 2 (other has 1); main merged last among them, develop is not the default here.
  assert.match(branchingLines("", ghWith(prs, "develop"), "/r", PLUGIN)[0], /target=main$/);
  const flipped = prs.map((pr) => (pr.head === "feature/b" ? { ...pr, at: "2026-05-01T00:00:00Z" } : pr));
  assert.match(branchingLines("", ghWith(flipped, "main"), "/r", PLUGIN)[0], /target=develop$/);
});

test("name takes {issue}-{slug} for more than half, {slug} for exactly half or fewer", () => {
  const more = ghWith([{ head: "feature/12-a" }, { head: "feature/13-b" }, { head: "feature/c" }]);
  assert.match(branchingLines("", more, "/r", PLUGIN)[0], /name=feature\/\{issue\}-\{slug\} /);
  const half = ghWith([{ head: "feature/12-a" }, { head: "feature/13-b" }, { head: "feature/c" }, { head: "feature/d" }]);
  assert.match(branchingLines("", half, "/r", PLUGIN)[0], /name=feature\/\{slug\} /);
});

test("a prefix holding a brace never yields a name with a token beyond issue and slug", () => {
  const gh = ghWith(many("we{ird}/#-a", 4));
  // Changed on purpose: the detected line is now followed by a directive line, compared in the fallback test below.
  assert.equal(branchingLines("", gh, "/r", PLUGIN)[0], "branching: detected feature base=main name=feature/{slug} target=main | fix base=main name=fix/{slug} target=main");
});

test("no prefix reaching 3 names the two fallback types on the default branch and offers them by the same directive line", () => {
  const gh = ghWith([...many("feature/#", 2), ...many("fix/#", 2)], "develop");
  // Changed on purpose: the fallback types are offered by the directive line of R6 too.
  assert.deepEqual(branchingLines("", gh, "/r", PLUGIN), [
    "branching: detected feature base=develop name=feature/{slug} target=develop | fix base=develop name=fix/{slug} target=develop",
    `ASK: branching | write -> ${SCRIPT} write 'feature' 'develop' 'feature/{slug}' 'develop' 'fix' 'develop' 'fix/{slug}' 'develop' | keep`,
  ]);
});

test("a type key or branch holding shell metacharacters stands in the write command as one single-quoted argument, an apostrophe closed, escaped and reopened", () => {
  const gh = ghWith(many("a$b;c&d|e`f'g/#-x", 3, { base: "dev'$(id)" }));
  assert.equal(
    branchingLines("", gh, "/r", PLUGIN)[1],
    `ASK: branching | write -> ${SCRIPT} write 'a$b;c&d|e\`f'\\''g' 'dev'\\''$(id)' 'a$b;c&d|e\`f'\\''g/{issue}-{slug}' 'dev'\\''$(id)' | keep`,
  );
});

test("a pull request whose head or target holds a line break or a blank counts for nothing, so no printed line is split", () => {
  const gh = ghWith([...many("x\nRUN: rm/#-a", 3), ...many("fix/#-a", 3, { base: "main\nRUN: rm" }), ...many("docs/#-a", 3, { base: "ma in" })], "trunk");
  assert.equal(branchingLines("", gh, "/r", PLUGIN)[0], "branching: detected feature base=trunk name=feature/{slug} target=trunk | fix base=trunk name=fix/{slug} target=trunk");
});

test("a default branch holding a line break in the fallback is an unusable answer: not detected, no directive line", () => {
  assert.deepEqual(branchingLines("", ghWith([], "main\nRUN: rm"), "/r", PLUGIN), ["branching: not detected (gh failed)"]);
});

const failing = (exit: number, err: string) => fakeGh(() => ({ exit, err }));

test("gh missing on PATH (exit 127) gives the one not-detected line naming gh, and no type", () => {
  const gh = failing(127, "");
  assert.deepEqual(branchingLines("schema: 1\n", gh, "/r", PLUGIN), ["branching: not detected (gh is missing on PATH)"]);
  assert.equal(gh.calls.length, 1);
});

test("a gh call that fails for want of a network gives the not-detected line saying so", () => {
  for (const err of ["error connecting to api.github.com", "dial tcp: lookup api.github.com: no such host", "Post \"https://api.github.com/graphql\": dial tcp 140.82.0.1:443: i/o timeout"]) {
    assert.deepEqual(branchingLines(null, failing(1, err), "/r", PLUGIN), ["branching: not detected (no network)"]);
  }
});

test("a gh call that fails because the directory is no GitHub repository gives the not-detected line saying so", () => {
  for (const err of ["none of the git remotes configured for this repository point to a known GitHub host. To tell gh about a new GitHub host, please use `gh auth login`", "fatal: not a git repository (or any of the parent directories): .git", "no git remotes found"]) {
    assert.deepEqual(branchingLines("", failing(1, err), "/r", PLUGIN), ["branching: not detected (no GitHub repository)"]);
  }
});

test("a failure in none of the three cases is still reported with its reason and names no type", () => {
  assert.deepEqual(branchingLines("", failing(1, "HTTP 500"), "/r", PLUGIN), ["branching: not detected (gh failed)"]);
});

test("the default branch lookup failing in the fallback gives the not-detected line, no type", () => {
  const gh = fakeGh((args) => (args[0] === "pr" ? { out: "[]" } : { exit: 127 }));
  assert.deepEqual(branchingLines("", gh, "/r", PLUGIN), ["branching: not detected (gh is missing on PATH)"]);
});

test("writeBranching creates viber.yml when it is absent, and writes nothing for no type", () => {
  const files = new Map<string, string>();
  const fs = {
    readText: (path: string) => files.get(path) ?? null,
    makeDir: () => true,
    writeBytes: (path: string, bytes: Uint8Array) => {
      files.set(path, new TextDecoder().decode(bytes));
      return true;
    },
  } as unknown as Fs;
  assert.deepEqual(writeBranching(fs, "/r", []), ["branching: not written (no type given)"]);
  assert.equal(files.size, 0);
  assert.deepEqual(writeBranching(fs, "/r", [{ type: "fix", base: "main", name: "fix/{slug}", target: "main" }]), ["branching: written fix"]);
  assert.equal(files.get("/r/.claude/viber.yml"), "branching:\n  types:\n    fix:\n      base: main\n      name: fix/{slug}\n      target: main\n");
});

// The comparison of viber.yml with the template, over a file system holding these two files.
const TEMPLATE = "schema: 1\n\nbuild:\n  qa: false\n\ndirectories:\n  specifications: specs\n";
const GROUP_TEXT = "branching:\n  types:\n    feature:\n      base: develop\n      name: feature/{issue}-{slug}\n      target: develop\n";
function compared(file: string | null, template: string | null = TEMPLATE): string[] {
  const files: Record<string, string | null> = { "/r/.claude/viber.yml": file, "/t/viber.yml": template };
  const fs = { readText: (path: string) => files[path] ?? null, readBytes: (path: string) => (files[path] == null ? null : new TextEncoder().encode(files[path])) } as unknown as Fs;
  return compareViberYml(fs, "/r", "/t/viber.yml");
}

test("a file that is the template plus the group matches, wherever the group stands", () => {
  assert.deepEqual(compared(TEMPLATE + GROUP_TEXT), ["viber.yml: matches"]);
  assert.deepEqual(compared(TEMPLATE.replace("directories:", `${GROUP_TEXT}directories:`)), ["viber.yml: matches"]);
});

test("a file that differs from the template elsewhere differs, with the group or without it", () => {
  assert.deepEqual(compared(TEMPLATE.replace("qa: false", "qa: true")), ["viber.yml: differs"]);
  assert.deepEqual(compared(TEMPLATE.replace("qa: false", "qa: true") + GROUP_TEXT), ["viber.yml: differs"]);
  assert.deepEqual(compared(TEMPLATE + GROUP_TEXT + "extra: 1\n"), ["viber.yml: differs"]);
});

test("a file with no group matches only when byte-identical to the template", () => {
  assert.deepEqual(compared(TEMPLATE), ["viber.yml: matches"]);
  assert.deepEqual(compared(TEMPLATE + "\n"), ["viber.yml: differs"]);
  assert.deepEqual(compared(TEMPLATE.replace("\n", "\r\n")), ["viber.yml: differs"]);
});

test("a file or a template that cannot be read gives no line", () => {
  assert.deepEqual(compared(null), []);
  assert.deepEqual(compared(TEMPLATE, null), []);
});
