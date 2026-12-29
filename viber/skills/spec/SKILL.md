---
name: spec
description: Run only by the intent and fixer skills.
allowed-tools: Read, Agent, AskUserQuestion, Skill, Write(./.temp/viber/**), Edit(./.temp/viber/**), Bash(${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/spec-paths.sh:*), Bash(${CLAUDE_SKILL_DIR}/scripts/spec-check.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh:*)
---

# spec

Run `ExitPlanMode` first, if plan mode is active.

Turn the confirmed understanding of one change into a checked, reviewed spec file. You write the facts file; agents write and review the spec. Never read the spec or the review yourself.

A dispatch that fails or returns without its line (`SPEC:`, `VERDICT:`): dispatch it once more with the same lines, asking the user nothing. A second one: name the agent to the user and stop.

## Facts file

1. Run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/spec-paths.sh" <slug>`, the slug being 2-4 lowercase words joined by hyphens, `--split` after it with parts. An interview started from an `outcome.md`: run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/spec-paths.sh" --next "<outcome path>"` instead. This interview printed an `Understanding: <path>` line: run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/spec-paths.sh" --at "<path>"` instead of both, `--split` after it with parts. A refusal: show it to the user and stop. Its `spec:`, `facts:`, `review:` and `phases:` lines are this run's paths: use them as printed, never remark on one. The spec lies in the phase directory of its change. A `Mockup: <path>` line in the conversation: pass the last one's path, double-quoted, as the last argument; the script copies it beside the spec as `prototype.html`.
2. Write to the `facts:` path everything the interview settled, one fact per line, numbered `I1..In`. It is all the writer will know, so carry: the problem and who has it, every required behaviour and edge case, how changed or removed behaviour works today, the path and lines of the code each fact was read from, every decision and who made it, with its strongest rejected option and its reason only where the interview gave them (never ask for one, never write one of your own), what was left out, what must keep working, outward-facing shapes, constraints, where the behaviour can be tested, the root cause of a bug and the path of the test that proves it, with the fact that the test is already in the tree and the fix turns it green without editing it. Add nothing the interview did not settle. With a mockup, one more `I` line: the screen is built as the mockup `prototype.html` shows it, every element without `data-mock` binding its structure, order, texts, states, interactions, layout, proportions and visual hierarchy; with parts, it names only the screens of the current phase, and a phase that builds no screen of the mockup gets no such line.
3. With parts, or an interview started from an `outcome.md`: the `I` lines carry the current phase only, then one line `Phases: <the phases: path, as printed>`, never numbered. The phases live in that file alone, which `spec-writer` writes; the spec names it by the same line.
   - With parts: after that line append `## Phases`: the facts shared by the phases, then every phase in build order as a heading `### P1 - <title>`, `### P2 - <title>` and on, followed by its behaviours, then everything else the interview settled for it (each decision, with the rejected option and the reason the interview gave for it, edge cases, what was left out, what must keep working), as `- ` lines. `spec-writer` copies it into the phases file. `## Phases` stays the last section of the file.
   - Started from an `outcome.md`: no `## Phases`, nothing copied: the phases file holds them. When the change is the gaps the outcome notes (no phase left unbuilt, or the outcome names no phases file), add one line `Gaps of: <the outcome's title, its first '# ' line without the '# '>` after the `Phases:` line: `spec-writer` appends the run of gaps to the phases file as a new phase, so that file names it.

## Write and check

1. Dispatch `viber:spec-writer` with `intent: <facts path>`, `spec: <path>` and `template: ${CLAUDE_SKILL_DIR}/references/spec-template.md`. It returns `SPEC: <path>`.
2. Run `"${CLAUDE_SKILL_DIR}/scripts/spec-check.sh" <spec path>` after every writer return, until it prints `PASS`.
   - `OPEN:` lines are gaps the interview left: put each to the user, append the answers to the facts file as new `I` lines, numbered after its highest `I`, above the `Phases:` line when it has one.
     - A gap asking how the code works today is never the user's: have `Explore` read it from the code (a file under a git-ignored directory is no part of the code) and append the fact as an `I` line. The code already does what an `I` line asks for: say so in that line and tell the user.
     - A question covers every `I` line using the term it asks about; the new `I` line names them.
     - An answer removing or changing what another `I` line or answer relies on: ask the user what replaces it, append that answer too.
   - This interview printed an `Understanding: <path>` line: per answer of the user, run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh" add "<path>" "<decision>" "<issue>" ...`: `<path>` that of the line, `<decision>` one self-contained sentence in the conversation's language, each `"` and backtick in it written as `'`, a `\` put before each `$` and `\`, then each issue the change resolves, none with none. An `ERROR` line: tell the user in one line and go on, never retry.
   - Then dispatch the writer again with the same three lines plus `fix:`, the script's output and one `carry I<n>` line per appended `I` line.
   - Fifth failed check in a row: show the user the lines and the spec path, and stop.

## Review

Dispatch `viber:spec-reviewer` with `spec: <path>`, `intent: <facts path>` and `report: <review path>`. It returns `VERDICT: PASS` or `VERDICT: FAIL`, and `REVIEW: <path>`.

- `FAIL`: dispatch the writer with the same three lines plus `review: <path>`, then repeat the check from Write and check. Never dispatch the reviewer after a `VERDICT:`.

## Done

The spec is done when the review returned `PASS`, or the check printed `PASS` after the review's fix. Then ask the user how to proceed through one `AskUserQuestion` call, every field in the conversation's language.

Format:

```
header: "Spec"
question: "The spec is ready: <spec path>. What next?"
multiSelect: false
options:
  - label: "Confirm -> Planner"
    description: "Write the implementation plan from this spec"
  - label: "Stop"
    description: "End here, the spec stays at <spec path>"
```

- Confirm -> Planner: invoke the `viber:planner` skill with the spec path.
- Stop: invoke nothing, end the turn.
