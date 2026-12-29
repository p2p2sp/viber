/*
 * write-record.ts - the core of the PostToolUse hook on Edit, Write and
 * NotebookEdit: appends the written path to the session's record while one is
 * open, and to the record of the coder that wrote it where the check gate can
 * read it. The contract lives in the header of ../write-record.ts.
 */

import { RUNNER } from "../../../scripts/lib/checks.ts";
import { agentRecordFile, isAbsolutePath, normalPath, recordFile } from "../../../scripts/lib/session-record.ts";

/** The agents the check gate may hold, the only ones with a record of their own. */
export const CODER = /^(?:viber:)?(?:task-coder|simple-coder)$/;

/** The outside world the hook touches. */
export interface RecordIo {
  /** True for an existing file or directory. */
  exists(path: string): boolean;
  /** Appends the text to the file, its directory created when missing; throws when it cannot. */
  append(path: string, text: string): void;
  /** The path as the file system spells it (its true case), null when it cannot be resolved. */
  real(path: string): string | null;
}

/** The repository root at or above the directory: the first one holding `.git`; null when none does. */
export function rootAbove(dir: string, io: RecordIo): string | null {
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

/** Appends the written path of the payload to its session's record when one is open and to its agent's record when a coder wrote it in a repository with the runner of the checks; false when nothing was written. */
export function writeRecord(payload: unknown, projectDir: string, io: RecordIo): boolean {
  if (payload === null || typeof payload !== "object") return false;
  const input = payload as Record<string, unknown>;
  const toolInput = (input.tool_input ?? {}) as Record<string, unknown>;
  const session = text(input.session_id);
  const cwd = text(input.cwd) || projectDir;
  const written = text(toolInput.file_path) || text(toolInput.notebook_path);
  if (session === "" || cwd === "" || written === "" || !isAbsolutePath(cwd)) return false;
  const root = rootAbove(cwd, io);
  if (root === null) return false;
  const sessionFile = recordFile(root, session);
  // Nothing else reads it, and a repository never set up for viber may not ignore .temp/.
  const gated = CODER.test(text(input.agent_type)) && io.exists(`${root}/${RUNNER}`);
  const agentFile = gated ? agentRecordFile(root, session, text(input.agent_id)) : null;
  const files: string[] = [];
  if (sessionFile !== null && io.exists(sessionFile)) files.push(sessionFile);
  if (agentFile !== null) files.push(agentFile);
  if (files.length === 0) return false;
  const full = isAbsolutePath(written) ? normalPath(written) : normalPath(`${normalPath(cwd)}/${written}`);
  // The true spelling: on a case-insensitive file system the tool call may type another case than git lists.
  const real = io.real(full);
  for (const file of files) io.append(file, `${real === null ? full : normalPath(real)}\n`);
  return true;
}
