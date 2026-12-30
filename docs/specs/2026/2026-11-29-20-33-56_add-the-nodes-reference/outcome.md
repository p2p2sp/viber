# Outcome: 2026-11-29-20-33-56_add-the-nodes-reference

## Summary

Delivered: phase P2. The shared node rules (fact test, what no node holds, when a node is created) now live once in `viber/references/claude-md-nodes.md`, and `memory-editor` and `memory-writer` read them there instead of carrying their own copies. Both the full build and the simple build hand `memory-writer` the references directory as a `refs:` line, with the tests updated. The change-together entries of the root `CLAUDE.md` are updated. All six stages are done.
Not delivered: none
Spec drift: none
Next: phase P3 (documents as proof), started from this outcome with `/viber:intent <outcome>`.

## Stages

- T1 - Add the nodes reference claude-md-nodes.md: done
- T2 - Make memory-editor read the nodes reference and drop its own Fact test: done
- T3 - Make memory-writer read the nodes reference and drop its own What enters: done
- T4 - Write refs: into the memory-writer brief of the full build: done
- T5 - Hand the references directory to the simple build and write refs: into its memory-writer brief: done
- T6 - Update the change-together entries of the root CLAUDE.md: done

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

### P2 - Rules of the nodes in a reference file (built)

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
