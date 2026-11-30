# Outcome: Interim agent returns and whole test results in a build

## Summary

Delivered: all 27 requirements, 12 of 12 tasks done, tests PASS. R1 to R5, R25 to R26: spec-implementor, simple-implementor and implementor handle an interim return (a verdict line is final and gets its one call, one without it is waited for, a later return gets no call), and none of the three times out or nudges an agent. R6: a test pins that a second return of a close id changes nothing. R7 to R21, R24: the new reference `test-run.md` holds the run rules and final-tester, task-reviewer, task-coder and simple-coder read it through `refs:`. final-tester judges from each command's whole log and may return `VERDICT: UNKNOWN`. R22, R23: the close's `tests` step takes `UNKNOWN` (not clean, no ` (built)`) and `END` prints `The test result could not be read.`. R26: `direct.sh start` prints the `refs:` line. R27: headers and `change together` lines follow.
Not delivered: none
Spec drift: none
Next: two Minor findings of the final review stand. `viber/agents/task-reviewer.md:13` still says "The only file you write is `report:`." although it now writes its Verify logs beside `report:` (R18). The comment on the close's `tests` field at `viber/skills/spec-implementor/scripts/lib/build-state.ts:56` does not list `UNKNOWN`.

## Tasks

- T1 - Add the test-run reference for test and build commands: done 5ee6a16
- T2 - Name the references directory in the final-tester brief: done a2b6242
- T3 - Make final-tester judge from each command's whole log: done 757c3ed
- T4 - Close the tests step on the tester word UNKNOWN: done cf1c7ea
- T5 - Pin that a second return of a close id changes nothing: done 5a845a4
- T6 - Make task-reviewer run Verify by the test-run reference: done a93b9f7
- T7 - Make task-coder run Verify by the test-run reference: done a240a1e
- T8 - Name the references directory in the simple-coder briefs: done f4f8819
- T9 - Print the references directory at direct.sh start: done fd66aab
- T10 - Make simple-coder run its checks by the test-run reference: done 547a394
- T11 - Handle interim returns in spec- and simple-implementor: done 2e16250
- T12 - Handle an interim return in the implementor skill: done 02a55bd

## Notes

### Close

- final review | Minor | viber/agents/task-reviewer.md:13 | Stale and contradictory: "The only file you write is `report:`." still stands, while line 17 (R18) now has the reviewer write its Verify logs `<report path>.<n>.log` beside `report:`. final-tester had the same sentence replaced (R15); the reviewer's was left.
- final review | Minor | viber/skills/spec-implementor/scripts/lib/build-state.ts:56 | Stale comment on the close's `tests` field: "/** PASS, FAIL, SKIP, or `not run`. */" does not list the new value `UNKNOWN` that build-close.ts:308 now sets (R22).
