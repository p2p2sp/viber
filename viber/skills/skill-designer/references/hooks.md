# Hooks

Hook knowledge is as of 2026-11-29, source `https://code.claude.com/docs/en/hooks`. Scope: hooks a skill or agent ships, never their configuration format (matchers, `if`, timeouts): read the source for it.

## Hook or prose

- Use a hook when the rule must hold whatever the model does and its check is deterministic: prose is soft, a hook is enforced by the harness.
- A rule that must also hold while the skill is not loaded goes into a settings file or the plugin's `hooks/hooks.json`.

## Where to declare

- Skill frontmatter `hooks:`: registered when the skill is invoked, kept until the conversation ends (`/clear`, `/resume`). `once: true` removes the hook after its first successful run, honoured only in skill frontmatter.
- A plugin skill keeps its frontmatter hooks.
- Agent frontmatter `hooks:`: runs only while that agent runs, and a `Stop` hook there becomes `SubagentStop`.
- A plugin's agent ignores `hooks:`: ship that hook in the plugin's `hooks/hooks.json`.

## Signalling

- Only blocking: exit 2, the message on stderr.
- Needing `permissionDecision` (allow, ask, defer), `additionalContext`, `updatedInput`, or feedback at `Stop` without the error label (`hookSpecificOutput.additionalContext`): exit 0 with one JSON object on stdout.
- JSON block on `UserPromptSubmit`, `PostToolUse`, `Stop`, `SubagentStop`, `PreCompact`: top-level `decision: "block"` with `reason`.
- JSON block on `PreToolUse`: `hookSpecificOutput` with `hookEventName`, `permissionDecision: "deny"`, `permissionDecisionReason`.
- Never mix both approaches in one hook.
- Exit 1, like any code other than 0 and 2, never blocks.
- Print nothing on stdout but the JSON object: anything else makes it read as plain text.

## Exit 2 per event

- Blocks: `PreToolUse` (the tool call), `UserPromptSubmit` (the prompt), `Stop` and `SubagentStop` (the stop, so the model continues), `PreCompact` (the compaction).
- Stderr reaches Claude, nothing is blocked: `PostToolUse`, `PostToolUseFailure`.
- No effect on Claude: `SessionStart`, `SubagentStart`, `SessionEnd` (stderr shown to the user only), `Notification` (ignored).
- Every other event: the table at `https://code.claude.com/docs/en/hooks#exit-code-2-behavior-per-event`.

## Stop loop

- Check the input field `stop_hook_active` (true while Claude already continues because of a stop hook): never block on a condition that cannot resolve.
- Claude Code ends the turn after 8 consecutive continuations, a count every tool call resets; env `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` raises it.
- JSON `continue: false` beats exit 2 and ends the turn.
- With blank stdout, stderr holding `No such file` or `can't open` (any letter case) is taken for a missing script and exit 2 does not block: where the message may carry such text, block with `decision: "block"` JSON and exit 0.

## Failure

- A hook that fails to start, crashes, times out or prints invalid JSON lets the action through: set `onFailure: "block"` on the hook entry to reverse that (Claude Code v2.1.295 or later).
- Make the script executable.
- Address it as `${CLAUDE_PROJECT_DIR}/...` (project) or `${CLAUDE_PLUGIN_ROOT}/...` (plugin), double-quoted in shell form.

## Prevent, never undo

- `PostToolUse` undoes nothing, the tool already ran: only `PreToolUse` prevents.
