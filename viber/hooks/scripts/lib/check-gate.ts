/*
 * check-gate.ts - the core of the SubagentStop hook: whether a coder that
 * ends its work is held for the checks its files violate, and the reason it is
 * handed. The contract lives in the header of ../check-gate.ts.
 */

import { matches, newViolations, type FileViolations, type HostCheck } from "../../../scripts/lib/checks.ts";
import { agentRecordFile, isAbsolutePath, normalPath, relativeTo } from "../../../scripts/lib/session-record.ts";
import { rootAbove } from "./write-record.ts";

/** The outside world the gate reads. */
export interface GateIo {
  /** True for an existing file or directory. */
  exists(path: string): boolean;
  /** The path as the file system spells it, links resolved; null when it cannot be resolved. */
  real(path: string): string | null;
  /** The text of a regular file; null for a missing file, a symlink and anything else. */
  text(path: string): string | null;
  /** True when the runner of the checks is installed in the repository. */
  hasRunner(root: string): boolean;
  /** The files the runner looks at, repo-relative: those git does not ignore. */
  checkedFiles(root: string): string[];
  loadChecks(root: string): Promise<HostCheck[]>;
}

/** The violations of one check in the files of the agent. */
export interface CheckViolations {
  check: HostCheck;
  files: FileViolations[];
}

const CODER = /^(?:viber:)?(?:task-coder|simple-coder)$/;

/** The one instruction a held coder gets, whichever coder it is: where the `OUTDATED` line goes is a rule of its own prompt. */
export const HOLD_INSTRUCTION =
  "Files you wrote violate checks of this project. Fix the code, or, when what you were ordered to build requires the violation, report the check by your rule on outdated checks (`OUTDATED | <check id> | <reason>`). Then finish with your whole return again.";

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** True when the last `STATUS:` line of the return says DONE. */
function isDone(message: string): boolean {
  const words = [...message.matchAll(/^[\s*`]*STATUS:[\s*`]*(\w+)/gm)].map((found) => found[1]);
  return words.at(-1) === "DONE";
}

/** The reason handed to the held coder. */
export function holdReason(violated: CheckViolations[]): string {
  const blocks = violated.map(({ check, files }) =>
    [
      `check ${check.id}`,
      `why: ${check.why}`,
      ...files.flatMap(({ path, known, violations }) => [
        `${path} holds ${violations.length} violation(s), ${known} known:`,
        ...violations.map(({ line, message }) => `  ${path}:${line} ${message}`),
      ]),
    ].join("\n"),
  );
  return [HOLD_INSTRUCTION, ...blocks].join("\n\n");
}

/** The violations of the checks in the files the agent's record names. */
async function violatedChecks(root: string, record: string, io: GateIo): Promise<CheckViolations[]> {
  // The record holds real paths, while the cwd may lead through a link.
  const top = io.real(root) ?? root;
  const written = new Set((io.text(record) ?? "").split(/\r?\n/).flatMap((line) => relativeTo(top, line) ?? []));
  if (written.size === 0) return [];
  const paths = io.checkedFiles(root).filter((path) => written.has(path));
  if (paths.length === 0) return [];
  const texts = new Map<string, string | null>();
  const violated: CheckViolations[] = [];
  for (const check of await io.loadChecks(root)) {
    const files: FileViolations[] = [];
    for (const path of paths.filter((each) => matches(check, each))) {
      if (!texts.has(path)) texts.set(path, io.text(`${root}/${path}`));
      const content = texts.get(path) ?? null;
      const found = content === null ? null : newViolations(check, { path, text: content });
      if (found !== null) files.push(found);
    }
    if (files.length > 0) violated.push({ check, files });
  }
  return violated;
}

/** The answer to the raw payload: the block decision that holds the coder, null when the agent may finish, on any error too. */
export async function gateAnswer(raw: string, projectDir: string, io: GateIo): Promise<string | null> {
  try {
    const input = JSON.parse(raw) as Record<string, unknown>;
    if (!CODER.test(text(input.agent_type)) || input.stop_hook_active === true || !isDone(text(input.last_assistant_message))) return null;
    const cwd = text(input.cwd) || projectDir;
    if (!isAbsolutePath(cwd)) return null;
    const root = rootAbove(normalPath(cwd), { ...io, append: () => undefined });
    if (root === null || !io.hasRunner(root)) return null;
    const record = agentRecordFile(root, text(input.session_id), text(input.agent_id));
    if (record === null) return null;
    const violated = await violatedChecks(root, record, io);
    return violated.length === 0 ? null : JSON.stringify({ decision: "block", reason: holdReason(violated) });
  } catch {
    return null;
  }
}
