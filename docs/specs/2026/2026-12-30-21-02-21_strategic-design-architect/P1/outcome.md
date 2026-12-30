# Outcome: Architecture in viber planning: the Design step and `/viber:architect`

## Summary

Delivered:
- R1–R9: gdy zmiana dotyka struktury kodu, `intent` wykonuje krok Design: czyta moduły, ich historię i ADR-y, pyta o strukturę przy realnym wyborze, a decyzję i sekcję o strukturze umieszcza w zrozumieniu. W przeciwnym razie pomija krok bez komunikatu.
- R10–R12: po wyborze nowego modułu albo prefactoringu dostępna jest tylko pełna ścieżka, powrót do wywiadu i, gdy ma zastosowanie, `Prototype`.
- R13: ścieżka nazywa się `Full plan -> Build` w skillu `intent`, jego referencjach, README i diagramie.
- R14–R29, R35–R37: użytkownik może uruchomić `/viber:architect [path]`, dostać najwyżej 5 kandydatów na pogłębienie modułu (albo „brak”) i wybrać jednego lub żadnego, także w repozytorium z krótką historią lub bez gita.
- R30–R32: wybrany kandydat uruchamia `intent` z ustalonym kierunkiem i wymuszoną pełną ścieżką.
- R33–R34: po odrzuceniu kandydata z trwałego powodu można zapisać ADR; przy „nie teraz” skill o to nie pyta.

Not delivered: none

Spec drift:
- R2: "When the change meets no condition of R1, `intent` skips the Design step without any message." W `intent` uruchomionym z kandydata architektury krok Design wykonuje się także wtedy, gdy żaden warunek R1 nie jest spełniony, a zrozumienie zawiera sekcję o strukturze.

Next: nothing

## Tasks

- T1 - Rename the path label to Full plan -> Build: done 25ac65e
- T2 - Add the Design step to the intent interview: done 3bbf7b0
- T3 - Force the full path after a structural choice: done 04185c1
- T4 - Start intent from a chosen architecture candidate: done 6f97529
- T5 - Add the script that reads the history for a review: done 63a14a6
- T6 - Add the architect agent that reviews module depth: done 3bb188f
- T7 - Add the user-only skill /viber:architect: done 97b8c23
- T8 - Offer an ADR for a candidate rejected for good: done c1583ad
- T9 - Test the review history script on a real repository: done b8884ea

## Notes

### T2

- decision | R4 "a real choice" is undefined | Ask the structure question only when the code leaves more than one clear way to place the change; otherwise no question (references/design.md, The question).
- decision | R5 options when the question is asked | Always the three options of R5, the recommended one the Explore reading supports best (references/design.md, The question).
- decision | R6 reason of a rejected option when the answer gives none | The next round asks for it before the understanding; no reason is invented (references/design.md, The decision).
- decision | R8 "ADRs in force" is undefined | Records of docs/adr/ whose status is neither deprecated nor superseded, listed by title (references/design.md, The understanding).

### T3

- decision | Where the forced full path is decided | The Design step's answer `New module` or `Prefactoring first` holds it (references/design.md, The decision); SKILL.md Confirmation names it `Forced full path` and its rules switch on that name.
- decision | "Change the understanding" and a changed structure decision | The options are set anew from a fresh Explore reading and the question asked again, only when the change alters the structure (references/design.md, The question).
- decision | Description of Full plan -> Build on the forced path | Reason: the structure decision becomes a decision of the plan through the ADR gate, which only the full path does (SKILL.md, after the Format block).

### T4

- decision | Whether the Design step runs on a candidate start that meets no R1 condition | It runs, since DoD.1 and R30 name the Design step for the candidate (SKILL.md, Design; references/design.md, The candidate).
- decision | Whether Change the understanding may reopen the direction of a candidate start | It may not: the direction stays settled, no structure question is asked (SKILL.md, Architecture candidate).
- decision | A candidate title that the report does not hold | One line to the user, then stop (SKILL.md, Architecture candidate).
- decision | The understanding's decision on a candidate start, with no question asked | The direction as a settled decision, with no rejected option (references/design.md, The understanding).
- decision | Forced full path on a candidate start, a condition beside the Design decision | Added to the forced full path condition of SKILL.md, Confirmation, so R32 holds whatever the answers.

### T5

- decision | what `start` prints for an existing path outside the repository of the cwd | HISTORY=no: this repository holds no history of it, and with HISTORY=yes R26 would drop every candidate
- decision | what a relative path is relative to | `<path>` and `<out dir>` of `start` to the cwd, the files of `commits` to the repository root, as files.txt lists them
- decision | whether merges count | they count for the 20 commits, but touch no file, so a merged change is not counted twice
- decision | what `commits` prints when the history cannot be read | no COMMITS= line, an error on stderr and exit 1: a 0 would drop the candidate (R26)
- review | Critical by kind | DoD 2
- decision | whether an absolute path of `commits` that is itself a link counts as the link or its target | the link, as for a repo-relative one: only the links of the directories above it are resolved
- review | sent | an earlier review found a Critical

### T6

- decision | strength criteria for R23 not given | Strong: quoted code proves the R20 case and the future change is named concretely; Worth exploring: proven, change only plausible; Speculative: case real, change hypothetical; history no caps at Worth exploring
- decision | report layout and return fixed by neither the contract nor the Produces beyond the lines | report as a markdown block per candidate (Files, Strength, Code, Commits or no history, Change), brak alone when empty; return only the candidate lines, no STATUS line, per Produces
- decision | R22 future change missing for a candidate | drop the candidate, since R22 requires one named from the code
- decision | history yes with path given | files.txt from scope.sh start is taken as already limited to path; the agent filters files under path: again as a guard
- decision | scope.sh is built by T5 and not in the tree | agent calls it only via the scope: path, never assumes its location

### T7

- decision | six choices in one question, AskUserQuestion holds 4 options | first 3 candidates as options, then None; candidates 4 and 5 are typed by number or title, the question text lists all of them
- decision | a typed answer that names no candidate | ask once more with the same question; a second one that names none ends as None
- decision | out dir and report of the review | `.temp/viber/<session-id>/architect` (start's out dir), report `report.md` in it, repository-relative as intent receives it
- decision | R33 ADR of a rejected candidate | not built: outside T7's Covers; the skill writes nothing for candidates not chosen (DoD.6)
- decision | `scope:` line of the agent | `${CLAUDE_SKILL_DIR}/scripts/scope.sh`, absolute since the harness substitutes the skill directory

### T8

- decision | where a rejection comes from, the AskUserQuestion options carry no reason | a rejection is a typed answer that names one candidate and gives the user's reason against it; the None option and a typed answer with no reason end as None (DoD.2)
- decision | "not now" versus a lasting reason | a reason about timing, priority or capacity is no lasting reason; any other reason that holds beyond this change asks the one question (DoD.1, R34)
- decision | a rejection naming no candidate, or several | a typed answer naming no candidate is asked again under the existing rule, so no record is written for "none of them, because ..."; the Rejected line needs one candidate
- decision | allowed-tools for the record | Read and Glob scoped to ./docs/adr/** (the records are read for shape and language), Write scoped to ./docs/adr/*.md (DoD.4)
- decision | STAMP source | the STAMP printed by the step 1 scope.sh start call is reused for the file name and the date; no second scope.sh call

### T9

- review | sent | TDD: none (integration)

### Close

- final review | Nit | README.md:101 | "Find the modules under a path that are worth deepening" does not say that without a path the whole repository is reviewed
- final review | Nit | viber/skills/intent/references/design.md:27 | "Otherwise ask nothing about the structure and go to the understanding" is unclear beside line 3 "before `Gaps`": the step is followed by `Gaps`, not by the understanding
- code review | not fixed, nit:
  - nit | viber/agents/architect.md:22 | Every review pays for rules of modes it does not run in: the agent's body holds rules for `history: yes`, `history: no`, with and without `path:` (lines 22-25, 43-44, 49, 61, 68). Fix: move them to parts in `viber/prompts/architect/` chosen from the labels of the dispatch, or have the script print the instruction that holds.
    `viber/CLAUDE.md`: "An agent's rules that hold in one mode only are parts in `prompts/<agent>/`, chosen by `scripts/lib/prompts.ts` from the labels of the dispatch; its own prompt keeps what always holds."
  - nit | viber/skills/architect/SKILL.md:23 | A failed `scope.sh start` has no instruction. When `files.txt` cannot be written (exit 1), on bad usage (2) or with no `node` on PATH (127) stdout is empty, yet the skill says "Otherwise the output holds `HISTORY=yes` or `HISTORY=no`", so the session may guess a value and dispatch the agent. Fix: add a line: on a non-zero exit show the error to the user and end.
  - nit | viber/skills/intent/references/design.md:27 | A new module that is the only clear way to place a change may not force the full path, against what README line 35 suggests. No question is asked then, and "The decision" is defined only as the user's answer, so the forced full path of `SKILL.md` has nothing to test and each session may read it differently. Fix: say whether a new module or prefactoring settled without a question forces the full path, and word README line 35 the same way.
  - nit | viber/skills/intent/references/design.md:34 | The structure question can recommend the wrong option. The format fixes `Recommended` on `Current shape`, while line 39 says to recommend the option the reading supports best and line 29 to put it first. Fix: make the option name of the first line a placeholder and list the three kinds apart from the format.
  - nit | viber/skills/intent/references/design.md:43 | Accepting the recommended structure with "yes" always costs one more round. A bare "yes" or `<n>.1` gives no reason against the rejected options, so the next round must ask for one, although the interview promises that "yes" accepts every recommended answer. Fix: when the answer gives no reason, take it from the `Easier` and `Harder` text of the options, and ask only when that text settles none.
  - nit | viber/agents/architect.md:55 | A user who does not speak Polish gets a report holding the single word `brak`. The agent writes that word to `report:` when no candidate is left, and `SKILL.md:38` gives the user the path of that file. Fix: use an English word such as `NONE` as the return and in the report, changed in the agent (lines 55 and 76) and in the skill together.
- final review | fixed, not reviewed again:
  - Critical | viber/agents/architect.md:27 | R17 | An existing path that holds code but had no commit in the last 6 months is reported as holding no code, where R25 and R26 ask for a review with no candidate (`brak`). The agent says "No code under `path:`, or no file in `files:`: return `NO CODE` and write no report.", but an empty `files.txt` means only that nothing changed: viber/skills/architect/scripts/scope.ts:23-25 "changed in the last 6 months, most commits first, equal counts by path; empty when there is none". viber/skills/architect/SKILL.md:37 then tells the user "that there is no code under `<path>`, or in the repository when no path was given", which is false. The same happens without a path in a repository quiet for 6 months | In architect.md return `NO CODE` only when no code file exists under `path:` (or in the repository), looked up in the tree and never judged from `files:`; when code exists and `files:` is empty, write `brak` to `report:` and return `brak`
  - Minor | README.md:35 | Docs | The paragraph on when only the full path is offered misses a case the build added: it names only "When the interview settles a new module or a prefactoring, viber offers only Full plan > Build", while viber/skills/intent/SKILL.md:82 forces it also "in every interview started from an architecture candidate" | Add the case: an interview started from a candidate of `/viber:architect` is offered only Full plan > Build too
- code review | fixed, not reviewed again:
  - important | viber/agents/architect.md:27 | A path full of code that nobody changed in the last 6 months is reported as holding no code. With `HISTORY=yes` and such a `<path>`, `scope.ts` writes an empty `files.txt`, the agent returns `NO CODE` for "no file in `files:`", and the skill tells the user there is no code under the path. Fix: return `NO CODE` only when no code lies under `path:`; with code there and an empty `files:`, write and return the no-candidate result.
    Scenario: a repository of 20 or more commits, `/viber:architect legacy/`, last commit under `legacy/` 8 months ago: the user reads "there is no code under legacy/". A path inside a submodule or one holding only uncommitted files ends the same way.
  - important | viber/agents/architect.md:43 | The commit count of each candidate can stop on a permission prompt, or be denied where nobody can answer. The agent runs `bash "<scope>" commits ...`, while the only allowance is `Bash(${CLAUDE_SKILL_DIR}/scripts/scope.sh:*)` in `viber/skills/architect/SKILL.md:5`, which a command starting with `bash` does not match. Fix: call `"<scope>" commits "<file>"...` directly here and on line 17 (the script is executable), and check that the skill's allowance reaches the agent.
    Scenario: default permission mode, `HISTORY=yes`, 5 candidates: up to 5 prompts; when denied, the agent has no `COMMITS=` and no rule for that. `skill-designer/references/architecture.md:44` states the same rule for a skill's preload: call the script directly, never through an interpreter.
  - important | viber/skills/architect/SKILL.md:14 | A review started from a subdirectory of the repository mixes two bases for its paths. The skill calls `<out dir>` and `<report>` relative to the repository root, but `scope.sh` resolves `<out dir>` and `<path>` against the cwd, and the agent then compares the cwd-relative `path:` with the repo-relative lines of `files.txt`. Fix: have `start` resolve `<out dir>` against the repository root and print the repo-relative scope, and pass that as `path:`.
    Scenario: cwd `/r/src`, `/viber:architect lib`: `files.txt` lands in `/r/src/.temp/...` and holds `src/lib/c.ts`, which is not under `lib`, so the agent may find nothing; `intent` then looks for the report under `/r/.temp/...`.
  - important | viber/skills/intent/references/design.md:12 | The direction of a chosen architecture candidate can never become an ADR, though the forced full path is justified to the user by exactly that. The understanding holds the direction "with no rejected option", and gate B1 of `viber/agents/adr.md` fails every `D` that names no rejected option. Fix: record keeping the current structure as the rejected option, with the reason taken from the candidate's `Code:` and `Change:` in the report.
    Scenario: the user picks a candidate and takes Full plan -> Build because the structure decision goes "through the ADR gate"; `viber:adr` returns `ADR: 0` for it every time.
- decision | what `<out dir>` of `scope.sh start` is relative to | the repository root, without git the cwd (replaces the T5 decision); `<path>` stays relative to the cwd, and the new line `SCOPE=` names it from the root, absolute when outside the repository, `.` for the root itself
- decision | how the agent finds the repository root when its cwd is a subdirectory | `git rev-parse --show-toplevel`, added to its Bash list; the paths of the dispatch stay repository-relative as `intent` takes them
