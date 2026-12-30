/*
 * scope-run.test.ts - the call that reads the history for a review, over a
 * file system, a git and a clock held in memory.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { runScope, type Result } from "../../../../../viber/skills/architect/scripts/lib/scope-run.ts";

interface Commit {
  at: Date;
  files: string[];
}

interface World {
  /** The files on disk, absolute. */
  disk?: string[];
  /** Links on disk: the path as spelled, and the one it names. */
  links?: Record<string, string>;
  commits?: Commit[];
  cwd?: string;
  git?: boolean;
  now?: Date;
}

const RECENT = new Date(2026, 6, 1);
const OLD = new Date(2026, 1, 14);

const recent = (...files: string[]): Commit => ({ at: RECENT, files });

/** The commits with as many more, all older than 6 months, as bring them to `total`. */
const upTo = (total: number, commits: Commit[]): Commit[] => [...commits, ...Array.from({ length: total - commits.length }, () => ({ at: OLD, files: ["src/old.ts"] }))];

/** Runs one call in the repository /r, at noon on 2026-08-15 unless told otherwise. */
function call(argv: string[], { disk = [], links = {}, commits = [], cwd = "/r", git = true, now = new Date(2026, 7, 15, 12, 3, 4) }: World): Result & { written: Record<string, string> } {
  const written: Record<string, string> = {};
  const real = (path: string): string => {
    const plain = path.replaceAll("/./", "/").replace(/\/\.?$/, "");
    const link = Object.keys(links).find((each) => plain === each || plain.startsWith(`${each}/`));
    return link === undefined ? plain : `${links[link]}${plain.slice(link.length)}`;
  };
  const kind = (path: string): "file" | "dir" | null => (disk.includes(real(path)) ? "file" : disk.some((file) => file.startsWith(`${real(path)}/`)) ? "dir" : null);
  const result = runScope(argv, cwd, {
    fs: {
      kind,
      realPath: (path) => (kind(path) === null ? null : real(path)),
      writeText: (path, text) => {
        written[path] = text;
        return true;
      },
    },
    git: {
      repoRoot: () => (git ? "/r" : null),
      commitCount: () => commits.length,
      changedSince: (_root, since) => commits.filter(({ at }) => at >= since).map(({ files }) => files),
    },
    clock: { now: () => new Date(now) },
  });
  return { ...result, written };
}

const WITH_FILES = "HISTORY=yes\nSTAMP=20260815120304\nFILES=/out/files.txt\n";
const scoped = (scope: string): string => `HISTORY=yes\nSTAMP=20260815120304\nSCOPE=${scope}\nFILES=/out/files.txt\n`;
const WITHOUT = "HISTORY=no\nSTAMP=20260815120304\n";

test("start without a path writes the files changed in the last 6 months, most often changed first", () => {
  const disk = ["/r/a.ts", "/r/src/b c.ts", "/r/src/old.ts"];
  const commits = upTo(20, [recent("a.ts"), recent("a.ts", "src/b c.ts"), recent("src/b c.ts"), { at: new Date(2026, 1, 16), files: ["src/b c.ts"] }]);
  const done = call(["start", "/out"], { disk, commits });
  assert.equal(done.stdout, WITH_FILES);
  assert.deepEqual(done.written, { "/out/files.txt": "3 src/b c.ts\n2 a.ts\n" });
});

test("start leaves out a file that no longer exists", () => {
  const commits = upTo(20, [recent("gone.ts", "a.ts"), recent("gone.ts")]);
  assert.deepEqual(call(["start", "/out"], { disk: ["/r/a.ts"], commits }).written, { "/out/files.txt": "1 a.ts\n" });
});

test("start with a path names it from the repository root, lists only the files at or below it and counts the commits of the whole repository", () => {
  const disk = ["/r/a.ts", "/r/src/b.ts", "/r/src/lib/c.ts", "/r/src2/d.ts"];
  const commits = upTo(20, [recent("a.ts", "src/b.ts", "src/lib/c.ts", "src2/d.ts"), recent("src/lib/c.ts")]);
  const below = "2 src/lib/c.ts\n1 src/b.ts\n";
  const cases: [string, string, string, string][] = [
    ["src", "/r", "src", below],
    ["./src/", "/r", "src", below],
    ["/r/src", "/r", "src", below],
    ["/link/src", "/r", "src", below],
    [".", "/r/src", "src", below],
    ["lib", "/r/src", "src/lib", "2 src/lib/c.ts\n"],
    ["src/b.ts", "/r", "src/b.ts", "1 src/b.ts\n"],
    [".", "/r", ".", "2 src/lib/c.ts\n1 a.ts\n1 src/b.ts\n1 src2/d.ts\n"],
  ];
  for (const [path, cwd, scope, expected] of cases) {
    const done = call(["start", "/out", path], { disk, links: { "/link": "/r" }, commits, cwd });
    assert.equal(done.stdout, scoped(scope), `${path} in ${cwd}`);
    assert.deepEqual(done.written, { "/out/files.txt": expected }, `${path} in ${cwd}`);
  }
});

test("start from a subdirectory writes a relative out dir below the repository root", () => {
  const done = call(["start", ".temp/x"], { disk: ["/r/src/b.ts"], commits: upTo(20, [recent("src/b.ts")]), cwd: "/r/src" });
  assert.equal(done.stdout, "HISTORY=yes\nSTAMP=20260815120304\nFILES=.temp/x/files.txt\n");
  assert.deepEqual(done.written, { "/r/.temp/x/files.txt": "1 src/b.ts\n" });
});

test("start with a path outside the repository counts as having no history", () => {
  const done = call(["start", "/out", "/other"], { disk: ["/r/a.ts", "/other/x.ts"], commits: upTo(20, [recent("a.ts")]) });
  assert.equal(done.stdout, `${WITHOUT}SCOPE=/other\n`);
});

test("start with a path that does not exist prints STOP=no-path alone and writes nothing", () => {
  const done = call(["start", "/out", "nope"], { disk: ["/r/a.ts"], commits: upTo(20, [recent("a.ts")]) });
  assert.equal(done.stdout, "STOP=no-path\n");
  assert.deepEqual(done.written, {});
});

test("the history counts from 20 commits on", () => {
  for (const [total, expected] of [[0, WITHOUT], [19, WITHOUT], [20, WITH_FILES]] as const) {
    const commits = upTo(20, [recent("a.ts")]).slice(0, total);
    assert.equal(call(["start", "/out"], { disk: ["/r/a.ts"], commits }).stdout, expected, `${total} commits`);
  }
});

test("start without git prints HISTORY=no and does not fail", () => {
  const { stdout, exit } = call(["start", "/out"], { disk: ["/r/a.ts"], git: false });
  assert.deepEqual({ stdout, exit }, { stdout: WITHOUT, exit: 0 });
  assert.equal(call(["start", "/out", "./src/"], { disk: ["/r/src/b.ts"], git: false }).stdout, `${WITHOUT}SCOPE=src\n`);
});

test("commits counts a commit touching several of the files once, and none older than 6 months", () => {
  const commits = upTo(20, [recent("a.ts", "src/b.ts"), recent("a.ts"), recent("src/b.ts"), recent("c.ts")]);
  const disk = ["/r/a.ts", "/r/src/b.ts", "/r/c.ts", "/r/src/old.ts"];
  assert.equal(call(["commits", "a.ts", "src/b.ts"], { disk, commits }).stdout, "COMMITS=3\n");
  assert.equal(call(["commits", "a.ts", "/r/src/b.ts"], { disk, commits, cwd: "/r/src" }).stdout, "COMMITS=3\n");
  assert.equal(call(["commits", "src/old.ts"], { disk, commits }).stdout, "COMMITS=0\n");
});

test("commits counts the commits of a link itself, not those of the file it names", () => {
  const commits = upTo(20, [recent("a.ts"), recent("a.ts"), recent("a.ts"), recent("link.ts")]);
  const world = { disk: ["/r/a.ts"], links: { "/r/link.ts": "/r/a.ts", "/link": "/r" }, commits };
  for (const file of ["link.ts", "./link.ts", "/r/link.ts", "/link/link.ts"]) assert.equal(call(["commits", file], world).stdout, "COMMITS=1\n", file);
  assert.equal(call(["commits", "/link/a.ts"], world).stdout, "COMMITS=3\n");
});

test("the period starts on the last day of a month too short for the day of the call", () => {
  const commits = [{ at: new Date(2026, 2, 1), files: ["a.ts"] }, { at: new Date(2026, 1, 27), files: ["a.ts"] }];
  assert.equal(call(["commits", "a.ts"], { disk: ["/r/a.ts"], commits, now: new Date(2026, 7, 31, 12) }).stdout, "COMMITS=1\n");
});
