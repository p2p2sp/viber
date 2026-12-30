# Podziały według czytelnika (faza P2)

Faza P2 zmiany podzielonej na trzy fazy: P1 jest zbudowana, P3 czeka. Ten spec obejmuje tylko P2.

## Goal

Trzy prompty pluginu `viber` niosą reguły, których ich czytelnik w danym przebiegu nie potrzebuje. Skill `intent` ładuje reguły `## Parts` i `## Next phase` przy każdym wywołaniu, choć każda działa tylko pod swoim warunkiem; agent `plan-mapper` dostaje reguły obu trybów (`code` i `tests`), choć jeden przebieg używa jednego; plik referencyjny `qa-format.md` opisuje sekcję `## Automation`, której jego czytelnik (`qa-writer`) nigdy nie pisze. Koszt ponosi model czytający prompt (więcej tokenów, wolniejsze rozumowanie) i użytkownik pluginu.

## Requirements

- R1: Zachowanie agentów i skilli się nie zmienia: słowa zmieniają się tylko w miejscach, które wymieniają R2 i R3 (linie-wskaźniki w ciele skilla `intent`), R4 i R5 (nagłówek H1 i zdania otwierające nowych plików skilla `intent`), R6 i R7 (nagłówki H1 nowych plików planera), R9 i R10 (dwa zdania agenta `plan-mapper`), R11 (linia wysyłki skilla `planner`) oraz R12, R13 i R14 (`qa-format.md`). Cały pozostały tekst jest przenoszony lub zostaje bez zmiany brzmienia.
- R2: W skillu `intent` nagłówek `## Parts` zostaje na swoim miejscu w ciele skilla, a pod nim stoi dokładnie jedna linia: "More than 10 required behaviours settled (edge cases count) and no outcome path given: before stating the understanding, read `${CLAUDE_SKILL_DIR}/references/parts.md` whole and follow it. 10 or fewer: no question about parts." [CHANGED - was: sekcja `## Parts`, między `## Done` a `## Confirmation`, ma akapit "More than 10 required behaviours settled (edge cases count) and no outcome path given: before stating the understanding, propose in one more round a split into parts, each of at most 10 behaviours. 10 or fewer: no question about parts." i pięć punktów, od "A part is a vertical slice" do "With parts, the shared understanding lists each part"]
- R3: W skillu `intent` nagłówek `## Next phase` zostaje na swoim miejscu w ciele skilla, a pod nim stoi dokładnie jedna linia: "Invoked with the path of an `outcome.md`: before the first round, read `${CLAUDE_SKILL_DIR}/references/next-phase.md` whole and follow it." [CHANGED - was: sekcja `## Next phase`, między `## Done` a `## Confirmation`, ma akapit "Invoked with the path of an `outcome.md`: read it before the first round. Its `## Phases` section is a split already settled." i cztery punkty, od "The current phase is the first" do "A `prototype.html` beside the outcome"]
- R4: W referencjach skilla `intent` istnieje nowy plik `parts.md`: nagłówek `# Parts`, zdanie "Propose in one more round a split into parts, each of at most 10 behaviours.", potem pięć punktów dotychczasowej sekcji `## Parts` (R2) bez zmiany brzmienia.
- R5: W referencjach skilla `intent` istnieje nowy plik `next-phase.md`: nagłówek `# Next phase`, zdania "Read the `outcome.md` before the first round. Its `## Phases` section is a split already settled.", potem cztery punkty dotychczasowej sekcji `## Next phase` (R3) bez zmiany brzmienia.
- R6: W referencjach skilla `planner` istnieje nowy plik `lens-code.md`: nagłówek `# Code map`, potem cała treść sekcji `## lens: code` agenta `plan-mapper` bez zmiany brzmienia (akapit wstępny, blok formatu wpisu, wszystkie punkty, w tym reguła "Never a path under a git-ignored directory").
- R7: W referencjach skilla `planner` istnieje nowy plik `lens-tests.md`: nagłówek `# Tests map`, potem cała treść sekcji `## lens: tests` agenta `plan-mapper` bez zmiany brzmienia.
- R8: W agencie `plan-mapper` zostają tylko: frontmatter, nagłówek, wstęp, zdanie o czytelniku mapy i linia zwrotu "When the map is written, stop: return exactly `MAP: <the path written>`.", która nie zmienia brzmienia. [CHANGED - was: agent ma poza nimi sekcje `## lens: code` i `## lens: tests`]
- R9: Pierwsze dwa zdania wstępu agenta `plan-mapper` brzmią: "Index where the change of the `spec:` file lands in this repository, by the rules of the `lens:` file. Read that file and the spec whole first."; dalsza część wstępu ("Read, Grep, Glob and Write are your only tools: write the map to `map:`, or, when a plan-mode notice names a plan file as yours, there instead, and no other file.") zostaje bez zmian. [CHANGED - was: "Index where the change of the `spec:` file lands in this repository, through the one `lens:` given. Read the spec whole first."]
- R10: Zdanie o czytelniku mapy w agencie `plan-mapper` brzmi: "The reader of the map opens none of the files it names: one entry per line, no code, no prose, nothing but the lines the `lens:` file asks for." [CHANGED - was: "The reader of the map opens none of the files it names: one entry per line, no code, no prose, nothing but the lines below."]
- R11: Linia wysyłki w kroku "1. Map" skilla `planner` podaje `lens: ${CLAUDE_SKILL_DIR}/references/lens-code.md` i `lens: ${CLAUDE_SKILL_DIR}/references/lens-tests.md`; reszta linii (`spec:`, `map:`, zwrot `MAP: <path>`, punkt o `viber:adr`) zostaje bez zmian. [CHANGED - was: skill wysyła mappera dwa razy z liniami `lens: code` i `lens: tests`]
- R12: Sekcja `## Automation` znika z `qa-format.md` w całości: nagłówek, akapit "Written by the e2e run alone, never when the handoff is created ...", blok kodu z liniami `- QA-<nn>: file <repo-relative spec path>` i `- QA-<nn>: blocked - <reason ...>` oraz akapit o znaczeniu `file` i `blocked` i o ponownym przebiegu. [REMOVES - reason: `qa-format.md` opisuje sekcję `## Automation`, której jego czytelnik (`qa-writer`) nigdy nie pisze]
- R13: Sekcja `## Never write these` w `qa-format.md` ma trzeci, ostatni punkt: "- A `## Automation` section in the handoff, ever: the e2e run adds it." [CHANGED - was: sekcja ma dwa punkty]
- R14: Z akapitu pod szablonem handoffu w `qa-format.md` znikają słowa " and no automation line"; zdanie kończy się na "gets no scenario entry." [CHANGED - was: akapit kończy się słowami "and an ID under `## Not automatable` gets no scenario entry and no automation line."]

## Out of scope

- Główny `CLAUDE.md` (w tym słowa "lens `code`, `tests`" i zdanie "The handoff grammar the script reads is ...", które wskazuje `qa-format.md`), `CLAUDE.md` w katalogach `viber/` i `tests/`, `docs/` i `.claude/rules/`: czekają na osobną zmianę po trzech fazach.
- Fazy P1 (zbudowana) i P3.
- Naprawa pięciu czerwonych testów z Constraints: build ich nie naprawia (D7).

## Must not change

- Reszta ciała skilla `intent`, w tym frontmatter, `## Rounds` (ze słowami "the split round too") i `## Confirmation` (z akapitem "With parts, show ...").
- Skrypty planera polegające na regułach mappera (`plan-run.ts`: limity 60, 20 i 8, wpisy `conflict | ...`, znacznik `| read`; `plan-check.ts`: `checkMap`, pomijanie `none` i `conflict`, `+<path>`, `<glob> (<n> files)`) oraz prompty `plan-writer.md`, `plan-template.md` i `plan-reviewer.md`, które czytają mapy. Reguły mappera nie zmieniają brzmienia (R6, R7), więc te zależności pozostają prawdziwe.
- Przebieg e2e (`e2e.sh`, `e2e-run.ts`) tworzy i czyta `## Automation` własną logiką, a `qa-writer` nadal nie pisze tej sekcji.

## Decisions

- D1: Nagłówki `## Parts` i `## Next phase` zostają w ciele skilla `intent` (R2, R3). Odrzucone: linie bez nagłówków (linia Next phase pod zdaniem o `ExitPlanMode`, linia Parts na końcu `## Done`). Powód: najmniejsza zmiana układu, warunek pozostaje tam, gdzie stał.
- D2: Zdanie o czytelniku mapy zostaje w agencie `plan-mapper`, raz (R10). Odrzucone: przeniesienie go na początek obu plików z R6 i R7 w dzisiejszym brzmieniu. Powód: bez powtórzenia tego samego zdania w dwóch plikach.
- D3: Pliki z R6 i R7 nazywają się `lens-code.md` i `lens-tests.md`, a nie `map-code.md` i `map-tests.md`, jak podaje linia fazy P2 w `## Phases`. Odrzucone: nazwy z linii fazy. Powód: skrypt planera `plan-run.ts` nazywa `map-code.md` i `map-tests.md` pliki wynikowe przebiegu w `.temp/viber/<dir>/`, więc brief mappera niósłby dwie ścieżki o tej samej nazwie pliku (`lens:` i `map:`). Ta decyzja nadpisuje nazwy z linii fazy; sekcja `## Phases` zostaje przepisana dosłownie.
- D4: Każdy z czterech nowych plików (R4-R7) zaczyna się nagłówkiem H1. Odrzucone: plik bez nagłówka. Powód: istniejące pliki referencyjne pluginu zaczynają się od H1.
- D5: Nowy punkt listy never-write ma brzmienie z R13. Odrzucone: "- A `## Automation` section. The e2e run alone adds it to the handoff, never the writer of the handoff." Powód: krócej, w formie pozostałych punktów listy.
- D6: Słowa " and no automation line" znikają (R14). Odrzucone: zostawić linię bez zmian. Powód: plik nie opisuje już pojęcia linii automation, a żaden czytelnik na tych słowach nie polega.
- D7: P2 idzie mimo pięciu czerwonych testów z Constraints. Odrzucone: najpierw osobna zmiana naprawiająca pięć testów. Powód: P2 zmienia tylko markdown, którego żaden test nie czyta.

## Constraints

- Zmieniane i dodawane są tylko pliki markdown pod `viber/agents/`, `viber/skills/` i `viber/references/`. Żaden skrypt (`.ts`, `.sh`) i żaden plik pod `tests/` nie jest zmieniany.
- Zapis `${CLAUDE_SKILL_DIR}/references/<plik>` w ciele skilla (R2, R3, R11) jest istniejącą konwencją pluginu: używają go skille `skill-designer`, `issue-create` i `ui-designer`, a skill `planner` podaje już ścieżkę w tej formie: `template: ${CLAUDE_SKILL_DIR}/references/plan-template.md`.
- Skill `intent` ma już `Read` w `allowed-tools`.
- Żaden skrypt nie parsuje słowa po `lens:`: wartość idzie ze skilla prosto do agenta, skrypty planera czytają tylko pliki map po ścieżce. Agent `lens-auditor` już dziś dostaje `lens:` jako ścieżkę pliku i czyta go w całości.
- Czytelnicy `qa-format.md`: agent `qa-writer` (bierze szablony, reguły ID i listę never-write) oraz komentarz w `e2e.ts`. Fakty sekcji `## Automation` (formaty linii, jedna linia na ID, znaczenie `file` i `blocked`, reguła ponownego przebiegu) stoją też w nagłówku `e2e.ts` i w `e2e-run.ts`, które je wykonują. Fakt "sekcję pisze tylko przebieg e2e, nigdy przy tworzeniu handoffu" stoi dziś tylko w `qa-format.md`; po zmianie niesie go punkt z R13.
- Przed zmianą pełny zestaw testów daje 315 testów, 310 zielonych i 5 czerwonych: cztery w `pr-facts.test.ts` (błąd `EPERM` przy tworzeniu symlinku i trzy następcze `TypeError` w pomocniku testu) i jeden w `branching.test.ts` skilla `setup` (porównanie ścieżki z ukośnikami w obu kierunkach). To błędy środowiska Windows, sprzed zmiany. Po zmianie zestaw daje ten sam wynik: 310 zielonych, te same 5 czerwonych.

## Tests

Żaden test nie czyta ciała skilla `intent`, agenta `plan-mapper`, ciała skilla `planner` ani `qa-format.md` i żaden nie wylicza plików `references/`: zmiana nie ma logiki do pokrycia testem. Sprawdzenie: odczyt zmienionych i nowych plików (tekst przeniesiony bez zmiany brzmienia, linie z R2, R3, R8-R11, R13 i R14 dosłownie) oraz pełny zestaw `node --test "tests/**/*.test.ts"` z katalogu głównego, z wynikiem podanym w Constraints.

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
