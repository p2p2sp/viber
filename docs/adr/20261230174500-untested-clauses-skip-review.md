# A clause without a test, a test written after the code and a shape need no task review

Status: accepted (2026-12-30)

Extends 20261229134226. No task had skipped its review yet: nearly every plan holds a `DoD` clause no test can prove (a document, a test double that compiles), a `TDD: optional` coder may write tests after the code and then leaves no red log, and a `dotnet` in another language reported failures in lines the script did not read. The coder now names the changed file of such a clause (`no test`) and marks a test nobody saw fail (`after`), and a `TDD: none (shape)` task is skipped once its `Verify` passed. The script checks what it can, `final-reviewer` reads the rest for the skipped tasks.

Rejected: a red log for every test - the coder loses the choice of order. Rejected: skipping `UI:` and `Hard:` tasks too - their reviews find what no test shows.

Consequences: `no test` and `after` are the coder's word, checked once, at the end of the build, by `final-reviewer`: a wrong one costs a later fix, no longer a fix round in its task.
