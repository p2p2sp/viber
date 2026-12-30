/*
 * write-record.ts - viber / PostToolUse hook on Edit, Write and NotebookEdit,
 * and SubagentStart hook on the coders: records the path of each file written
 * while a run of a build holds the session's record open, so the build
 * commits only the files its agents wrote. A path a coder wrote goes to the record of that coder too, whether
 * or not a build holds the session's record open, where the runner of the
 * checks is installed: the check gate alone reads it. A coder that wrote a
 * file another coder changed too since it started is told so beside its tool
 * call, whether or not the plan gave them that file. The entry holds no logic:
 * lib/write-record.ts decides, the records are scripts/lib/session-record.ts.
 *
 * Contract:
 *   stdin  : the PostToolUse or SubagentStart payload: "hook_event_name",
 *            "session_id", "cwd",
 *            "agent_id" and "agent_type" (only when a subagent wrote) and
 *            "tool_input.file_path" (Edit, Write) or
 *            "tool_input.notebook_path" (NotebookEdit).
 *   env    : CLAUDE_PROJECT_DIR, used when the payload has no "cwd".
 *   reads  : the repository root, the first directory at or above "cwd"
 *            holding `.git`, and whether
 *            <root>/.temp/viber/records/<session_id> and the runner
 *            <root>/.claude/checks/run.test.mts exist.
 *   writes : with that record present, appends the written path, absolute
 *            with `/` and spelled as the file system holds it (its true
 *            case) when it can be resolved, as one line, for a coder with
 *            the line naming it above. On SubagentStart it appends the
 *            start line of the coder, after a note the lines telling
 *            what the coder was told (scripts/lib/session-record.ts).
 *            With no record it writes nothing there.
 *            With that runner, an "agent_type" of `task-coder` or
 *            `simple-coder`, with or without `viber:`, and an "agent_id"
 *            that is a safe file name, appends the same
 *            line to <root>/.temp/viber/agent-records/<session_id>/<agent_id>,
 *            created when missing.
 *   stdout : for a coder, when another coder changed a file it wrote since it
 *            started or was last told, the PostToolUse answer whose
 *            "additionalContext" names those files; else nothing. A coder
 *            that writes nothing more is not told, and no change made
 *            through Bash is seen.
 *   exit   : 0, always. Unreadable input, no root or a failed write end it
 *            silently: the hook never blocks a tool call.
 */

import fs from "node:fs";
import path from "node:path";
import { answer } from "./lib/write-record.ts";

try {
  const out = answer(JSON.parse(fs.readFileSync(0, "utf-8")), process.env.CLAUDE_PROJECT_DIR ?? "", {
    exists: (file) => fs.existsSync(file),
    append: (file, text) => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, text);
    },
    text: (file) => {
      try {
        return fs.readFileSync(file, "utf-8");
      } catch {
        return null;
      }
    },
    real: (file) => {
      try {
        return fs.realpathSync.native(file);
      } catch {
        return null;
      }
    },
  });
  if (out !== "") process.stdout.write(out);
} catch {
  // Fail open: a record not written leaves the file to the coder's FILES: line.
}
