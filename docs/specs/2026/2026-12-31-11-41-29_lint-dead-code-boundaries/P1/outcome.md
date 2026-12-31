# Outcome: 2026-12-31-11-41-29_lint-dead-code-boundaries/P1

Phases: docs/specs/2026/2026-12-31-11-41-29_lint-dead-code-boundaries/phases.md

## Summary

Delivered: T1: kod TypeScript repo można sprawdzić poleceniem `npx biome lint --error-on-warnings`, a CI ma krok, który pada przy błędzie i ostrzeżeniu. T2: lint odrzuca importy łamiące trzy zapisane granice (rdzenie w `scripts/lib` wobec `adapters/`, względne importy w szablonach, importy z `viber/` w `.claude/checks`). T3: `npx knip` wykrywa nieużywane eksporty i pliki, a CI ma krok, który pada przy każdym trafieniu.
Not delivered: none
Spec drift: none
Next: nieusunięte znalezisko `important` w `viber/agents/guardrails.md:24`: poprawka `ci-order` może pozwolić zmergować pull request bez uruchomienia ciężkich testów, bo pominięty wymagany check liczy się jako udany. Proponowana poprawka powinna też wymagać, żeby każdy szybki job z `needs:` był wymaganym checkiem tam, gdzie jest nim ciężki job. Ten tekst to niezacommitowana zmiana innej sesji, poza zakresem tego runu, więc musi go poprawić tamta sesja.

## Stages

- T1 - Biome sprawdza cały kod TypeScript repo, a CI pada przy błędzie i ostrzeżeniu: done
- T2 - Lint odrzuca importy łamiące zapisane granice: done
- T3 - knip wykrywa nieużywane eksporty i pliki, a CI pada przy każdym trafieniu: done

## Notes

- code review | not fixed, nit:
  - nit | viber/agents/guardrails.md:12 | The opening list of what the agent reads (manifests, tool configurations, project scripts, CI workflows, root `CLAUDE.md`) leaves out the test setup, which `ci-order` on line 24 orders it to read. An agent that keeps to the list misses heavy tests the workflow does not show. Fix: add the test setup to the list on line 12.
    Failure: a workflow step runs only `dotnet test` and Testcontainers is started from a fixture in the test code. An agent that reads only the listed files sees no heavy test and reports no `ci-order` gap.
  - nit | viber/skills/setup/SKILL.md:92 | Setup can close with "The audit found missing guards. To add them, run:" when no guard is missing and the only gap is the order of CI. The lead line was not changed with the new `ci-order` gap; README.md:136 ("when a guard is missing, setup ends on the `/viber:intent` command") has the same wording. Fix: word both for any gap, for example "The audit found gaps. To close them, run:".
    Failure: a project with all guards whose e2e job runs beside lint gets one `GAP: ci-order` line, then a lead that announces missing guards to add.
  - nit | biome.json:31 | The `core-adapters` boundary misses two forms of import, so lint passes on code that breaks it. The glob `viber/**/scripts/lib/*.ts` covers no file in a subfolder of `lib/` other than `adapters/`, and `noRestrictedImports` does not report an inline type import. Fix: use `viber/**/scripts/lib/**/*.ts` with `!viber/**/scripts/lib/adapters/**`, and write down that inline type imports are not covered.
    Failure: tried on scratch files with this configuration: `import { a } from "../adapters/fs.ts"` in `scripts/lib/sub/x.ts` and `export type T = import("./adapters/fs.ts").A` in `scripts/lib/x.ts` both gave no error. Static, `import type`, re-export and dynamic imports directly in `lib/` were reported. No file in the repository uses either form today.
- code review | not fixed, left by the coder:
  - important | viber/agents/guardrails.md:24 | The `ci-order` fix can let a pull request merge with its heavy tests never run. It proposes `needs:` on the heavy job and forbids `always()`, but GitHub skips a job whose needed job failed, and a skipped required check counts as successful. Fix: make the proposed fix also say that every fast job named in `needs:` has to be a required status check wherever the heavy job is one.
    Failure: branch protection requires only `e2e`. After the proposed fix `lint` fails, `e2e` is skipped and the pull request is mergeable; before it, `e2e` ran and blocked on its own result. GitHub's page "Troubleshooting required status checks" says: "A job depends on a failed job: the dependent job is skipped and may not block merging. Use always() with needs for required checks that depend on other jobs."
- unfixed | viber/agents/guardrails.md:24 | The finding holds, but the ci-order text is an uncommitted edit of another session: made at 11:46:37 during this run, outside changed:, in no commit since base:. The plan also puts plugin content other than lint fixes and removed exports out of scope. Its own session has to fix it.
