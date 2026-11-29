Invoke the viber:spec-implementor skill to implement this plan.

# Rules of the root CLAUDE.md in a reference file (phase P1)

Spec: docs/_specs/2026-11-29-19-17-27_claude-md-root-rules/spec.md
Plan: /Users/dario/.claude-dario/plans/robust-stargazing-raven-of-03031749-568d-4375-886f-2816fbe9c289.md

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4, T5

## Tasks

### T1 - Add the root rules reference claude-md-root.md
Delivers: A reader of the plugin's shared references finds the rules of a project's root `CLAUDE.md` in one file, `claude-md-root.md`.
Covers: R1, R2, R3, R4, R5, R6, D1, D2
Files: +viber/references/claude-md-root.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/references/claude-md-root.md` exists beside `tdd.md` and `qa-format.md` (R1, D2).
- It sets the contents of a root in the order of R2.
- It states the principle of R3 with its example and the descriptions R3 calls superfluous, and names the exceptions of D1 as the only ones.
- It lists what a root never holds, item for item as R4 names them.
- It sets the limit of R5 for a root the run creates.
- It states where each command comes from and what happens to an item with no command found, as R6 has it.
Verify: grep -c "2000" viber/references/claude-md-root.md => 1 or more

### T2 - Write refs: into every memory-editor brief
Delivers: Every brief `memory.sh prepare` writes names the plugin's references directory in a `refs:` line.
Covers: R7, R16, D3
Files: viber/skills/memory/scripts/lib/memory-run.ts, viber/skills/memory/scripts/memory.ts, tests/skills/memory/scripts/lib/memory-run.test.ts, viber/agents/memory-editor.md, CLAUDE.md
Blocked-by: none
TDD: required
Tests: integration
Seam: memory.sh prepare | tests/skills/memory/scripts/lib/memory-run.test.ts
Model: sonnet
DoD:
- `prepare` on a repository with a root `CLAUDE.md` and no refusal writes into `brief-1.md` the `refs:` line of Contracts, its value the absolute path of the plugin's `references` directory, resolved as the second assumption of Constraints describes.
- `prepare` with several targets writes that line into each `brief-<k>.md`.
- `prepare` on a repository with no root `CLAUDE.md` writes that line into `brief-root.md` too.
- The `Contract:` header of `memory.ts` lists `refs:` among the lines of a target brief and among the lines of the root brief.
- `## Brief` of `viber/agents/memory-editor.md` names `refs:` as the references directory the agent reads `<refs>/<file>` from.
- The `memory` entry of the root `CLAUDE.md` lists `refs:` among the brief lines that change together (R16).
Verify: node --test tests/skills/memory/scripts/lib/memory-run.test.ts => every test passes, the new `refs:` cases included

### T3 - Create the root by the reference in memory-editor
Delivers: In `mode: root`, `memory-editor` creates the root `CLAUDE.md` by the rules of `<refs>/claude-md-root.md`, holding none of them itself.
Covers: R1, R8, R9, R16
Files: viber/agents/memory-editor.md, CLAUDE.md
Blocked-by: T1, T2
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/agents/memory-editor.md` has no section `## Root` (R8).
- The `mode: root` line of `## Brief` tells the agent to read `<refs>/claude-md-root.md` and to create the root by it, pointing at no section of the agent.
- The agent file states no rule that `viber/references/claude-md-root.md` holds (R1).
- With `## Root` gone, the agent still tells a `mode: root` run each thing R9 names: the `note:` lines `file:` and `missing: <item>`, the size check with `wc -c`, the handling of `back: take off:`.
- The `memory` entry of the root `CLAUDE.md` names `viber/references/claude-md-root.md` among what changes together (R16).
Verify: grep -c "^## Root" viber/agents/memory-editor.md => 0

### T4 - Verify an existing root by the reference
Delivers: With `root: verify`, `memory-editor` reports a sentence of the root the code contradicts and content a root never holds, and stays silent on a sentence without proof.
Covers: R10, R11, R12, D5
Files: viber/agents/memory-editor.md
Blocked-by: T1, T2
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `root: verify` line of `## Brief` tells the agent to read `<refs>/claude-md-root.md` and to judge the existing root by it (R10).
- It names the `claude: false:` line of Contracts for each sentence the code contradicts, and for no other sentence (R10).
- It names the `claude: remove:` line of Contracts for content R4 forbids, and no longer for a sentence the agent finds needless (R11).
- It tells the agent to write no line for a sentence the code neither proves nor contradicts (R12, D5).
Verify: grep -c "needless" viber/agents/memory-editor.md => 0

### T5 - Feed the setup CLAUDE.md check from the reference
Delivers: `/viber:setup` takes the three commands it looks for and the prompt it tells the user to paste from `claude-md-root.md`, and prints the same lines and the same prompt as before.
Covers: R13, R14, R15, R16, D4
Files: viber/skills/setup/SKILL.md, viber/skills/setup/scripts/bootstrap.sh, viber/references/claude-md-root.md, -viber/skills/setup/templates/claude-md-prompt.txt, CLAUDE.md
Blocked-by: T1
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/references/claude-md-root.md` holds, in a section of its own, the text of `viber/skills/setup/templates/claude-md-prompt.txt` word for word, nothing added (R14).
- `viber/skills/setup/templates/claude-md-prompt.txt` is deleted and `viber/skills/setup/SKILL.md` no longer names it (R14).
- `viber/skills/setup/scripts/bootstrap.sh` prints one more preload line, shaped as the `refs:` line of Contracts, its value the absolute path of the plugin's `references` directory resolved from the script's own location; its header comment names the line, and the script still exits 0 always.
- `## CLAUDE.md` of the setup skill reads `claude-md-root.md` with `Read` from the directory that preload line names, and spells no path to the reference of its own.
- `## Close` of the setup skill leaves the preload's `refs:` line out of the lines it reports, as it does its `settings.json:`, `CLAUDE.md:`, `ASK:` and `RUN:` ones.
- On a present root with an item missing, the skill prints the second `CLAUDE.md:` line of Contracts followed by the text of that section of the reference, verbatim in a code block (R14).
- The skill takes the three items it checks from the reference and holds no list of them of its own; an item still counts as named only by its literal command (R13).
- From the reference the skill uses only that item list and that prompt section: it reports no content of a root the reference forbids (R15, D4).
- The root `CLAUDE.md` gains one line tying `viber/references/claude-md-root.md` to the setup skill (R16).
Verify: grep -c "claude-md-prompt.txt" viber/skills/setup/SKILL.md => 0
