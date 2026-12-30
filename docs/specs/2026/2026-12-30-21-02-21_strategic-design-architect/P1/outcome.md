# Outcome: Architecture in viber planning: the Design step and `/viber:architect`

## Tasks

- T1 - Rename the path label to Full plan -> Build: done 25ac65e
- T2 - Add the Design step to the intent interview: coder
- T3 - Force the full path after a structural choice: todo
- T4 - Start intent from a chosen architecture candidate: todo
- T5 - Add the script that reads the history for a review: coder
- T6 - Add the architect agent that reviews module depth: done
- T7 - Add the user-only skill /viber:architect: todo
- T8 - Offer an ADR for a candidate rejected for good: todo
- T9 - Test the review history script on a real repository: todo

## Notes

### T6

- decision | strength criteria for R23 not given | Strong: quoted code proves the R20 case and the future change is named concretely; Worth exploring: proven, change only plausible; Speculative: case real, change hypothetical; history no caps at Worth exploring
- decision | report layout and return fixed by neither the contract nor the Produces beyond the lines | report as a markdown block per candidate (Files, Strength, Code, Commits or no history, Change), brak alone when empty; return only the candidate lines, no STATUS line, per Produces
- decision | R22 future change missing for a candidate | drop the candidate, since R22 requires one named from the code
- decision | history yes with path given | files.txt from scope.sh start is taken as already limited to path; the agent filters files under path: again as a guard
- decision | scope.sh is built by T5 and not in the tree | agent calls it only via the scope: path, never assumes its location
