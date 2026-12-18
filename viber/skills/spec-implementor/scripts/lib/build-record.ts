/*
 * build-record.ts - the session record of a Full flow run: `start` opens it,
 * every `END` closes it. The id is kept between two calls in
 * <root>/.temp/viber/<name>/record.json, beside the lock: never committed,
 * removed with that directory. state.json holds no record field.
 */

import { closeRecord, openRecord, recordedPaths, recordFile, recordLength } from "../../../../scripts/lib/session-record.ts";
import type { Fs } from "./ports.ts";

/** The file keeping the record id of the run between two calls. */
export const recordPath = (root: string, name: string): string => `${root}/.temp/viber/${name}/record.json`;

/** The record id the last `start` kept; null with none or a file that cannot be read. */
export function keptRecord(fs: Fs, root: string, name: string): string | null {
  try {
    const kept: unknown = JSON.parse(fs.readText(recordPath(root, name)) ?? "null");
    const id = typeof kept === "object" && kept !== null ? (kept as { record?: unknown }).record : undefined;
    return typeof id === "string" && recordFile(root, id) !== null ? id : null;
  } catch {
    return null;
  }
}

/** The session record a call works on: the kept id with the paths its record holds, or none. */
export interface SessionRecord {
  record: string | null;
  recorded: string[];
}

/** What a call reads of the record: an empty record where nothing can be read. */
export function readRecord(fs: Fs, root: string, name: string): SessionRecord {
  try {
    const id = keptRecord(fs, root, name);
    const file = id === null ? null : recordFile(root, id);
    if (id === null || file === null || !fs.exists(file)) return { record: null, recorded: [] };
    return { record: id, recorded: recordedPaths(fs, root, id) };
  } catch {
    return { record: null, recorded: [] };
  }
}

/**
 * Opens the record of `id` for a `start` and keeps the id. The record the kept id already has, with that id again, stays as
 * it is (a resumed run, R5); any other record is begun anew, since one a run left open counts for nothing. A kept id that
 * differs from `id` has its record closed (R4): after a resume only the session of the current `start` counts. Returns the
 * stderr line of a record that cannot be written, else null.
 */
export function beginRecord(fs: Fs, root: string, name: string, id: string): string | null {
  const file = recordFile(root, id);
  if (file === null) return `build.sh: ${id} is no record id`;
  const kept = keptRecord(fs, root, name);
  if (!(kept === id && fs.exists(file)) && !openRecord(fs, root, id)) return `build.sh: cannot write ${file}`;
  if (kept !== null && kept !== id) closeRecord(fs, root, kept);
  if (!fs.writeText(recordPath(root, name), `${JSON.stringify({ record: id })}\n`)) return `build.sh: cannot write ${recordPath(root, name)}`;
  return null;
}

/** Closes the record of the kept id: read from record.json, so before .temp/viber/<name> is removed. */
export function endRecord(fs: Fs, root: string, name: string): void {
  const id = keptRecord(fs, root, name);
  if (id !== null) closeRecord(fs, root, id);
}

/** The marks record.json keeps: the record length at the moment a step was entered, by key (D8); empty with none. */
function marksOf(fs: Fs, root: string, name: string): Record<string, number> {
  try {
    const kept: unknown = JSON.parse(fs.readText(recordPath(root, name)) ?? "null");
    const marks = typeof kept === "object" && kept !== null ? (kept as { marks?: unknown }).marks : undefined;
    if (typeof marks !== "object" || marks === null) return {};
    return Object.fromEntries(Object.entries(marks).filter(([, at]) => typeof at === "number" && Number.isInteger(at) && at >= 0)) as Record<string, number>;
  } catch {
    return {};
  }
}

/**
 * Keeps the number of entries the record holds now under `key` in record.json (D8), replacing the mark of that key and
 * keeping the others. With no readable record.json or record file it writes nothing.
 */
export function markRecord(fs: Fs, root: string, name: string, key: string): void {
  const id = keptRecord(fs, root, name);
  const file = id === null ? null : recordFile(root, id);
  if (id === null || file === null || !fs.exists(file)) return;
  const marks = { ...marksOf(fs, root, name), [key]: recordLength(fs, root, id) };
  fs.writeText(recordPath(root, name), `${JSON.stringify({ record: id, marks })}\n`);
}

/** The repo-relative paths of the entries appended after the mark of `key`; none with no record, or a key never marked. */
export function recordedSince(fs: Fs, root: string, name: string, key: string): string[] {
  try {
    const id = keptRecord(fs, root, name);
    const from = marksOf(fs, root, name)[key];
    return id === null || from === undefined ? [] : recordedPaths(fs, root, id, from);
  } catch {
    return [];
  }
}
