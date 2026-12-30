# Outcome: 2026-11-29-20-58-58_write-the-specs-and

## Summary

Delivered: P3, documents as proof. `memory.sh prepare` writes `specs:` and `adr:` into every target brief and only `adr:` into `brief-root.md`, each only when the directory exists, with tests and the `Contract:` header of `memory.ts`. The shared proof rule is in `viber/references/claude-md-nodes.md`. `memory-editor` proves a line by the code, the archive `spec.md` and `outcome.md`, or an ADR record. `memory-writer` proves by the code or the `spec:` of the current build. The "change together" entries of the root `CLAUDE.md` are updated.
Not delivered: none
Spec drift: "Never proof: a behaviour of a phase without ` (built)` in a `## Phases` section" - the build exempts the phase this build delivered, since it also lacks ` (built)` in `spec:`. "it Greps the `spec.md` and `outcome.md` files under `specs:` for the path of that node's directory and for the names of the files ... and opens only the files found" - the editor Greps distinctive terms, opens at most 10 archive directories per node (latest stamps first), and a node with zero hits takes no archive proof. "Never proof: ... a file of `notes:`" for `memory-writer` - a `DEVIATION:` or `DECISION |` line of `notes:` now disproves a `spec:` constraint, and the code must not contradict a `spec:` constraint; the simple brief is unchanged.
Next: nothing

## Stages

- T1 - Write the specs: and adr: lines into the memory-editor briefs, with their tests and the contract header: done
- T2 - Turn the first condition of the Fact test into the shared proof rule: done
- T3 - Teach memory-editor its proofs: the archive, the ADR records, which documents it opens, the root and root: new rules, the note: done
- T4 - Teach memory-writer its proofs: the code and what spec: alone can prove: done
- T5 - Update the change-together entries of the root CLAUDE.md: done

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

### P3 - Documents as proof (built)

- `memory.sh prepare` writes into every target brief of `memory-editor` the lines `specs: <absolute path of docs/<specifications>>` and `adr: <absolute path of docs/adr>`, and into `brief-root.md` only `adr:`, each only when the directory exists.
- A line is proven by the code, or by a `spec.md` or `outcome.md` of the archive, or by an ADR record. Open runs and other documents of the repository do not count. A line with no proof is cut; a line the code contradicts is cut despite a document.
- When two documents contradict each other, the one with the later timestamp in its name wins; in one archive directory `outcome.md` wins over `spec.md`.
- The editor confirms existing lines by documents and takes new facts from them, in `update` and in `rewrite`. It opens only the archive documents that Grep finds naming the directory of a node or a file of that directory, and reads every ADR record.
- `mode: root`: a trap may come from an ADR record.
- `memory-writer`: proof is the code or the `spec:` of the current build.
