# Outcome: 2026-12-31-11-41-29_lint-dead-code-boundaries/P2

Phases: docs/specs/2026/2026-12-31-11-41-29_lint-dead-code-boundaries/phases.md

## Summary

Delivered: T1 - każda poprawka `ci-order`, która dodaje `needs:`, podaje w polu `Fix:` raportu warunek: jeśli ciężki job jest wymaganym checkiem, każdy szybki job z jego `needs:` też musi nim być; lista plików czytanych przez agenta audytu obejmuje konfigurację testów; setup kończy się zdaniem `The audit found gaps. To close them, run:`, a `README.md` mówi o znalezionej luce, nie tylko o brakującym zabezpieczeniu. T2 - import adaptera z pliku `.ts` w podkatalogu `scripts/lib/` (poza `adapters/`) jest błędem lintu.
Not delivered: none
Spec drift: none
Next: nothing

## Stages

- T1 - Poprawka `ci-order` nie pozwala zmergować pull requesta bez ciężkich testów, a teksty audytu obejmują każdą lukę: done
- T2 - Granica `core-adapters` obejmuje podkatalogi `scripts/lib/`: done

## Notes

- code review | not fixed, pre_existing:
  - pre_existing | viber/agents/guardrails.md:24 | The proposed `ci-order` fix can still let a pull request merge with its heavy tests never run when a fast job has an `if:` of its own. A needed job that is skipped, not only one that failed, makes GitHub skip the heavy job too, and both skipped required checks count as passed, so the new condition ("every fast job in its `needs:` must be one too") does not help. Fix: extend the condition: a fast job named in `needs:` must not be skippable by an `if:`, or the required check is a last job with `if: always()` that fails unless every job it needs succeeded or was meant to be skipped.
    Failure: `lint` runs only `if:` TypeScript files changed, `e2e` gets `needs: [lint]`, both are required. A pull request that changes only the Dockerfile skips `lint`, so `e2e` is skipped, and it merges with no e2e run; before the fix `e2e` ran. Judged from GitHub's documented behaviour, not run.
  - pre_existing | viber/agents/guardrails.md:24 | The new required-check condition names only the fast jobs in the heavy job's `needs:`, not the jobs those need in turn. When such an upstream job (install, build) fails, the fast jobs and the heavy job are all skipped, and all count as passed. Fix: word it for every job the heavy one needs, directly or through another job.
    Failure: `install` -> `lint`, `test` -> `e2e`, with `lint`, `test` and `e2e` required as the report says. `install` fails, the three are skipped and the pull request is mergeable with nothing run. Judged from GitHub's documented behaviour, not run.
- code review | not fixed, nit:
  - nit | viber/agents/guardrails.md:13 | The list of what the agent reads now has test configurations, but still not the test code where a heavy environment is often started, while `ci-order` on line 24 orders it to "read the test setup". An agent that keeps to the list can miss heavy tests started from a fixture. Fix: write "tool and test configurations, test setup code" in the list.
    Failure: the workflow runs only `dotnet test` and Testcontainers is started in a fixture class; no configuration file shows it, so the agent can report no `ci-order` gap.
