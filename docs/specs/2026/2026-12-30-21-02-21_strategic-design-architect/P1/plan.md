Invoke the viber:full-implementor skill to implement this plan.

# Architecture in viber planning: the Design step and `/viber:architect`

Intent: docs/specs/2026/2026-12-30-21-02-21_strategic-design-architect/P1/intent.md
Plan: /Users/dario/.claude-p2p2/plans/mutable-wiggling-bubble-of-39f40141-9350-41c8-8374-2af61d30c108.md

## Requirements

- R1: `intent` runs a Design step once the behaviours are settled and before `Gaps`, when the change meets at least one of these conditions: [CHANGED - was: `intent` settles the behaviours and does not ask about the structure of the code]
  - R1.1: it adds a module
  - R1.2: it adds a dependency between modules
  - R1.3: it changes the public entry of a module
  - R1.4: it touches at least 3 modules
- R2: When the change meets no condition of R1, `intent` skips the Design step without any message.
- R3: In the Design step `Explore` reads the touched modules, their `git log` and the ADR records.
- R4: The Design step asks about the structure only when there is a real choice; without one it asks no question about it.
- R5: The possible options of the structure question are the current shape, prefactoring first and a new module; each option offered says what it will make easier and what it will make harder in the next changes.
- R6: The decision of the Design step is written to the intent file with the rejected option and the reason.
- R7: In a full plan the decision of R6 becomes a `D<n>` and passes through the existing gate `viber:adr`.
- R8: When the Design step ran, the understanding holds a short section on the structure: the changed and new modules, their public entries and the ADRs in force.
- R9: When the Design step was skipped, the understanding holds no section on the structure.
- R10: Choosing a new module or prefactoring in the Design step forces the full path: the final question of `intent` offers neither `Short plan -> Build` nor `Build now`. [CHANGED - was: `Short plan -> Build` and `Build now` are offered]
- R11: On the forced full path the final question offers `Full plan -> Build`, whose description gives the reason the other paths are missing, and `Change the understanding`, which returns to the interview.
- R12: On the forced full path the final question also offers `Prototype` when it applies.
- R13: The path label reads `Full plan -> Build` everywhere it appears, in the notation of each place: [CHANGED - was: `Plan -> Build`]
  - R13.1: the `SKILL.md` of the `intent` skill, written with `->`
  - R13.2: the references of the `intent` skill, written with `->`
  - R13.3: the README, written with `>`
  - R13.4: the viber flow diagram, written with `→`
- R14: Only the user can start the skill `/viber:architect [path]`.
- R15: Without an argument `/viber:architect` reviews the whole repository, starting from the files changed most often in the last 6 months, except where R36 applies.
- R16: With a path `/viber:architect` limits the review to that path.
- R17: `/viber:architect` shows a message and ends when the given path is unusable:
  - R17.1: the path does not exist
  - R17.2: the path contains no code
- R18: The review is done by the new agent `viber:architect`, which edits no code.
- R19: The agent `viber:architect` writes the report of its review to a file and returns one line per candidate.
- R20: A candidate is only a deepening of a module, in one of these cases:
  - R20.1: the module is shallow or a pass-through
  - R20.2: knowledge is smeared across the callers
  - R20.3: a boundary is in the wrong place
- R21: The review gives no candidate for duplication, cycles or dead code; these stay with `code-auditor`.
- R22: Each candidate quotes code, gives the number of commits touching its files in the last 6 months (R37 replaces this number where it applies) and names one real future change that will become cheaper.
- R23: Each candidate has one strength: `Strong`, `Worth exploring` or `Speculative`.
- R24: A review gives at most 5 candidates.
- R25: The result of a review may be no candidate at all, reading „brak”.
- R26: A module without commits in the last 6 months is dropped from the candidates, except where R27 applies.
- R27: The history does not count, the strength of a candidate is at most `Worth exploring` and the report notes it, when the history is missing or too short:
  - R27.1: the repository has fewer than 20 commits
  - R27.2: there is no git
- R28: After the review the user chooses one candidate or none.
- R29: Candidates not chosen are not recorded, apart from the ADR of R33.
- R30: The chosen candidate starts `intent` with the direction already settled: `intent` asks no question about the direction.
- R31: For the chosen candidate `intent` asks about the shape of the module's entry, what must keep working and the scope.
- R32: An `intent` started from a chosen candidate always follows the forced full path of R10, R11 and R12.
- R33: When the user rejects a candidate for a lasting reason, `/viber:architect` asks whether to record an ADR, and writes the record only after the user agrees.
- R34: A rejection that means "not now" is no lasting reason: `/viber:architect` does not ask about an ADR.
- R35: The review reads the ADR records and leaves out candidates already rejected there.
- R36: In the cases of R27 (fewer than 20 commits or no git) a review without an argument starts from the modules that the most other files import or call.
- R37: In the cases of R27 (fewer than 20 commits or no git) a candidate shows `no history` and the number of files that use the module, in place of the commit count.

## Out of scope

- Writing an ADR on the paths `Short plan` and `Build now`.
- A separate file with the direction of the architecture.
- Rules of the kind "take care of the architecture" in the manifest and for the coders.
- A question about test boundaries, and code smells in the review, both known from Matt's skills.

## Must not change

- `fixer` still always goes through the short plan.
- `code-auditor` and its lens `design` stay as they are.
- Small changes keep the paths and questions they have today, apart from the new label of R13.

## Decisions

- D1: The structure is decided in the interview of `intent`, because `plan-writer` cannot add a decision that was not in the interview.
- D2: The direction of the architecture comes from a skill and an agent of their own, `/viber:architect` and `viber:architect`, because `code-auditor` finds damage already confirmed by the history but proposes no direction.
- D3: The ADR of a rejected candidate (R33) skips the gate `viber:adr`.
- D4: The whole change is built as one plan, without a split into parts.

## Contracts

### Review report and answer of the agent `viber:architect`

Concerns R19, R22, R23, R27 and R37. The report is written to `.temp/viber/<session-id>/architect/report.md`. The answer of the agent has one line per candidate, with these parts in this order:

- title
- files
- strength, one of the values of R23

### ADR records

Concerns R3, R8, R33 and R35. The ADR records are in `docs/adr/`. The record of a rejected candidate is written there in the present format of the records.

## Code

- `viber/skills/intent/SKILL.md` | the `intent` skill, with the path label `Plan -> Build` | R1, R2, R3, R4, R5, R6, R8, R9, R10, R11, R12, R13, R30, R31, R32
- `viber/skills/intent/references/` | the references of the `intent` skill, with the path label `Plan -> Build` | R13
- `README.md` | the path label `Plan -> Build`, written with `>` | R13
- `docs/viber-flow.svg` | the flow diagram, with the path label `Plan -> Build` written with `→` | R13
- `docs/adr/` | the ADR records in their present format | R3, R8, R33, R35

## Order

- Wave 1: T1, T5, T6
- Wave 2: T2, T9
- Wave 3: T3
- Wave 4: T4, T7
- Wave 5: T8

## Tasks

### T1 - Rename the path label to Full plan -> Build
Delivers: The user reads the new label of the full path in the final question of `intent`, in its references, in the README and in the flow diagram.
Covers: R13
Files: viber/skills/intent/SKILL.md, viber/skills/intent/references/parts.md, README.md, docs/viber-flow.svg
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Model: haiku
DoD:
- R13.1: the option label and every other mention of the path in the `intent` skill read as R13 says, the label `Short plan -> Build` unchanged.
- R13.2: the mention of the path in `parts.md` reads the same.
- R13.3: every mention of the path in the README, in its table and in its prose, reads the new label with `>`.
- R13.4: the diagram shows the new label with `→`, and the longer text overlaps no other element and is not cut off.
Verify: git grep -nE "Plan (->|>|→) Build" -- viber README.md docs/viber-flow.svg => no line is printed

### T2 - Add the Design step to the intent interview
Delivers: A change that touches the structure gets a Design step in its interview and a section on the structure in its understanding; any other change gets neither.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R9, D1
Files: viber/skills/intent/SKILL.md, +viber/skills/intent/references/design.md
Blocked-by: T1
TDD: none (no-runtime)
Tests: none
Model: haiku
DoD:
- The `intent` skill places the step where R1 says, names the conditions R1.1, R1.2, R1.3 and R1.4, any one of them enough, and reads `design.md` whole only when one holds.
- With no condition met the skill goes on to `Gaps` and says nothing about the step (R2).
- `design.md` has `Explore` read the sources of R3, a missing `docs/adr/` or missing git being no obstacle.
- `design.md` asks the structure question only on the condition of R4, in the question format of the interview, with options taken from R5, each stating both effects R5 names.
- `design.md` has the understanding state the decision with the rejected option and the reason, so the intent file, a verbatim copy, holds what R6 asks for and what the gate of R7 needs to judge it.
- The understanding gets the section of R8 when the step ran, also when it asked no question, and has none when it was skipped (R9).
Verify: viber/skills/skill-designer/scripts/lint_skill.sh viber/skills/intent => exit 0, the last line starts with FAIL=0

### T3 - Force the full path after a structural choice
Delivers: After choosing a new module or prefactoring the user is offered only the full path, a change of the understanding and, when it applies, a prototype.
Covers: R10, R11, R12
Files: viber/skills/intent/SKILL.md, viber/skills/intent/references/design.md, README.md
Blocked-by: T2
Produces: the forced full path of the Confirmation section of `viber/skills/intent/SKILL.md`, a named condition another rule of the skill can switch on
TDD: none (no-runtime)
Tests: none
Model: haiku
DoD:
- After either choice of R10 the final question has the options of R11 and leaves out the two R10 names; the description of `Full plan -> Build` gives the reason in the conversation's language.
- `Change the understanding` leads back to the rounds of the interview, and the changed understanding is printed and confirmed again; a changed structure decision sets the options anew.
- `Prototype` is offered under its present condition (R12).
- With the current shape chosen, no structure question asked or the step skipped, the final question offers the same paths as before under the same conditions.
- The README says, beside its table of paths, when only the full path is offered.
Verify: viber/skills/skill-designer/scripts/lint_skill.sh viber/skills/intent => exit 0, the last line starts with FAIL=0

### T4 - Start intent from a chosen architecture candidate
Delivers: `intent` invoked with a candidate of an architecture review interviews about that candidate without reopening its direction.
Covers: R30, R31, R32
Files: viber/skills/intent/SKILL.md, viber/skills/intent/references/design.md
Blocked-by: T3
Produces: skill call `viber:intent` with the arguments `<repo-relative path of the architect report.md> <title of the candidate>`
TDD: none (no-runtime)
Tests: none
Model: haiku
DoD:
- Invoked with the arguments of `Produces`, `intent` reads that candidate in the report before its first round and takes its direction as settled: the Design step runs without the structure question (R30).
- The interview asks about each of the three subjects of R31.
- The understanding states the direction as a settled decision and holds the section of R8.
- The final question is that of the forced full path, whatever the answers were (R32).
Verify: viber/skills/skill-designer/scripts/lint_skill.sh viber/skills/intent => exit 0, the last line starts with FAIL=0

### T5 - Add the script that reads the history for a review
Delivers: One call tells whether the path of a review exists, whether its history counts and which files changed most often.
Covers: R15, R16, R17, R22, R26, R27
Files: +viber/skills/architect/scripts/scope.sh, +viber/skills/architect/scripts/scope.ts, +viber/skills/architect/scripts/lib/scope-run.ts, +viber/skills/architect/scripts/lib/ports.ts, +viber/skills/architect/scripts/lib/adapters/fs.ts, +viber/skills/architect/scripts/lib/adapters/git.ts, +tests/skills/architect/scripts/lib/scope-run.test.ts
Blocked-by: none
Produces: `scope.sh start "<out dir>" ["<path>"]` prints `STOP=no-path` alone, or `HISTORY=yes` or `HISTORY=no`, then `STAMP=<yyyyMMddHHmmss>`, and with `HISTORY=yes` also `FILES=<out dir>/files.txt`, a file of `<commits> <repo-relative path>` lines, most commits first; `scope.sh commits "<file>"...` prints `COMMITS=<n>`, the distinct commits of the last 6 months touching any of the files
TDD: optional
Tests: unit
Model: opus
DoD:
- `start` without a path on a repository with 20 commits or more prints `HISTORY=yes` and writes the files changed in the last 6 months, most often changed first (R15); a file that no longer exists is left out.
- `start` with a path, a file or a directory, lists only files at or below it (R16), while the 20 commits are still counted on the whole repository.
- R17.1: `start` with a path that does not exist prints `STOP=no-path` and writes nothing.
- R27.1: with 19 commits `start` prints `HISTORY=no` and no `FILES=` line, with 20 it prints `HISTORY=yes`; a repository with no commit yet counts as too short.
- R27.2: without git `start` prints `HISTORY=no` and does not fail.
- `commits` counts a commit touching several of the given files once (R22) and prints `COMMITS=0` for files with none in the period (R26).
Verify: node --test tests/skills/architect/scripts/lib/scope-run.test.ts => all tests pass

### T6 - Add the architect agent that reviews module depth
Delivers: The agent `viber:architect` reviews the code it is pointed at and leaves a report of at most 5 proven candidates for a deeper module.
Covers: R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R35, R36, R37, D2
Files: +viber/agents/architect.md
Blocked-by: none
Consumes: T5
Produces: agent `viber:architect`, dispatched with the lines `report: <path>`, `history: yes` or `history: no`, `scope: <absolute path of scope.sh>`, with a path `path: <path>` and with history `files: <path of files.txt>`; it returns one `<title> | <files, separated by commas> | <strength>` line per candidate, `brak` for none, or `NO CODE`
TDD: none (no-runtime)
Tests: none
Model: haiku
DoD:
- The agent may write only the report at `report:` and is told to edit no code (R18); a file under a git-ignored directory is no part of the code it reviews.
- It starts from the top of `files:` (R15), or by R36 with `history: no` and no `path:`; with `path:` every candidate lies within it (R16).
- R17.2: finding no code under `path:` it returns `NO CODE` and writes no report.
- It admits a candidate only as R20.1, R20.2 or R20.3 and leaves the subjects of R21 out.
- It reads the records in `docs/adr/` first and leaves out each candidate one of them rejects (R35).
- Each candidate in the report holds the three parts of R22, its commit count taken from `scope.sh commits` over all its files, and one strength of R23; a count of 0 drops it (R26).
- With `history: no` no candidate is dropped for its commits, each shows what R37 says, none is `Strong`, and the report notes that the history did not count (R27.1, R27.2).
- The report and the return hold at most 5 candidates (R24), and both read `brak` when none is left (R25); the return has the form of the contract of R19.
Verify: viber/skills/skill-designer/scripts/lint_skill.sh viber/agents/architect.md => exit 0, the last line starts with FAIL=0

### T7 - Add the user-only skill /viber:architect
Delivers: The user runs `/viber:architect [path]`, sees the candidates of the review and picks one, which starts `intent`, or none.
Covers: R14, R16, R17, R18, R19, R25, R28, R29, R30, D2
Files: +viber/skills/architect/SKILL.md, README.md
Blocked-by: T3
Consumes: T4, T5, T6
TDD: none (no-runtime)
Tests: none
Model: haiku
DoD:
- The frontmatter of the skill keeps the model from invoking it (R14) and allows the script call of T5, the agent and the `intent` skill.
- The skill runs `scope.sh start` with the directory of the report as `<out dir>` and dispatches `viber:architect` with the lines the agent takes, the user's path passed on (R16).
- R17.1 and R17.2: `STOP=no-path` and `NO CODE` each give the user a message naming the path and the cause, and the skill ends.
- The user sees every returned candidate and the path of the report; on `brak` the skill says that the review found no candidate and ends (R25).
- One question lets the user pick any one of up to 5 candidates or none, though `AskUserQuestion` holds 4 options at most (R28).
- A pick invokes `viber:intent` with the arguments T4 takes (R30); the skill writes the candidates not chosen nowhere (R29).
- The command table of the README has a row for `/viber:architect`.
Verify: viber/skills/skill-designer/scripts/lint_skill.sh viber/skills/architect => exit 0, the last line starts with FAIL=0

### T8 - Offer an ADR for a candidate rejected for good
Delivers: A user who rejects a candidate for a lasting reason can have the rejection recorded, so later reviews leave the candidate out.
Covers: R29, R33, R34, D3
Files: viber/skills/architect/SKILL.md, viber/CLAUDE.planner.md
Blocked-by: T7
Consumes: T5
TDD: none (no-runtime)
Tests: none
Model: haiku
DoD:
- A rejection with a lasting reason leads to one question whether to record it; without a yes nothing is written (R33).
- A rejection that means "not now", or gives no reason, leads to no such question (R34).
- After a yes the skill itself writes `docs/adr/<STAMP>-<slug>.md`, `STAMP` from `scope.sh start`, without the `viber:adr` agent (D3): the shape and the language of the existing records, the kept structure as the decision, the candidate on the `Rejected:` line with the user's reason.
- The frontmatter allows the skill to write under `docs/adr/` and nowhere else.
- The lists of the record shape and of `docs/adr` in `CLAUDE.planner.md` name the architect skill and agent.
Verify: viber/skills/skill-designer/scripts/lint_skill.sh viber/skills/architect => exit 0, the last line starts with FAIL=0

### T9 - Test the review history script on a real repository
Delivers: The history script is shown to work through its shell entry with real git.
Covers: R15, R22, R27, D4
Files: +tests/skills/architect/scripts/scope.test.ts
Blocked-by: T5
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- In a temporary git repository of 20 commits, some older than 6 months, `scope.sh start` writes the files in the order of their recent commits and `scope.sh commits` prints the distinct recent commits of two files changed together.
- In a temporary directory without git `scope.sh start` prints `HISTORY=no` and exits 0 (R27.2).
Verify: node --test tests/skills/architect/scripts/scope.test.ts => all tests pass
