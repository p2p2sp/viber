# Outcome: Rules of the root CLAUDE.md in a reference file (phase P1)

## Summary

Delivered: R1-R5 and R6: the reference `claude-md-root.md` now holds the rules of the root `CLAUDE.md` (contents in order, the principle, what a root never holds, the 2000-byte limit, where commands come from). R7: `memory.sh prepare` writes a `refs:` line into every `memory-editor` brief. R8-R9: `memory-editor` reads the root rules from `<refs>/claude-md-root.md`, its `## Root` section is gone, the note lines, `wc -c` check and `back: take off:` stay. R10-R12: `root: verify` reports `claude: false:` and `claude: remove:` and nothing for unproven sentences. R13-R15: the setup skill takes its three commands and the prompt from the reference, and `claude-md-prompt.txt` is removed. R16: the root `CLAUDE.md` entries are updated.
Not delivered: none
Spec drift: none
Next: nothing for P1; phases P2 and P3 remain (start with `/viber:intent` on this outcome). One Minor finding stands from the final review: the header of `tests/skills/memory/scripts/lib/memory-run.test.ts` does not mention the new `refs:` describe block.

## Tasks

- T1 - Add the root rules reference claude-md-root.md: done fe1b638
- T2 - Write refs: into every memory-editor brief: done c05508c
- T3 - Create the root by the reference in memory-editor: done e778a34
- T4 - Verify an existing root by the reference: done 3799f1c
- T5 - Feed the setup CLAUDE.md check from the reference: done 565bd41

## Notes

### Close

- final review | Minor | tests/skills/memory/scripts/lib/memory-run.test.ts:2 | The file header still reads "Characterization of the node-or-section pattern of memory-run.ts ... driven through `memory.sh prepare <id> rewrite .`", while the build added the describe block "memory-run: the refs: line of every brief" (line 49), which the header does not mention.

## Phases

Shared by all phases:

- The reference files are `viber/references/claude-md-root.md` and `viber/references/claude-md-nodes.md`.
- An agent gets the directory as the brief line `refs: <absolute path of the plugin's references directory>` and reads `<refs>/<file>`.
- Forbidden in every `CLAUDE.md`: a description of the technology stack, the directory structure, standard import paths; in the root also an index of nodes.
- Each phase updates the "change together" entries of the repository's root `CLAUDE.md`.
- No agent edits an existing root `CLAUDE.md`.
- Knowledge found neither in the code nor in the archive documents lives only in the root `CLAUDE.md`; no node carries a user-written block.

### P1 - Rules of the root in a reference file (built)

- `viber/references/claude-md-root.md` sets the contents of the root in order (one sentence naming the project, the build command, the whole-suite test command, the single-test-file command, at most 5 repository-wide traps the code does not show), the 2000-byte limit and what a root never holds.
- `memory.sh prepare` writes `refs:` into every `memory-editor` brief.
- `memory-editor` reads the rules of the root from `<refs>/claude-md-root.md`; the section `## Root` leaves the agent.
- `root: verify` reports `claude: false:` for a sentence the code contradicts and `claude: remove:` for forbidden content, and reports no sentence without proof.
- The setup skill takes the list of the three commands and the prompt to paste from the reference; `templates/claude-md-prompt.txt` is removed.

### P2 - Rules of the nodes in a reference file

- `viber/references/claude-md-nodes.md` holds only what both agents share: the four conditions a fact must meet (the code proves it; it saves opening more than one file or keeps a reader from breaking something; it does not follow from a name, a signature or the directory layout; no ancestor node states it), what is forbidden, and the condition for creating a node (a directory that owns contracts of its own). Budgets, sections, `Root cause` traps, the note and the return lines stay in the agents.
- `memory-editor` reads it; its own `## Fact test` is removed.
- `memory-writer` reads it; its own `## What enters` is removed.
- The full build adds `refs:` to the `memory-writer` brief, with the test `build-close.test.ts`.
- The simple build adds `refs:` to the `memory-writer` brief: `simple.sh` learns the plugin's directory, with the test `simple-writers.test.ts`.

### P3 - Documents as proof

- `memory.sh prepare` writes into every `memory-editor` brief the lines `specs: <absolute path of docs/<specifications>>` and `adr: <absolute path of docs/adr>`, each only when the directory exists.
- A line is proven by the code, or by a `spec.md` or `outcome.md` of the archive, or by an ADR record. Open runs and other documents of the repository do not count. A line with no proof is cut; a line the code contradicts is cut despite a document.
- When two documents contradict each other, the one with the later timestamp in its name wins.
- The editor confirms existing lines by documents and takes new facts from them, in `update` and in `rewrite`. It opens only the documents that name a path of `target:`, found by Grep.
- `mode: root`: a trap may come from a document.
- `memory-writer`: proof is the code or the `spec:` of the current build.
