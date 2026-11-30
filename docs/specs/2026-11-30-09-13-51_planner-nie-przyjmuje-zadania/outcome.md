# Outcome: 2026-11-30-09-13-51_planner-nie-przyjmuje-zadania

## Summary

Delivered: planner odrzuca linią `FIX: T<n>: ...` zadanie, którego wpis `Files` tworzy rekord decyzji pod `docs/adr/`, a `checkMap` pomija taki wpis mapy, więc writer nie zakleszcza się między regułami. `plan-mapper` nie pisze `+docs/adr/...`, tylko `none | the planner's adr agent writes the record | R<n>`. Nagłówek `Contract:` w `plan.ts` opisuje regułę i wyjątek. Zmiany objęły też `plan-writer`, `plan-reviewer` i `plan-run.ts`. Modyfikacja istniejącego pliku pod `docs/adr/` (np. README) nadal przechodzi.
Not delivered: none
Spec drift: "`checkPlan` odrzuca ... każdy wpis `Files` rodzaju `create` pod `docs/adr/`" - build odrzuca tylko `docs/adr/<name>` pliku odłożonego przez agenta adr w `<work>/adr` oraz, gdy cokolwiek odłożono, nowy `docs/adr/<cyfry>-<slug>.md`. Gdy nic nie odłożono, zadanie tworzy rekord, a mapper mapuje go jako `+docs/adr/<14 cyfr>-<slug>.md`. "Bez zmian: ... `plan.sh land`" - dodatkowo zmieniono `plan-run.ts`, `plan-writer` i `plan-reviewer`: reviewer uznaje linię `ADR:` planu za dostarczenie R, a writer usuwa wpis i zostawia R w `Covers`. Porównanie ścieżek traktuje `\` jak `/`, zwija powtórzone `/` i ignoruje wielkość liter.
Next: nity 7, 8 i 9 z przeglądu nie zostały poprawione (nagłówek testu nadal brzmi "The Seam rule"). Wynik pełnego przebiegu testów nie wynika z podanych plików, więc trzeba go sprawdzić: `node --test "tests/**/*.test.ts"`.
 
## Stages

- T1 - Planner nie przyjmuje zadania tworzącego rekord pod docs/adr/, a mapper takiego wpisu nie pisze: done
