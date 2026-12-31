### P1 - Outcome: 2026-12-31-11-41-29_lint-dead-code-boundaries/P1 (built)

### P2 - Fix what the builds left unresolved (built)

- important | viber/agents/guardrails.md:24 | The `ci-order` fix can let a pull request merge with its heavy tests never run. It proposes `needs:` on the heavy job and forbids `always()`, but GitHub skips a job whose needed job failed, and a skipped required check counts as successful. Fix: make the proposed fix also say that every fast job named in `needs:` has to be a required status check wherever the heavy job is one. Failure: branch protection requires only `e2e`. After the proposed fix `lint` fails, `e2e` is skipped and the pull request is mergeable; before it, `e2e` ran and blocked on its own result. GitHub's page "Troubleshooting required status checks" says: "A job depends on a failed job: the dependent job is skipped and may not block merging. Use always() with needs for required checks that depend on other jobs." | from P1
