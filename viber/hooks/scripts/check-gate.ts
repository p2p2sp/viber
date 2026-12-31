/*
 * check-gate.ts - viber / SubagentStop hook: a coder of a build that ends
 * with DONE while a file of its work violates a check of the host project
 * (.claude/checks/) is held once and told what to fix. The entry holds no
 * logic: lib/check-gate.ts decides, scripts/lib/checks.ts loads and runs the
 * checks. It starts itself again as a worker thread, which does the work,
 * while the main thread keeps the time limit.
 *
 * Contract:
 *   stdin  : the SubagentStop payload: "session_id", "cwd", "agent_id",
 *            "agent_type", "agent_transcript_path", "stop_hook_active",
 *            "last_assistant_message".
 *   env    : CLAUDE_PROJECT_DIR, used when the payload has no "cwd".
 *   reads  : the record of the files that agent wrote
 *            (scripts/lib/session-record.ts), the checks of the repository
 *            above "cwd" and, of the agent's files (see `own` below), those a
 *            check matches, at HEAD too when they violate it;
 *            the agent's prompt (the first user message of its transcript)
 *            and the files that prompt leads to, see `own` and `reported` below.
 *   stdout : nothing when the agent may finish. To hold it:
 *            {"decision":"block","reason":"..."}, the reason being the one
 *            instruction and, per check, its id, its `why` and each file with
 *            the lines and messages of its violations. The line is at most
 *            10000 characters, the harness's cap on hook output: when not all
 *            violations fit, the reason holds as many as do, the number left
 *            out and the path of the file below.
 *   writes : only then, <repository root>/.temp/viber/check-violations/
 *            <session id>/<agent id>.txt, every violation in the same format.
 *            When it cannot be written, the agent is held and the reason says so.
 *   exit   : 0, always. Unreadable input or any failure lets the agent
 *            finish: the final test run runs every check again.
 *   limit  : 30 s in total, an endless check included; then the agent
 *            finishes. The `timeout` in hooks.json is the same.
 *
 * The agent is held only when all of these are true:
 *   1. it is `task-coder` or `simple-coder`, with or without `viber:`;
 *   2. "stop_hook_active" is not true: it was not held at this ending yet;
 *   3. the last `STATUS:` line of its return says DONE;
 *   4. the runner .claude/checks/run.test.mts is installed;
 *   5. a file of its own, which git does not ignore and which is a
 *      regular file, holds more violations of a matching check than the
 *      check's `known` counts for it and than its text at HEAD held, and
 *      this build has no report of that check as outdated.
 *
 * own      : whatever tool wrote it, a command too: a file its record holds,
 *            the `FILES:` line of its return names, or the `Files` of its task
 *            hold (the `task:` file of the prompt, a glob matched), these last
 *            none of the `before` of <work>/state.json. None of the
 *            prompt's `shared:` line: another task adds to it at the same time.
 *
 * faulty   : a check that does not load in 5 s, misses a field of its
 *            contract or has a wrong one, throws, calls process.exit or
 *            returns no list of violations is skipped whole and the others
 *            still count: the final test run reports it.
 *
 * reported : a check this build already reported as outdated is skipped. The
 *            prompt of the ending coder tells the build, so a report of
 *            another build counts for nothing:
 *              Full   : `task-coder`. The `outdated` of <work>/state.json and
 *                       the `OUTDATED | <check id> | <reason>` lines of the
 *                       `notes:` file, <work>/notes/<name>.md.
 *              Simple : `simple-coder` with a `report:` line. The `outdated`
 *                       of the run's state.json (in the work directory
 *                       <dir>/work.md names) and the same lines of the
 *                       `report:` file, <dir>/report/<id>.md.
 *              Direct : `simple-coder` without one. The ids of the prompt's
 *                       `outdated:` line and the same lines of its return.
 *            An `OUTDATED` line in the return of a Full or Simple coder is no
 *            report: the build reads its file alone.
 */

import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { dirname } from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { checkedFiles, checkIds, hasRunner, headText, importCheck, regularText } from "../../scripts/lib/checks.ts";
import { answerWithin, gateAnswer } from "./lib/check-gate.ts";

/** The `timeout` of the SubagentStop hook in hooks.json is the same 30 s: change both. */
const LIMIT_MS = 30_000;

function write(path: string, text: string): void {
  fs.mkdirSync(dirname(path), { recursive: true });
  fs.writeFileSync(path, text);
}

function real(path: string): string | null {
  try {
    return fs.realpathSync.native(path);
  } catch {
    return null;
  }
}

if (isMainThread) {
  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf-8");
  } catch {
    // Unreadable input: the gate gives no answer to an empty payload.
  }
  // The worker's own stdout and stderr stay unread: what a check prints never mixes with the answer.
  const worker = new Worker(new URL(import.meta.url), { workerData: { raw, projectDir: process.env.CLAUDE_PROJECT_DIR ?? "" }, stdout: true, stderr: true });
  // The clock of `performance` starts with the process: the limit counts from there.
  const answer = await answerWithin(worker, LIMIT_MS - performance.now());
  if (answer !== null) process.stdout.write(`${answer}\n`);
} else {
  // An error a check leaves behind (an unhandled rejection counts as one) would end the thread and the other checks with it.
  process.on("uncaughtException", () => undefined);
  // So would an exit: the check that calls it fails as one that throws.
  process.exit = () => {
    throw new Error("a check called process.exit");
  };
  // Hands the replacement to `import { exit } from "node:process"` too.
  syncBuiltinESMExports();
  const { raw, projectDir } = workerData as { raw: string; projectDir: string };
  parentPort?.postMessage(await gateAnswer(raw, projectDir, { exists: fs.existsSync, real, text: regularText, headText, hasRunner, checkedFiles, checkIds, importCheck, write }));
}
