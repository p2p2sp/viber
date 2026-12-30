# Outcome: Podziały według czytelnika (faza P2)

## Summary

Delivered: R1-R14. Skill `intent` czyta reguły `## Parts` i `## Next phase` z `references/parts.md` i `references/next-phase.md` tylko pod ich warunkiem (R2-R5). `plan-mapper` czyta reguły swojego trybu z pliku z linii `lens:` (`lens-code.md`, `lens-tests.md` w referencjach planera), a skill `planner` wysyła mappera ze ścieżkami tych plików (R6-R11). `qa-format.md` nie opisuje już sekcji `## Automation`, a `## Never write these` ma trzeci punkt o niej (R12-R14).
Not delivered: none
Spec drift: none
Next: pięć testów nadal czerwonych, jak przed zmianą (D7), błędy środowiska Windows, niezwiązane z tą zmianą: cztery w `tests/scripts/pr-facts.test.ts` (`EPERM` przy symlinku i trzy następcze `TypeError`) oraz jeden w `tests/skills/setup/scripts/branching.test.ts` (ukośniki w ścieżce). Pamięć zasugerowała zmianę w głównym `CLAUDE.md` ("`planner` -> two `plan-mapper` (lens `code`, `tests`)" na wskazanie ścieżki pliku `lens-code.md` lub `lens-tests.md`), czeka na osobną zmianę po trzech fazach. Faza P3 (przeredagowanie i drobne cięcia) nie jest zbudowana: `/viber:intent <outcome>`.

## Tasks

- T1 - Przenieś reguły Parts skilla intent do references/parts.md: done 71fd417
- T2 - Przenieś reguły Next phase skilla intent do next-phase.md: done 7e7cbc0
- T3 - Podaj mapperowi reguły trybu plikiem z linii lens: done 5a946ec
- T4 - Usuń sekcję Automation z qa-format.md: done 5fe7f79

## Notes

### Close

- tests | failing after 2 repair rounds:
  - Critical | tests/scripts/pr-facts.test.ts | Test | with no node on the PATH the block is today's: EPERM: operation not permitted, symlink (Windows, no symlink right) | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that writes to stderr and exits non-zero: TypeError: Cannot read properties of undefined (reading 'split') at runWithNode line 261 | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that prints a target and a number and then exits non-zero: TypeError: Cannot read properties of undefined (reading 'split') at runWithNode line 261 | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that exits 0 with an empty output: TypeError: Cannot read properties of undefined (reading 'split') at runWithNode line 261 | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/skills/setup/scripts/branching.test.ts | Test | setup asks nothing about a viber.yml that differs only by the group: path mismatch, actual "C:/Projects/viber/viber/..." vs expected "C:\\Projects\\viber/viber/..." | node --test "tests/skills/setup/scripts/branching.test.ts"
- memory | suggested for the root CLAUDE.md:
  - "`planner` -> two `plan-mapper` (lens `code`, `tests`)" -> `planner` -> two `plan-mapper` (`lens:` is the path of `skills/planner/references/lens-code.md` or `lens-tests.md`)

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

### P2 - Podziały według czytelnika
- Skill `intent`: sekcja `## Parts` przechodzi do `viber/skills/intent/references/parts.md`, w ciele zostaje linia z warunkiem i wskazaniem pliku.
- Skill `intent`: sekcja `## Next phase` przechodzi do `viber/skills/intent/references/next-phase.md`, w ciele zostaje linia z warunkiem i wskazaniem pliku.
- Agent `plan-mapper`: reguły trybów przechodzą do `viber/skills/planner/references/map-code.md` i `viber/skills/planner/references/map-tests.md`; agent czyta plik z linii `lens:` w całości przed pracą.
- Skill `planner`: linia wysyłki mappera podaje `lens: <ścieżka pliku>` zamiast `lens: code` i `lens: tests`.
- `viber/references/qa-format.md`: sekcja `## Automation` znika, w `## Never write these` dochodzi jedna linia: sekcji `## Automation` nie pisze się nigdy, dodaje ją przebieg e2e.

### P3 - Przeredagowanie i drobne cięcia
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
