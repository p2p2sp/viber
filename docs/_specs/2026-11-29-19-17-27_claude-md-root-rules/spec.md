# Rules of the root CLAUDE.md in a reference file (phase P1)

One shared reference holds the rules of a project's root `CLAUDE.md`, read by the memory skill's agent and by the setup skill. This spec covers phase P1 of a change split into three phases (see Phases).

## Goal

The rules for writing a project's root `CLAUDE.md` live inside the `memory-editor` agent (its section `## Root`), and the setup skill keeps its own copy of part of them (its list of three commands and its prompt template). The plugin's maintainer wants one dedicated reference file to hold them, read by both the memory skill's agent and the setup skill. The maintainer also set the principle these rules must state: a `CLAUDE.md` holds only knowledge that is not directly visible in the repository, because anything else burdens the context.

## Requirements

- R1: A reference file named `claude-md-root.md` holds the rules of a project's root `CLAUDE.md`. It sits in the plugin's shared references directory, beside `tdd.md` and `qa-format.md`, and is the only place these rules stand. [CHANGED - was: the rules stand in the section `## Root` of the `memory-editor` agent, and the setup skill keeps its own copy of part of them]
- R2: The reference sets the contents of the root, in this order: one sentence naming what the project is; the build command; the command of the whole test suite; the command of a single test file; at most 5 traps spanning the whole repository that the code does not show.
- R3: The reference states the principle that a `CLAUDE.md` holds only knowledge that is not directly visible in the repository (example: an external, inherited service a module uses that the code does not record), and that descriptions of the technology stack, of the directory structure and of standard import paths are superfluous and burden the context. It states that the project sentence and the three commands of R2 are the only exceptions to the principle (D1).
- R4: The reference states what a root never holds: a description of the technology stack, the directory structure, standard import paths, an index of nodes. [CHANGED - was: the agent's own section forbade a directory map, an index of nodes and a list of sections]
- R5: The reference sets the limit of a root the run creates: 2000 bytes, the same limit as today.
- R6: The rules on where the commands of R2 come from keep holding: each command is taken from the project's own scripts and configuration (package manifests, Makefile, CI workflows, task runners), copied literally, never guessed; an item with no command found is left out.
- R7: `memory.sh prepare` writes one `refs:` line (see Contracts) into every `memory-editor` brief: each target brief and the root brief. [CHANGED - was: no `memory-editor` brief names the references directory; the memory script does not know the plugin's own directory, and only the full build hands a `refs:` line to its agents (`task-coder`, `task-reviewer`, `qa-writer`), which read `<refs>/<file>.md`]
- R8: `memory-editor` reads the rules of the root from `<refs>/claude-md-root.md`. The section `## Root` leaves the agent file. [CHANGED - was: in `mode: root` the agent followed its own `## Root` section, which held the contents of R2, the limit of R5, the rules of R6, the instruction to read the project's scripts and configuration first and the code only for the traps, and the ban on a directory map, an index of nodes and a list of sections]
- R9: What is specific to the agent's own run stays in the agent: the `note:` lines `file:` and `missing: <item>`, the size check with `wc -c`, and the handling of `back: take off:`.
- R10: With `root: verify`, `memory-editor` judges the existing root by the reference and writes to `note:` a `claude: false:` line (see Contracts) for each sentence the code contradicts.
- R11: With `root: verify`, `memory-editor` writes to `note:` a `claude: remove:` line (see Contracts) for content that R4 forbids. [CHANGED - was: the editor verified the root sentence by sentence against the code and wrote one line per false or needless sentence]
- R12: With `root: verify`, `memory-editor` writes no line for a sentence the code neither proves nor contradicts (D5).
- R13: The setup skill checks only what the root lacks: the three commands of R2 (the build, the whole test suite, a single test file), each counted as named only when the file contains its literal command. It takes this list of items from `claude-md-root.md`. [CHANGED - was: the setup skill held its own list of the three commands]
- R14: The prompt the setup skill tells the user to paste keeps today's wording: its text moves word for word from the setup skill's own prompt template file `claude-md-prompt.txt` into a section of its own in `claude-md-root.md`, the setup skill takes it from there, and the template file is removed. Nothing is added to the text: the user rejected the same text plus one line forbidding the content R4 names. [CHANGED - was: the prompt came verbatim from the setup skill's own template, which reads: make sure CLAUDE.md states each of these as the exact command, taken from this project's own scripts and config; never guess, ask me about any you cannot find; the build command; the command that runs the whole test suite; how to run a single test file; add only what is missing and keep the rest of the file as it is]
- R15: The setup skill does not judge superfluous content of a root. `/viber:memory update .` does, through `root: verify` (R10, R11, D4).
- R16: The repository's root `CLAUDE.md` is updated where it lists what changes together: the entry of the memory skill gains the brief line `refs:` and the reference file of R1, and a new line ties `claude-md-root.md` to the setup skill.

## Out of scope

- Phases P2 and P3 (see Phases). In P1 the rules of nodes (`## Fact test` of `memory-editor`, `## What enters` of `memory-writer`) stay where they are, and proof stays the code alone.
- No block of user-written lines in a node, guarded by a script. The user rejected it in favour of documents as proof (P3).
- The budget check of a root the run created: `memory.sh check` sends an overrun back once as `BACK: <brief-root.md> | take off: <n> bytes from CLAUDE.md`, then prints `OVER: CLAUDE.md <n> bytes`. Neither the budget value nor this handling changes.
- The `missing:` note lines and the sections of the `memory.sh report` output.
- The texts of `README.md` and of the flow diagram `viber-flow.svg`.

## Must not change

- Every line `memory.sh` prints (`BRIEF:`, `BACK:`, `DONE`, `REFUSED:`, `OVER:`), with its meaning.
- Every existing brief line, with its meaning: a target brief carries `mode:`, `repo:`, `target:`, `note:`, then `root: new` (while the root `CLAUDE.md` is missing) or `root: verify` (target `.` only, while the root exists), then `other:` lines; while the root is missing a root brief is also written with `mode: root`, `repo:`, `note:`.
- No agent edits an existing root `CLAUDE.md`. `memory.sh report` prints the `claude:` lines of R10 and R11 under `## CLAUDE.md`.
- The three `CLAUDE.md:` lines of the setup skill's close (see Contracts), word for word, and when each appears: on a present root with all three commands named, the first; with any missing, the second, followed by the prompt verbatim in a code block; on a missing root, the third, with no prompt block.
- The setup skill never edits `CLAUDE.md`, and its `bootstrap.sh` always exits 0.
- `README.md` and the flow diagram say that setup checks the build and test commands `CLAUDE.md` names: this stays true.

## Decisions

- D1: The root keeps the project sentence and the three commands as explicit exceptions to the principle of R3. Strongest rejected option: a root without commands (one sentence and the traps), since the commands can be read from the repository. Reason: they save every session the search for them.
- D2: The reference lives in the plugin's shared references directory (R1). Strongest rejected option: a reference inside the memory skill's own references, the memory skill passing its path in each dispatch prompt with no script change. Reason: two skills read the file, and the plugin root's references directory is the home of shared references.
- D3: The path travels as one brief line `refs:` naming the directory, in every `memory-editor` brief (R7). Strongest rejected option: a line `rules:` with the full path of the file, only in the `mode: root` brief and the brief carrying `root: verify`. Reason: `refs:` is the label `task-coder` and `qa-writer` already get, and phase P2 adds a second file to the same directory.
- D4: The setup skill reports missing items only (R13, R15). Strongest rejected option: setup also lists the sentences of the root that break the reference. Reason: that is a judgement of content on haiku, duplicating `root: verify`.
- D5: `root: verify` does not report a sentence without proof (R12). Strongest rejected option: report each as `claude: unproven: <sentence>` and let the user decide. Reason: an existing root is the user's, no agent writes it, and it is the place for knowledge found neither in the code nor in documents.

## Contracts

The brief line of R7:

```
refs: <absolute path of the plugin's references directory>
```

The `note:` lines of R10 and R11:

```
claude: false: <sentence> | now: <what holds>
claude: remove: <sentence>
```

The lines of the setup skill's close, unchanged:

```
CLAUDE.md: names the build, test and single-test-file commands
CLAUDE.md: missing <the missing items> - paste this prompt:
CLAUDE.md: missing - run /viber:memory, which writes it
```

## Constraints

- `.ts` runs directly on Node 22.18+: `.ts` import extensions, erasable syntax only. Bash scripts target bash 3.2.
- A skill runs a bundled script only as one literal Bash line matching its `allowed-tools` prefix. A `.sh` beside a `.ts` is only an `exec node` line: logic sits in the `.ts` entry and its `lib/`. The `Contract:` header of an entry changes with its behaviour; the header of the memory script's entry is the contract of the brief lines.
- No em dash, en dash, emoji or markdown table in any `.md` file of the plugin.
- A skill never reads its sub-agents' output. A dispatch label or brief line changes in the agent, its skill and the script together.
- The setup skill runs on `model: haiku` with `context: fork`.
- The version is never edited by hand.
- Assumed, not verified: the setup skill can reach `claude-md-root.md` either by a path relative to its own directory or through a line `bootstrap.sh` prints. Which one is left to the plan.
- Assumed, not verified: the memory script can resolve the plugin's references directory the way the full build does (from the script's own location, with backslashes replaced by forward slashes).

## Tests

The requirement visible to a test is R7, at the output of `memory.sh prepare`: the briefs it writes. The layer is the repository's `node:test` suite, where the existing test of the memory run covers `prepare` today only for its `REFUSED:` lines and can assert the `refs:` line of the briefs. No test covers the text of an agent file, a skill file or a reference.

## Phases

Shared by all phases:

- The reference files are `viber/references/claude-md-root.md` and `viber/references/claude-md-nodes.md`.
- An agent gets the directory as the brief line `refs: <absolute path of the plugin's references directory>` and reads `<refs>/<file>`.
- Forbidden in every `CLAUDE.md`: a description of the technology stack, the directory structure, standard import paths; in the root also an index of nodes.
- Each phase updates the "change together" entries of the repository's root `CLAUDE.md`.
- No agent edits an existing root `CLAUDE.md`.
- Knowledge found neither in the code nor in the archive documents lives only in the root `CLAUDE.md`; no node carries a user-written block.

### P1 - Rules of the root in a reference file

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
