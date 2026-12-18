/*
 * write-record.ts - the core of the PostToolUse hook on Edit, Write and
 * NotebookEdit: appends the written path to the session's record while one is
 * open. The contract lives in the header of ../write-record.ts.
 */

import { isAbsolutePath, normalPath, recordFile } from "../../../scripts/lib/session-record.ts";

/** The outside world the hook touches. */
export interface RecordIo {
  /** True for an existing file or directory. */
  exists(path: string): boolean;
  /** Appends the text to the file; throws when it cannot. */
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

/** Appends the written path of the payload to its session's record when one is open; false when nothing was written. */
export function writeRecord(payload: unknown, projectDir: string, io: RecordIo): boolean {
  if (payload === null || typeof payload !== "object") return false;
  const input = payload as Record<string, unknown>;
  const toolInput = (input.tool_input ?? {}) as Record<string, unknown>;
  const session = text(input.session_id);
  const cwd = text(input.cwd) || projectDir;
  const written = text(toolInput.file_path) || text(toolInput.notebook_path);
  if (session === "" || cwd === "" || written === "" || !isAbsolutePath(cwd)) return false;
  const root = rootAbove(cwd, io);
  const file = root === null ? null : recordFile(root, session);
  if (file === null || !io.exists(file)) return false;
  const full = isAbsolutePath(written) ? normalPath(written) : normalPath(`${normalPath(cwd)}/${written}`);
  // The true spelling: on a case-insensitive file system the tool call may type another case than git lists.
  const real = io.real(full);
  io.append(file, `${real === null ? full : normalPath(real)}\n`);
  return true;
}
