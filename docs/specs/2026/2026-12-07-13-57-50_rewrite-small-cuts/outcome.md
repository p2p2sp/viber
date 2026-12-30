# Outcome: Przeredagowanie promptów i drobne cięcia powtórzeń (faza P3)

## Summary

Delivered: R1-R11, wszystkie 11 zadań zrobione i zacommitowane. Prompty `simple-reviewer`, skilla `branch` (z 11 przypiętymi frazami), `qa-format` i kroków 3-4 `simple-plan` są przeredagowane bez powtórzeń; cztery punkty `spec-implementor` scalone w jeden; opis trybów zniknął ze skilla `rules`, punkt Scope z `rules-writer`, "never fails the task" pada raz w `task-reviewer`; `implementor` rozpoznaje zwrot cząstkowy po końcu notki i mówi zakaz ponaglania raz; zdanie wstępne `testing-strategy` usunięte.
Not delivered: none
Spec drift: none
Next: pięć testów nadal czerwonych, wszystkie sprzed zmiany i z przyczyn środowiska Windows (spec je wymienia): cztery w `tests/scripts/pr-facts.test.ts` (EPERM przy symlinku, brak `/bin/sh`) i jeden w `tests/skills/setup/scripts/branching.test.ts` (ukośniki w ścieżce). Nowych czerwonych nie przybyło. Poza tym nic.

## Tasks

- T1 - Przeredaguj agenta simple-reviewer na punkty: done 1e99e8a
- T2 - Przeredaguj skill branch z zachowaniem przypiętych fraz: done 9bb6b64
- T3 - Przeredaguj prozę referencji qa-format na reguły: done 2cde14e
- T4 - Usuń powtórzenia z kroków 3-4 skilla simple-plan: done cad07ea
- T5 - Scal cztery punkty "sent like any other block" w jeden: done 5d71819
- T6 - Usuń opis trybów update i rewrite ze skilla rules: done 8fc19e0
- T7 - Powiedz granicę zapisu rules-writer raz: done b36507a
- T8 - Powiedz "never fails the task" raz w task-reviewer: done 0d181dc
- T9 - Rozpoznawaj cząstkowy zwrot w implementor po końcu notki: done c6ace9f
- T10 - Powiedz zakaz ponaglania w implementor raz: done c7d6055
- T11 - Usuń zdanie wstępne z referencji testing-strategy: done 9fba987

## Notes

### Close

- tests | failing after 2 repair rounds:
  - Critical | tests/scripts/pr-facts.test.ts | Test | with no node on the PATH the block is today's: no target, no number from the branch name, the question about the target, no message: EPERM operation not permitted, symlink (Windows symlink in runWithNode) | node --test tests/scripts/pr-facts.test.ts
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that writes to stderr and exits non-zero, as one older than 22.18 does on a .ts file, gives the same block with no message: TypeError reading 'split' of undefined at runWithNode line 261 | node --test tests/scripts/pr-facts.test.ts
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that prints a target and a number and then exits non-zero is a failed node part: the same block: TypeError reading 'split' of undefined at runWithNode line 261 | node --test tests/scripts/pr-facts.test.ts
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that exits 0 with an empty output gives the same block with no message: TypeError reading 'split' of undefined at runWithNode line 261 | node --test tests/scripts/pr-facts.test.ts
  - Critical | tests/skills/setup/scripts/branching.test.ts | Test | setup asks nothing about a viber.yml that differs from the template only by the group, and asks reset or keep in its place of today for any other difference: expected path "C:\\Projects\\viber/viber/..." but got "C:/Projects/viber/viber/..." (Windows path separator) | node --test tests/skills/setup/scripts/branching.test.ts

## Phases

Fakty wspólne faz:
- Każda reguła zachowuje warunek, zakres i wyjście awaryjne; zachowanie agentów się nie zmienia.
- Metoda: usuwanie powtórzeń i narracji o czytelnikach oraz przenoszenie zdań bez zmiany brzmienia; zmiana słów tylko tam, gdzie faza ją wymienia.
- Zmieniane są tylko pliki pod `viber/agents/`, `viber/skills/` i `viber/references/`. Skrypty i testy bez zmian.
- Główny `CLAUDE.md`, `viber/CLAUDE.md`, `tests/CLAUDE.md`, `docs/` i `.claude/rules/` czekają na osobną zmianę po trzech fazach.
- Bez zmian zostają: akapit o mockupie w `task-coder.md` i `simple-coder.md`, blok `## Questions` w skillu `planner`, `viber/skills/ui-designer/SKILL.md`.
- Referencje i szablony pojedynczych skilli są poza wszystkimi fazami.

### P1 - Pamięć i test-run (built)
- `viber/references/test-run.md` skrócony: bez narracji o czytelnikach, bez powtórzeń, zdania opisowe w trybie rozkazującym, bez podziału pliku.
- `viber/references/claude-md-nodes.md`: bez zdania wstępnego, z nową sekcją `## Couplings`.
- `viber/references/claude-md-root.md`: bez zdania wstępnego i bez zdania powtarzającego sekcję Never; `## Setup prompt` zostaje.
- Nowy plik `viber/references/memory-root.md` z regułami `mode: root` i `root: verify`.
- `viber/agents/memory-editor.md`: jedna linia-wskaźnik zamiast reguł roota, z sekcji Couplings zostają dwie linie, bez powtórzeń wewnętrznych.
- `viber/agents/memory-writer.md`: punkt o couplingu skrócony do wskazania na sekcję Couplings.

### P2 - Podziały według czytelnika (built)
- Skill `intent`: sekcja `## Parts` przechodzi do `viber/skills/intent/references/parts.md`, w ciele zostaje linia z warunkiem i wskazaniem pliku.
- Skill `intent`: sekcja `## Next phase` przechodzi do `viber/skills/intent/references/next-phase.md`, w ciele zostaje linia z warunkiem i wskazaniem pliku.
- Agent `plan-mapper`: reguły trybów przechodzą do `viber/skills/planner/references/map-code.md` i `viber/skills/planner/references/map-tests.md`; agent czyta plik z linii `lens:` w całości przed pracą.
- Skill `planner`: linia wysyłki mappera podaje `lens: <ścieżka pliku>` zamiast `lens: code` i `lens: tests`.
- `viber/references/qa-format.md`: sekcja `## Automation` znika, w `## Never write these` dochodzi jedna linia: sekcji `## Automation` nie pisze się nigdy, dodaje ją przebieg e2e.

### P3 - Przeredagowanie i drobne cięcia (built)
- `viber/agents/simple-reviewer.md` przeredagowany: opis na rozkaz, proza na punkty, zdania mówiące to samo scalone.
- `viber/skills/branch/SKILL.md` przeredagowany tak samo, z zachowaniem 11 fragmentów tekstu przypiętych przez `tests/skills/branch/scripts/branch.test.ts`.
- Proza w `viber/references/qa-format.md` przeredagowana na reguły.
- Kroki 3-4 `viber/skills/simple-plan/SKILL.md` przeredagowane bez powtórzeń.
- Cztery punkty `viber/skills/spec-implementor/SKILL.md` kończące się "it is sent like any other block" scalone w jeden.
- `viber/skills/rules/SKILL.md`: znika opis trybów `update` i `rewrite`.
- `viber/agents/rules-writer.md`: granica zapisu pod `.claude/rules/viber/` powiedziana raz.
- `viber/agents/task-reviewer.md`: "never fails the task" powiedziane raz.
- `viber/skills/implementor/SKILL.md`: skrócony cytat notki harnessu i zakaz ponaglania powiedziany raz.
- `viber/references/testing-strategy.md`: znika zdanie wstępne.
