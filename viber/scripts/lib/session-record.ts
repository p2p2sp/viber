/*
 * session-record.ts - the record of the files the agents of one session wrote
 * while a run of a build is open: the PostToolUse hook on Edit, Write and
 * NotebookEdit (hooks/scripts/write-record.ts) appends each written path, a
 * build script opens the record on its start, reads it before a commit and
 * closes it on its END. Beside it the hook keeps one record per coder, which
 * no build opens or closes.
 *
 * Contract:
 *   place  : <repository root>/.temp/viber/records/<session id>, one absolute
 *            path a line, never committed. A session id holding anything but
 *            letters, digits, `.`, `_` and `-` (or only dots) has no record.
 *   agent  : <repository root>/.temp/viber/agent-records/<session id>/<agent
 *            id>, the paths that agent alone wrote, in the same line format.
 *            The hook creates it on the first write of a coder, a build open or
 *            not, only where the runner of the checks is installed; an agent
 *            id is held to the rule of the session id.
 *   open   : writes the record empty: a record a run left open counts for
 *            nothing. With an owner (the Full flow: the name of its run) the
 *            first line is `# run: <owner>`, which is no entry; any other
 *            open leaves none, so `recordOwner` tells a run whether the
 *            session's record is still the one it opened.
 *   coders : a line `# start: <agent id>` when a coder starts, `# by: <agent
 *            id>` right above each entry a coder wrote, and `# told: <agent id>
 *            <lines> <path>` once that coder was told of the writes of others
 *            to <path> among the first <lines> lines. `newsFor` reads them.
 *   close  : removes it; the hook then records nothing for the session.
 *   read   : the recorded paths repo-relative with `/`, each once, in the
 *            order first written; a path outside the repository is left out.
 *            No record: none. With `from`, only the entries after the first
 *            `from` ones (`recordLength` gives the count of entries so far).
 *            A line opening on `#` is no entry and counts in neither.
 *   paths  : every `\` is turned to `/`, a drive letter is lowercased, a
 *            leading `//` (a UNC path) is kept, and a path is absolute when
 *            it opens on `/` or `<letter>:`. A drive path is compared with
 *            the root ignoring case, and against a drive root a Git Bash path
 *            `/<letter>/...` stands for `<letter>:/...`.
 */

import path from "node:path";
import type { Fs } from "../../skills/full-implementor/scripts/lib/ports.ts";

const ID_RE = /^[A-Za-z0-9._-]+$/;

/** The path with `/` separators, `.` and `..` resolved, a lowercase drive letter and the leading `//` of a UNC path kept. */
export function normalPath(raw: string): string {
  const slashed = raw.replace(/\\/g, "/");
  const drive = /^[A-Za-z]:/.test(slashed) ? slashed.slice(0, 2).toLowerCase() : "";
  // posix.normalize collapses the leading `//` of a UNC path, which then names a directory of the current drive.
  const unc = drive === "" && /^\/\/[^/]/.test(slashed) ? "/" : "";
  const rest = path.posix.normalize(slashed.slice(drive.length) || "/");
  const out = `${drive}${unc}${rest}`;
  return out.length > 1 && out.endsWith("/") && !/^[a-z]:\/$/.test(out) ? out.slice(0, -1) : out;
}

export function isAbsolutePath(raw: string): boolean {
  return /^(\/|\\|[A-Za-z]:)/.test(raw);
}

/** True for an id that can name a file. */
export function isSafeId(id: string): boolean {
  return ID_RE.test(id) && !/^\.+$/.test(id);
}

/** The record file of the session under the root; null for a session id that cannot name a file. */
export function recordFile(root: string, session: string): string | null {
  return isSafeId(session) ? `${normalPath(root)}/.temp/viber/records/${session}` : null;
}

/** The record file of one agent of the session under the root; null for an id that cannot name a file. */
export function agentRecordFile(root: string, session: string, agent: string): string | null {
  return isSafeId(session) && isSafeId(agent) ? `${normalPath(root)}/.temp/viber/agent-records/${session}/${agent}` : null;
}

const OWNER = "# run: ";

/** Begins the session's record anew, its first line naming `owner` when one is given; false when it could not be written. */
export function openRecord(fs: Fs, root: string, session: string, owner = ""): boolean {
  const file = recordFile(root, session);
  return file !== null && fs.writeText(file, owner === "" ? "" : `${OWNER}${owner}\n`);
}

/** The owner the first line of the session's record names; null with no record or a record opened with none. */
export function recordOwner(fs: Fs, root: string, session: string): string | null {
  const file = recordFile(root, session);
  const first = (file === null ? null : fs.readText(file))?.split(/\r?\n/)[0] ?? "";
  return first.startsWith(OWNER) ? first.slice(OWNER.length).trim() : null;
}

/** The line of a coder that starts. */
export const startLine = (agent: string): string => `# start: ${agent}\n`;

/** The entry of a path a coder wrote: one text, so no write of another agent lands between its lines. */
export const coderEntry = (agent: string, path: string): string => `# by: ${agent}\n${path}\n`;

/** The line of a coder told of the writes of others to the path, `text` being the record it was read from. */
export const toldLine = (agent: string, text: string, path: string): string => `# told: ${agent} ${text.split("\n").length - 1} ${path}\n`;

/** The paths the coder wrote that another coder wrote too since the first one started, or was last told of them. */
export function newsFor(text: string, agent: string): string[] {
  const lines = text.split("\n");
  const mine = new Set<string>();
  const told = new Map<string, number>();
  const others: Array<{ at: number; path: string }> = [];
  let start = -1;
  for (const [at, line] of lines.entries()) {
    const [, kind, id, rest] = /^# (start|by|told): (\S+) ?(.*)$/.exec(line) ?? [];
    if (kind === "by" && id !== agent) others.push({ at, path: lines[at + 1] });
    if (id !== agent) continue;
    if (kind === "by") mine.add(lines[at + 1]);
    // With no start line (the hook of the start failed) its first write is the earliest sign of it.
    if (start < 0) start = at;
    const seen = kind === "told" ? /^(\d+) (.*)$/.exec(rest) : null;
    if (seen !== null) told.set(seen[2], Number(seen[1]));
  }
  return [...new Set(others.filter(({ at, path }) => mine.has(path) && at >= Math.max(start, told.get(path) ?? 0)).map(({ path }) => path))];
}

export function closeRecord(fs: Fs, root: string, session: string): void {
  const file = recordFile(root, session);
  if (file !== null) fs.remove(file);
}

/** The path relative to the root with `/`; null when it lies outside the root or is the root itself. */
export function relativeTo(root: string, raw: string): string | null {
  if (!isAbsolutePath(raw)) return null;
  const base = normalPath(root);
  const drive = /^[a-z]:/.test(base);
  // A Git Bash path (`/c/...`) against a drive root names `c:/...`.
  const bash = /^[/\\]([A-Za-z])([/\\]|$)/.exec(raw);
  const full = normalPath(drive && bash !== null ? `${bash[1]}:/${raw.slice(3)}` : raw);
  const prefix = base.endsWith("/") ? base : `${base}/`;
  const head = full.slice(0, prefix.length);
  const same = drive ? head.toLowerCase() === prefix.toLowerCase() : head === prefix;
  if (!same || full.length === prefix.length) return null;
  return full.slice(prefix.length);
}

/** The record's entries as written, blank lines and `#` lines (the owner) left out; none with no record. */
function entriesOf(fs: Fs, root: string, session: string): string[] {
  const file = recordFile(root, session);
  const text = file === null ? null : fs.readText(file);
  return text === null ? [] : text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "" && !line.startsWith("#"));
}

/** The number of entries the session's record holds so far: a mark for `recordedPaths`' `from`. */
export function recordLength(fs: Fs, root: string, session: string): number {
  return entriesOf(fs, root, session).length;
}

/** The paths the session's record holds, repo-relative, each once; with `from`, only those of the entries after the first `from`. */
export function recordedPaths(fs: Fs, root: string, session: string, from = 0): string[] {
  const seen = new Set<string>();
  for (const line of entriesOf(fs, root, session).slice(from)) {
    const relative = relativeTo(root, line);
    if (relative !== null) seen.add(relative);
  }
  return [...seen];
}
