Invoke the viber:spec-implementor skill to implement this plan.

# Przeredagowanie promptów i drobne cięcia powtórzeń (faza P3)

Spec: docs/_specs/2026-12-07-13-57-50_rewrite-small-cuts/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/validated-tumbling-allen-of-72fd5bc0-f2ba-4013-a0c7-f55e8a0bf91d.md

## Order

- Wave 1: T1, T2, T3, T4, T5, T6, T7, T8, T9, T11
- Wave 2: T10

## Tasks

### T1 - Przeredaguj agenta simple-reviewer na punkty
Delivers: Agent `simple-reviewer` czyta się jako reguły w trybie rozkazującym bez zdań powtórzonych, a zachowuje się tak samo.
Covers: R1
Files: viber/agents/simple-reviewer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Akapit wstępny `simple-reviewer.md` jest rozbity na punkty w trybie rozkazującym według R1 (zakres czytania, wyjątek `Mockup:`, brak historii rozmowy, zakaz edycji planu), zdania mówiące to samo są scalone w jedno, a każda reguła zachowuje warunek, zakres i wyjście awaryjne.
- Linie `plan:`, `report:`, `VERDICT: PASS | FAIL`, `REVIEW:`, `Mockup:` i katalog `.temp/viber/<session-id>/simple-plan/` zostają w pliku dosłownie, a plik nie zawiera półpauzy ani pauzy.
Verify: grep -c "VERDICT: PASS | FAIL" viber/agents/simple-reviewer.md => co najmniej 1

### T2 - Przeredaguj skill branch z zachowaniem przypiętych fraz
Delivers: Skill `branch` czyta się jako reguły w trybie rozkazującym bez powtórzeń, a test skryptu skilla `branch` przechodzi jak przed zmianą.
Covers: R2
Files: viber/skills/branch/SKILL.md, tests/skills/branch/scripts/branch.test.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: integration
Seam: viber/skills/branch/SKILL.md (tekst czytany przez test) | tests/skills/branch/scripts/branch.test.ts
Model: haiku
DoD:
- `viber/skills/branch/SKILL.md` jest przeredagowany jak w R1: opis na rozkaz, proza na punkty, zdania mówiące to samo scalone, każda reguła z warunkiem, zakresem i wyjściem awaryjnym, bez półpauzy i pauzy.
- Każdy z 11 fragmentów wymienionych w R2 zostaje w pliku dosłownie, a `tests/skills/branch/scripts/branch.test.ts`, uruchomiony bez żadnej zmiany w nim (testy są poza zakresem), przechodzi.
Verify: node --test tests/skills/branch/scripts/branch.test.ts => wszystkie testy PASS

### T3 - Przeredaguj prozę referencji qa-format na reguły
Delivers: Akapity pod blokami szablonów i akapity wstępne sekcji `qa-format` są regułami w punktach w trybie rozkazującym.
Covers: R3
Files: viber/references/qa-format.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Akapity pod blokami szablonów i akapity wstępne sekcji `viber/references/qa-format.md` są punktami w trybie rozkazującym według R3; bloki szablonów, nagłówki sekcji i etykiety czytane przez `qa-writer` i `e2e.ts` zostają dosłownie, a plik nie zawiera półpauzy ani pauzy.
Verify: grep -cP "[\x{2013}\x{2014}]" viber/references/qa-format.md => 0

### T4 - Usuń powtórzenia z kroków 3-4 skilla simple-plan
Delivers: Kroki 3-4 skilla `simple-plan` mówią każdą regułę raz, a przypadek bez linii `VERDICT:` lub nieudanej wysyłki opisuje jeden krok.
Covers: R4
Files: viber/skills/simple-plan/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- W `viber/skills/simple-plan/SKILL.md` zdanie „Dispatch no second review” pada raz, „go to step 4” nie powtarza się, a przypadek bez linii `VERDICT:` lub nieudanej wysyłki opisuje jeden krok (R4).
- Linie i katalog wymienione w R4 zostają dosłownie, a plik nie zawiera półpauzy ani pauzy.
Verify: grep -c "Dispatch no second review" viber/skills/simple-plan/SKILL.md => 1

### T5 - Scal cztery punkty "sent like any other block" w jeden
Delivers: Skill `spec-implementor` mówi raz, że blok z dodatkową linią wysyła się jak każdy inny.
Covers: R5
Files: viber/skills/spec-implementor/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Cztery punkty z R5 są w `viber/skills/spec-implementor/SKILL.md` jednym punktem, który nadal wymienia blok `memory` z `take off: <n> bytes`, blok `rules` z `take off: <n> bytes`, linię `rules notes: <path>` bloku `rules` i linię `out: <dir>` bloku `qa`.
- Pełny cytat notki harnessu w pliku zostaje bez zmian, a plik nie zawiera półpauzy ani pauzy.
Verify: grep -c "it is sent like any other block" viber/skills/spec-implementor/SKILL.md => 1

### T6 - Usuń opis trybów update i rewrite ze skilla rules
Delivers: Skill `rules` nie opisuje już, co robią tryby, a nadal mówi, że tryb to `update` albo `rewrite`.
Covers: R6, D1, D6
Files: viber/skills/rules/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Zdanie usuwane przez R6 nie występuje w `viber/skills/rules/SKILL.md`, zdanie „`update` or `rewrite` is the mode.” zostaje, a `description` we frontmatterze i sekcja Ask są bez zmian.
Verify: grep -c "writes them from zero" viber/skills/rules/SKILL.md => 0

### T7 - Powiedz granicę zapisu rules-writer raz
Delivers: Agent `rules-writer` podaje granicę zapisu pod `.claude/rules/viber/` w jednym punkcie Scope.
Covers: R7, D2
Files: viber/agents/rules-writer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Punkt Scope usuwany przez R7 nie występuje w `viber/agents/rules-writer.md`, a punkt „Write only files under `.claude/rules/viber/` and the `rules notes:` file. A script leaves out every other path.” zostaje bez zmian.
Verify: grep -c "Never write a rule outside" viber/agents/rules-writer.md => 0

### T8 - Powiedz "never fails the task" raz w task-reviewer
Delivers: Agent `task-reviewer` mówi, że linia `Minor` nie oblewa zadania, tylko w punkcie `Minor` sekcji Proof.
Covers: R8, D3
Files: viber/agents/task-reviewer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Punkt Verify sekcji Checks w `viber/agents/task-reviewer.md` kończy się na „go on with the other checks” bez ogona wymienionego w R8, a „It never fails the task.” w punkcie `Minor` sekcji Proof zostaje bez zmian.
Verify: grep -c "never fails the task" viber/agents/task-reviewer.md => 1

### T9 - Rozpoznawaj cząstkowy zwrot w implementor po końcu notki
Delivers: Sekcja Returns skilla `implementor` uznaje zwrot za cząstkowy po notce harnessu kończącej się zdaniem z R9.
Covers: R9, D4
Files: viber/skills/implementor/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Sekcja Returns `viber/skills/implementor/SKILL.md` rozpoznaje zwrot cząstkowy według R9 zamiast pełnego cytatu notki, a warunek i dalsze postępowanie z takim zwrotem zostają bez zmian.
Verify: grep -c "This agent stopped with background work" viber/skills/implementor/SKILL.md => 0

### T10 - Powiedz zakaz ponaglania w implementor raz
Delivers: Skill `implementor` zakazuje ponaglania czekającego agenta jednym zdaniem.
Covers: R10, D5
Files: viber/skills/implementor/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Zdanie „The wait has no time limit.” nie występuje w `viber/skills/implementor/SKILL.md`, a „Never time out, nudge or message a waiting agent, and never dispatch it again.” zostaje bez zmian.
Verify: grep -c "The wait has no time limit." viber/skills/implementor/SKILL.md => 0

### T11 - Usuń zdanie wstępne z referencji testing-strategy
Delivers: Referencja `testing-strategy` zaczyna się od reguł, bez zdania wstępnego pod nagłówkiem.
Covers: R11, D7
Files: viber/references/testing-strategy.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Zdanie wstępne usuwane przez R11 nie występuje w `viber/references/testing-strategy.md`, a sekcja Layers zostaje bez zmian.
Verify: grep -c "Which tests a change earns" viber/references/testing-strategy.md => 0
