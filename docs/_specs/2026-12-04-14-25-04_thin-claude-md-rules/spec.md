# Thin CLAUDE.md rules

The plugin's rules for writing `CLAUDE.md` files admit only what neither the code nor the tests show, and the byte limits are halved.

## Goal

The rules by which the plugin writes `CLAUDE.md` files in any project let in content an agent can read from the code or the tests, so the files grow, drift from the repository and cost tokens. Every user of the plugin's memory skill and of its builds has this problem (decided by the user). The whole `CLAUDE.md` hierarchy (root, nodes, sections) is to be a thin layer holding only knowledge that neither the code nor the tests show; tests count as code.

## Requirements

- R1: The Fact test of the node reference (`claude-md-nodes.md`) holds, in place of its conditions (2) and (3), this condition, verbatim: "Neither the code nor the tests show it: a reader of the files it concerns, their header comments and their tests would not learn it. It is the reason of a decision, a constraint from outside the repository, or a trap." [CHANGED - was: condition (2) "It saves a reader opening more than one file, or keeps them from breaking something." and condition (3) "It does not follow from a name, a signature or the directory layout."]
- R2: The Fact test of the node reference holds, as the second new condition, verbatim: "A coupling between files (change one, change the other) passes only when no test fails on breaking it."
- R3: The Never section of the node reference gains two entries, verbatim: "A description of what a script, a function or a flow does." and "A coupling a test guards." Its three entries of today stay: a description of the technology stack, a description of the directory structure, standard import paths.
- R4: The Never section of the root reference (`claude-md-root.md`) gains the same two entries as R3. Its four entries of today stay: technology stack, directory structure, standard import paths, an index of nodes.
- R5: Item 5 of Contents of the root reference ends with "that neither the code nor the tests show." [CHANGED - was: "At most 5 traps spanning the whole repository that the code does not show."]
- R6: With `root: verify`, `memory-editor` reports a sentence of an existing root that the new entries of R4 forbid as a `claude: remove: <sentence>` line in its note, the line it writes today for content the root reference's Never section forbids.
- R7: To judge a coupling, `memory-editor` and `memory-writer` Grep the whole repository, not only the target, for the names the coupling ties (a label, a constant, a file name).
- R8: A coupling is guarded when a file the project's test command runs would fail after a change of one side only.
- R9: A guarded coupling (R8) is cut from an existing node and never written.
- R10: When no such test file is found, the coupling stays in the node, or may be written.
- R11: In `mode: update`, `memory-editor` takes a new fact only from a `spec.md`, an `outcome.md` or an ADR record (the reason of a decision, a constraint, a `Root cause`), and from the code only as a coupling no test guards (R8). Beyond that the code serves only to disprove a line. [CHANGED - was: the agent verifies each existing node and section of its target against the code, compresses it, "then add what the target lacks"]
- R12: R11 holds in `mode: rewrite` too, which keeps writing the nodes anew "by the same conditions and placement as in `update`".
- R13: A node or a section holds at most 3000 bytes. [CHANGED - was: 6000 bytes]
- R14: A chain (the root, every ancestor node, the node) holds at most 8000 bytes. [CHANGED - was: 16000 bytes]
- R15: A section is created only when its node would exceed the limit of R13. [CHANGED - was: only when its node would exceed 6000 bytes]
- R16: Every statement of the old budgets follows R13 to R15: the private constants `NODE_BUDGET` and `CHAIN_BUDGET` of the memory script's library, the doc comment of its `check()`, the `Contract:` header of the memory script (the lines stating 6000 and 16000) and `memory-editor`, which states 6000 and 16000.
- R17: `memory-writer` may add at most 300 bytes of net growth per build over all nodes and sections together. [CHANGED - was: 600 bytes]
- R18: Every statement of the old limit follows R17: the constant `MEMORY_LIMIT`, which the build close and the Simple flow share, `memory-writer` (two mentions of 600 bytes), the headers of the build script and of the simple script, the README, and the one line of this repository's root `CLAUDE.md` that states the limit.
- R19: The build-close test file and the simple-writers test file, which pin the 600 limit through fixture sizes and expected excesses (for example 700 bytes expecting "100 bytes over" and `take off: 100 bytes`), change with the limit of R17. A deliberately changed expectation carries a `// Changed on purpose: ...` comment.
- R20: The `What leaves` section of `memory-writer` gains: a sentence about a coupling for which the build added a test that guards it. Its two entries of today stay: a sentence of a node the build made false, and a passage about code the build deleted.
- R21: `memory-writer` writes a sentence to add to the root to `suggest:` only when it passes the Fact test of the node reference (R1, R2). [CHANGED - was: each change the root needs goes to `suggest:` with no test]

## Out of scope

- Everything but the plugin's rules for writing `CLAUDE.md`: only the node reference, the root reference, `memory-editor`, `memory-writer`, the byte limits of R13, R14 and R17 and what states those limits change.
- Every other line of the `CLAUDE.md` files of this repository (the root, the plugin's, the tests', the spec-implementor skill's). The line of the root named in R18 is the only exception.
- `rules-editor`, `rules-writer`, `.claude/rules/viber/`, `RULES_LIMIT` (200) and `RULE_LIMIT` (2000).
- Tests for the couplings of this repository itself, and tests of the texts of the references or the agents.
- A split into parts: this is one change (decided by the user).

## Must not change

- Conditions (1) "It has a proof your own agent file admits, and the code does not contradict it." and (4) "No ancestor node states it." of the Fact test stay as they are.
- The root `CLAUDE.md` stays the user's: no agent edits or deletes it outside `mode: root`.
- With `root: verify`, `memory-editor` still writes one `claude: false: <sentence> | now: <what holds>` line per root sentence the code contradicts. The report still prints every note line starting with `claude: ` unchanged under `## CLAUDE.md`: no new kind of `claude:` line is added and no report code changes.
- The agents never write a test, code or a config. Nothing in the plugin tells the memory agents which files of a project are tests (no brief label, no key in the plugin's configuration file of a project, no helper in any library), and that stays: no brief gains a label naming tests and that configuration file gains no key.
- `memory-editor` cuts a line with no proof (the code, a `spec.md` or `outcome.md` of the archive, an ADR record). Knowledge with no trace in the code and no document lives in the root or in an ADR record.
- A root the run creates stays at 2000 bytes (`ROOT_BUDGET`).
- An overrun of the limit of R17 is sent back once with `take off: <n> bytes`; a second one is restored from HEAD.
- `memory-writer` does not clean existing lines beyond `What leaves`: a line that fails the new Fact test but that the build did not touch stays for `memory-editor`.
- The setup skill reads items 2 to 4 of `## Contents` of the root reference and prints its `## Setup prompt` section verbatim: both stay as they are.
- All section headings of both references, which the agents name, stay as they are: `Fact test`, `Never`, `New node`, `Principle`, `Contents`, `Commands`, `Limit`, `Setup prompt`.
- The brief labels and return lines of both agents, the `take off:` and `back:` lines, the `claude:` note lines and the report sections stay as they are.

## Decisions

- D1: Conditions (2) and (3) of the Fact test are replaced by the two of R1 and R2. Strongest rejected option: keep the four conditions and add only the coupling condition. Reason: condition (2) admits anything readable from the code as long as it is spread over several files.
- D2: The root reference gains the entries of R4 and a root sentence they forbid is reported with the existing `claude: remove:` line (R6). Strongest rejected option: a separate line kind `claude: shown: <sentence>`. Reason: `remove:` already carries it without a new contract.
- D3: The agents judge a coupling by R7 and R8, and a coupling with no guarding test found stays (R10). Strongest rejected option: doubt cuts (the name occurs in a test and the agent cannot tell whether the test would fail: the coupling is cut). Reason: cutting an unguarded coupling lets a one-sided change through.
- D4: `mode: update` still adds facts, from the sources of R11 only. Strongest rejected option: `update` only verifies and cuts and adds nothing. Reason: reasons and constraints recorded in the archive and in ADR records would never reach a node outside a build.
- D5: A line with no proof is still cut. Strongest rejected option: an existing line the code neither shows nor contradicts stays without proof. Reason: an unverifiable line can go stale unnoticed.
- D6: The budgets are 3000 bytes a node or a section and 8000 bytes a chain (R13, R14). Strongest rejected option: 2000 bytes a node and 6000 a chain. The numbers are a judgement, not a measurement.
- D7: The growth limit is 300 bytes per build (R17). Strongest rejected option: keep 600 bytes. Reason: the files grow with every build.
- D8: `memory-writer` cleans nothing beyond `What leaves`. Strongest rejected option: the writer cuts failing lines in every node it changes anyway. Reason: cleaning is the editor's job.

## Constraints

- No file holds an em dash or an en dash.
- `.ts` files run directly on Node 22.18+.
- Agent and reference texts are written in English.
- Assumed, not verified: an agent can tell which files a project's test command runs by reading the project.

## Tests

The limit of R17 is visible at the two test files of R19, run with `node --test "tests/**/*.test.ts"` from the repository root. The references and the agent files are prompts: no test reads them. No test covers `memory.sh check` or the budgets of R13 to R15 today.
