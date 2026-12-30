/*
 * temp-repo.ts - a directory under the OS temp dir for a script that reads the
 * real file system, and runners of a .ts entry and of a .sh script in it. git runs with no
 * global or system config and no excludes file, so the user's excludes never
 * hide a file.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { delimiter, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "core.excludesFile",
  GIT_CONFIG_VALUE_0: "/dev/null",
  GIT_DIR: undefined,
  GIT_WORK_TREE: undefined,
  GIT_INDEX_FILE: undefined,
};

/** A fresh directory, its real path with `/` separators, as an entry prints it; `git` makes it an empty repository. */
export function tempDir(git = false): string {
  const dir = fs.realpathSync(fs.mkdtempSync(`${os.tmpdir()}/viber-test-`)).replaceAll("\\", "/");
  if (git) spawnSync("git", ["init", "-q"], { cwd: dir, env: ENV });
  return dir;
}

export const removeDir = (dir: string): void => fs.rmSync(dir, { recursive: true, force: true });

/** Writes each file under dir, creating its parents. */
export function writeFiles(dir: string, files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    fs.mkdirSync(dirname(`${dir}/${path}`), { recursive: true });
    fs.writeFileSync(`${dir}/${path}`, text);
  }
}

/** Commits every file of the repository dir. */
export function commitAll(dir: string): void {
  spawnSync("git", ["add", "-A"], { cwd: dir, env: ENV });
  spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "x"], { cwd: dir, env: ENV });
}

/** The stdout of a git command in dir, run as the user `t`. */
export const git = (dir: string, ...args: string[]): string =>
  spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir, env: ENV, encoding: "utf-8" }).stdout;

/** Gives the repository dir a user, for a script that commits by itself. */
export function setUser(dir: string): void {
  for (const [key, value] of [["user.name", "t"], ["user.email", "t@t"], ["commit.gpgsign", "false"]]) git(dir, "config", key, value);
}

export interface Done {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** Runs the repo-relative .ts entry with the args in cwd, `input` on its stdin. */
export function callEntry(entry: string, args: string[], cwd: string, input = ""): Done {
  return spawnSync(process.execPath, [`${REPO}/${entry}`, ...args], { cwd, env: ENV, input, encoding: "utf-8" });
}

/** Its stdout lines, the empty ones left out. */
export function runEntry(entry: string, args: string[], cwd: string): string[] {
  return callEntry(entry, args, cwd).stdout.split("\n").filter((line) => line !== "");
}

/**
 * Runs the repo-relative .sh script with the args in cwd under the shell its first line names, a `gh` whose body is
 * the sh text `gh` first on PATH. `calls` holds the arguments of each call of that gh, joined by blanks.
 */
export function runShell(script: string, args: string[], cwd: string, gh = "exit 1", env: Record<string, string> = {}): Done & { calls: string[] } {
  const bin = tempDir();
  try {
    fs.writeFileSync(`${bin}/gh`, `#!/bin/sh\nprintf '%s\\n' "$*" | tr '\\n' ' ' >> "${bin}/calls"\necho >> "${bin}/calls"\n${gh}\n`, { mode: 0o755 });
    const path = `${REPO}/${script}`;
    const shell = /^#!.*\bbash\b/.test(fs.readFileSync(path, "utf-8")) ? "bash" : "sh";
    // On Windows the MSYS runtime reads a bare `'` in its command line as a quote: each argument goes double-quoted and verbatim.
    const windows = process.platform === "win32";
    const line = [path, ...args].map((arg) => (windows ? `"${arg}"` : arg));
    const done = spawnSync(shell, line, { cwd, env: { ...ENV, ...env, PATH: `${bin}${delimiter}${process.env.PATH}` }, input: "", encoding: "utf-8", windowsVerbatimArguments: windows });
    const calls = fs.existsSync(`${bin}/calls`) ? fs.readFileSync(`${bin}/calls`, "utf-8").split("\n").map((call) => call.trim()).filter((call) => call !== "") : [];
    return { status: done.status, stdout: done.stdout, stderr: done.stderr, calls };
  } finally {
    removeDir(bin);
  }
}
