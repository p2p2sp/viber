# Przeredagowanie i drobne cięcia (faza P3)

Trzecia i ostatnia faza podziału: przeredagowanie promptów i drobne cięcia powtórzeń.

## Goal

Prompty agentów, skilli i referencji wtyczki viber zawierają powtórzenia, prozę opisową i zdania mówiące to samo dwa razy. Płaci za to model, który je czyta (agent albo skill): więcej tokenów, wolniejsze rozumowanie i wyższy koszt dla użytkownika. Główna reguła projektu (`main` pod `.claude/rules/`) wymaga instrukcji zwięzłych i celowanych. Fazy P1 i P2 są zbudowane; ta faza obejmuje tylko R1-R11.

## Requirements

- R1: Agent `simple-reviewer` jest przeredagowany: zdania opisowe w trybie rozkazującym, proza na punkty, zdania mówiące to samo scalone w jedno. Dotyczy to zwłaszcza części wstępnej, dziś jednego akapitu, który miesza zakres czytania, wyjątek `Mockup:`, brak historii rozmowy i zakaz edycji planu.
- R2: Skill `branch` jest przeredagowany tak samo jak w R1. Zostaje dosłownie każdy z 11 fragmentów tekstu przypiętych przez test skryptu skilla `branch`: `AskUserQuestion`, `ask: type`, `first 4`, `free text`, `file order`, `ask: text`, `in prose`, `what the branch is for`, `again`, `no slug came out of the text`, `another text`.
- R3: Proza we wspólnej referencji formatu QA (`qa-format`; akapity pod blokami szablonów i akapity wstępne sekcji) jest przeredagowana na reguły: punkty w trybie rozkazującym.
- R4: Kroki 3-4 skilla `simple-plan` są przeredagowane bez powtórzeń: „Dispatch no second review” pada raz, „go to step 4” nie powtarza się, a przypadek bez linii `VERDICT:` lub nieudanej wysyłki opisuje jeden krok. Linie `plan:`, `report:`, `VERDICT: PASS | FAIL`, `REVIEW:` i katalog `.temp/viber/<session-id>/simple-plan/` zostają bez zmian.
- R5: Cztery punkty skilla `spec-implementor` kończące się „it is sent like any other block” (blok `memory` z `take off: <n> bytes`, blok `rules` z `take off: <n> bytes`, linia `rules notes: <path>` bloku `rules`, linia `out: <dir>` bloku `qa`) są scalone w jeden punkt.
- R6: W skillu `rules` nie ma zdania „`update` verifies, compresses and completes the rules of each target; `rewrite` deletes the rules assigned to each target and writes them from zero.”; zostaje zdanie „`update` or `rewrite` is the mode.” (D1, D6). [REMOVES - reason: skill nie działa według tego opisu: tryb przekazuje tylko do skryptu (`prepare <id> <mode>`), a co robi tryb, wie `rules-editor` z briefu; opis to proza bez instrukcji dla czytelnika skilla]
- R7: W agencie `rules-writer` nie ma punktu Scope „Never write a rule outside `.claude/rules/viber/`: those rules are the user's.”; punkt „Write only files under `.claude/rules/viber/` and the `rules notes:` file. A script leaves out every other path.” zostaje bez zmian (D2). [REMOVES - reason: granica zapisu pod `.claude/rules/viber/` jest powiedziana raz]
- R8: W agencie `task-reviewer` zdanie „never fails the task” pada raz: zostaje w punkcie `Minor` sekcji Proof („It never fails the task.”), a w punkcie Verify sekcji Checks znika ogon po „go on with the other checks”, czyli „that line never fails the task, and the `Critical` lines alone decide the verdict” (D3). [REMOVES - reason: wynika on z definicji `Critical` i `Minor`]
- R9: Sekcja Returns skilla `implementor` uznaje zwrot za cząstkowy, gdy notka harnessu w powiadomieniu o zakończeniu kończy się zdaniem „the result below may be interim” (D4). [CHANGED - was: zwrot cząstkowy rozpoznawany po całej notce cytowanej dosłownie („This agent stopped with background work of its own still running. ... the result below may be interim.”)]
- R10: W skillu `implementor` nie ma zdania „The wait has no time limit.”; zostaje „Never time out, nudge or message a waiting agent, and never dispatch it again.” (D5). [REMOVES - reason: zakaz ponaglania powiedziany raz]
- R11: We wspólnej referencji strategii testów (`testing-strategy`) nie ma zdania wstępnego pod nagłówkiem („Which tests a change earns and at which layer. Unit tests carry the logic; each layer above only fills what the layers below cannot show.”) (D7). [REMOVES - reason: powtarza sekcję Layers: Unit to „the base and the most numerous: every decision in the logic is proven here”, Composite to „only for what no unit test shows”, Integration to „the fewest”; pierwsza połowa zdania opisuje plik i nie jest regułą]

## Out of scope

- `description` we frontmatterze i sekcja Ask skilla `rules` (D1).
- Główny `CLAUDE.md`, `CLAUDE.md` wtyczki, `CLAUDE.md` testów, `docs/` i `.claude/rules/`: czekają na osobną zmianę po trzech fazach.
- Skrypty i testy.

## Must not change

- Skille `simple-implementor` i `spec-implementor` zachowują pełny cytat notki harnessu bez zmian (D4).
- Każda reguła zachowuje warunek, zakres i wyjście awaryjne. Zachowanie agentów i skilli się nie zmienia.
- Każdy tekst, który plik dzieli z innym plikiem według głównego `CLAUDE.md` (etykiety, linie zwrotne, nazwy plików i katalogów), zostaje dosłownie.

## Decisions

- D1: Ze skilla `rules` znika tylko zdanie opisujące tryby (R6). Odrzucona opcja: skrócić też `description`, bo dotknęłoby tekstu ładowanego do każdej sesji, poza zakresem tego punktu.
- D2: W `rules-writer` znika punkt Scope „Never write a rule outside...” (R7). Odrzucona opcja: usunąć punkt „Write only files under...” i dopisać `rules notes:` do pierwszego.
- D3: „never fails the task” zostaje w punkcie `Minor`, znika z Verify (R8). Odrzucone opcje: zostawić „the `Critical` lines alone decide the verdict” w Verify, albo zostawić zdanie w Verify i usunąć je z `Minor`.
- D4: Skrócony cytat notki harnessu tylko w skillu `implementor` (R9). Odrzucone opcje: to samo skrócenie także w `simple-implementor` i `spec-implementor`, albo pełny cytat bez skracania.
- D5: Znika „The wait has no time limit.” (R10). Odrzucona opcja: zostawić to zdanie i usunąć „time out” z drugiego zdania.
- D6: Powód usunięcia opisu trybów ze skilla `rules` jest ten z R6. Odrzucona opcja: powód „powtarza `description`”.
- D7: Powód usunięcia zdania wstępnego strategii testów jest ten z R11. Odrzucona opcja: powód „narracja o czytelniku”.

## Constraints

- Metoda: usuwanie powtórzeń i narracji o czytelnikach oraz przenoszenie zdań bez zmiany brzmienia. Słowa zmieniają się tylko tam, gdzie R1-R11 to wymieniają.
- Zmieniane są tylko pliki pod `viber/agents/`, `viber/skills/` i `viber/references/`.
- Pliki tekstowe nie zawierają półpauzy ani pauzy (en dash, em dash).

## Tests

`node --test "tests/**/*.test.ts"` z katalogu głównego repozytorium. Jedynym testem przypinającym tekst tych plików jest test skryptu skilla `branch` (R2); żaden test nie przypina tekstu plików z R1 i R3-R11. Przed zmianą pięć testów jest czerwonych z przyczyn środowiska Windows, niezwiązanych z tą zmianą: cztery w teście skryptu `pr-facts` i jeden w teście skryptu `branching` skilla `setup`. Nie mogą przybyć nowe czerwone.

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
