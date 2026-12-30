# Outcome: Architecture in viber planning: the Design step and `/viber:architect`

## Tasks

- T1 - Rename the path label to Full plan -> Build: done 25ac65e
- T2 - Add the Design step to the intent interview: done 3bbf7b0
- T3 - Force the full path after a structural choice: done 04185c1
- T4 - Start intent from a chosen architecture candidate: done 6f97529
- T5 - Add the script that reads the history for a review: done 63a14a6
- T6 - Add the architect agent that reviews module depth: done 3bb188f
- T7 - Add the user-only skill /viber:architect: done 97b8c23
- T8 - Offer an ADR for a candidate rejected for good: done c1583ad
- T9 - Test the review history script on a real repository: done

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
