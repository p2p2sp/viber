/*
 * write-record.ts - the core of the PostToolUse hook on Edit, Write and
 * NotebookEdit: appends the written path to the session's record while one is
 * open, and to the record of the coder that wrote it where the check gate can
 * read it; tells a coder which files it wrote another coder changed too. The
 * contract lives in the header of ../write-record.ts.
 */

import { RUNNER } from "../../../scripts/lib/checks.ts";
import { agentRecordFile, coderEntry, isAbsolutePath, newsFor, normalPath, recordFile, relativeTo, startLine, toldLine } from "../../../scripts/lib/session-record.ts";

/** The agents the check gate may hold, the only ones with a record of their own. */
export const CODER = /^(?:viber:)?(?:task-coder|simple-coder)$/;

/** The outside world the hook touches. */
export interface RecordIo {
  /** True for an existing file or directory. */
  exists(path: string): boolean;
  /** Appends the text to the file, its directory created when missing; throws when it cannot. */
  append(path: string, text: string): void;
  /** The text of the file; null when it cannot be read. */
  text(path: string): string | null;
  /** The path as the file system spells it (its true case), null when it cannot be resolved. */
  real(path: string): string | null;
}

/** The repository root at or above the directory: the first one holding `.git`; null when none does. */
export function rootAbove(dir: string, io: Pick<RecordIo, "exists">): string | null {
  let at = normalPath(dir);
  for (;;) {
    if (io.exists(at.endsWith("/") ? `${at}.git` : `${at}/.git`)) return at;
    // The share of a UNC path is its top: `//server` and `/` above it are no directories of it.
    if (/^\/\/[^/]+\/[^/]+$/.test(at)) return null;
    const up = at.replace(/\/[^/]*$/, "");
    const parent = up === "" ? "/" : /^[a-z]:$/.test(up) ? `${up}/` : up;
    if (parent === at) return null;
    at = parent;
  }
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Where a payload is recorded: null with no session or no repository. `session` is the open record of the session, `agent` the id of the coder that sent it, each null with none. */
function placeOf(input: Record<string, unknown>, projectDir: string, io: RecordIo): { root: string; cwd: string; session: string | null; agent: string | null } | null {
  const id = text(input.session_id);
  const cwd = text(input.cwd) || projectDir;
  if (id === "" || !isAbsolutePath(cwd)) return null;
  const root = rootAbove(cwd, io);
  if (root === null) return null;
  const session = recordFile(root, id);
  const agent = text(input.agent_id);
  return {
    root,
    cwd,
    session: session !== null && io.exists(session) ? session : null,
    agent: CODER.test(text(input.agent_type)) && agentRecordFile(root, id, agent) !== null ? agent : null,
  };
}

/** Marks the start of a coder in the open record of its session. */
function recordStart(input: Record<string, unknown>, projectDir: string, io: RecordIo): void {
  const place = placeOf(input, projectDir, io);
  if (place !== null && place.session !== null && place.agent !== null) io.append(place.session, startLine(place.agent));
}

/** The note to the coder that just wrote: the files it wrote that another coder changed too since it started, each write told once. Null with none. */
function noteFor(input: Record<string, unknown>, projectDir: string, io: RecordIo): string | null {
  const place = placeOf(input, projectDir, io);
  if (place === null || place.session === null || place.agent === null) return null;
  const { root, session, agent } = place;
  const record = io.text(session) ?? "";
  const news = newsFor(record, agent);
  if (news.length === 0) return null;
  io.append(session, news.map((path) => toldLine(agent, record, path)).join(""));
  // The record holds real paths, while the cwd may lead through a link.
  const top = io.real(root) ?? root;
  return `Another coder of this build also changed: ${news.map((path) => relativeTo(top, path) ?? path).join(", ")}. Read each again now: keep its lines, check that yours still stand and fit them.`;
}

/** Handles the payload of the hook and returns what it prints: the note to a coder as the context of its tool call, else nothing. */
export function answer(payload: unknown, projectDir: string, io: RecordIo): string {
  const input = (payload ?? {}) as Record<string, unknown>;
  if (input.hook_event_name === "SubagentStart") {
    recordStart(input, projectDir, io);
    return "";
  }
  if (!writeRecord(payload, projectDir, io)) return "";
  const note = noteFor(input, projectDir, io);
  return note === null ? "" : JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: note } });
}

/** Appends the written path of the payload to its session's record when one is open and to its agent's record when a coder wrote it in a repository with the runner of the checks; false when nothing was written. */
export function writeRecord(payload: unknown, projectDir: string, io: RecordIo): boolean {
  if (payload === null || typeof payload !== "object") return false;
  const input = payload as Record<string, unknown>;
  const toolInput = (input.tool_input ?? {}) as Record<string, unknown>;
  const written = text(toolInput.file_path) || text(toolInput.notebook_path);
  const place = written === "" ? null : placeOf(input, projectDir, io);
  if (place === null) return false;
  const { root, cwd, session, agent } = place;
  // Nothing else reads it, and a repository never set up for viber may not ignore .temp/.
  const agentFile = agent !== null && io.exists(`${root}/${RUNNER}`) ? agentRecordFile(root, text(input.session_id), agent) : null;
  if (session === null && agentFile === null) return false;
  const full = isAbsolutePath(written) ? normalPath(written) : normalPath(`${normalPath(cwd)}/${written}`);
  // The true spelling: on a case-insensitive file system the tool call may type another case than git lists.
  const real = io.real(full);
  const path = real === null ? full : normalPath(real);
  if (session !== null) io.append(session, agent === null ? `${path}\n` : coderEntry(agent, path));
  if (agentFile !== null) io.append(agentFile, `${path}\n`);
  return true;
}
