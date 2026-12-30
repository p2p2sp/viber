# Zwięzłe instrukcje pamięci i uruchamiania testów

Faza P1: cięcia powtórzeń i narracji o czytelnikach oraz przeniesienia zdań w plikach pamięci i uruchamiania testów, bez zmiany zachowania agentów.

## Goal

Instrukcje pluginu Viber (pliki agentów i wspólne referencje) mają być skrajnie krótkie i celowane: zasada projektu, zapisana w jego regułach, wymaga instrukcji skrajnie zwięzłych, bez zbędnych opisów, niepotrzebnego kontekstu i historii zmian. Audyt wszystkich 54 plików agentów, skilli i wspólnych referencji wykazał w sześciu plikach pamięci i uruchamiania testów (R2) powtórzenia, narrację o czytelnikach oraz treść ładowaną przez agentów, którzy jej nie potrzebują. Koszt ponosi użytkownik pluginu: każda linia jest ładowana przy każdym uruchomieniu agenta, który ją czyta.

## Requirements

- R1: Zmiana nie zmienia zachowania żadnego agenta: każda reguła zachowuje swój warunek, zakres (every, only, first, at most N) i wyjście awaryjne.
- R2: Poza cięciami i przeniesieniami tej zmiany, czyli wszystkimi z R4-R23, także tymi w agentach `memory-editor` (R18, R19, R20) i `memory-writer` (R22), treść sześciu plików zostaje bez zmian. Sześć plików to pięć istniejących (referencje `test-run.md`, `claude-md-nodes.md` i `claude-md-root.md`, agenci `memory-editor` i `memory-writer`) i jeden nowy (referencja `memory-root.md`).
- R3: Wyjątki od "bez zmiany brzmienia" (D1) są trzy i tylko te: (a) tryb rozkazujący z R9; (b) zmiana zwrotu z R13; (c) nowe sformułowania, dokładnie trzy: linia w agencie `memory-editor` wskazująca `<refs>/memory-root.md` (R18), skrócony punkt o couplingu w agencie `memory-writer` ze wskazaniem sekcji Couplings (R22) oraz poprawki wskazań na sekcję lub plik wymagane przez R23.
- R4: Z referencji `test-run.md` znika zdanie wymieniające czytelników pliku. Dziś brzmi: "Read by the agents that run a test or build command: `final-tester`, `task-reviewer`, `task-coder` and `simple-coder`, through the `refs:` line of their brief."
- R5: Z referencji `test-run.md` znikają komentarz arytmetyczny "The first call's 10 minutes and the 5 waits make up to 60 minutes from the start of the command." oraz zdanie objaśniające "The waits above keep the turn open.".
- R6: W referencji `test-run.md` reguła "po drugim nieodczytanym przebiegu decyduje własna reguła agenta czytającego" stoi dziś w trzech miejscach. Po zmianie każdy przypadek jest powiedziany raz: przypadek drugiego nieodczytanego przebiegu i przypadek przebiegu zatrzymanego po piątym oczekiwaniu.
- R7: W referencji `test-run.md` zakaz cięcia logu stoi dziś w trzech miejscach. Zostają dwie różne instrukcje, każda raz: nigdy `tail`, `head`, `grep` ani potok w linii polecenia oraz czytanie całego logu. Znika zdanie zbiorcze "The log is never cut: not on the command line and not when it is read.". Zdanie "The log path is the one the agent's own rule names." zostaje.
- R8: W referencji `test-run.md` to, że reguły pliku obowiązują także drugi przebieg, stoi dziś dwa razy ("a second run included" oraz "The second run follows every rule of this file, the waits included."). Po zmianie jest powiedziane raz.
- R9: W referencji `test-run.md` zdania opisujące, co robi agent ("The agent waits for it in the same turn", "The agent never ends its turn while a command it started still runs", "the agent stops every process it started"), przechodzą na tryb rozkazujący. Fakt, po którym agent rozpoznaje stan, zostaje: wywołanie, które osiągnęło limit czasu, nie jest zabijane, harness przenosi polecenie w tło i wynik to mówi.
- R10: Referencja `test-run.md` nie jest dzielona i zachowuje pięć sekcji: Start and log, Command moved to the background, Never while a command runs, Reading the result, Unread run. Powód: każdy z czterech czytelników (`final-tester`, `task-reviewer`, `task-coder`, `simple-coder`) uruchamia polecenia z limitem 600000 ms i może trafić w każdą sekcję.
- R11: W referencji `test-run.md` oba bloki poleceń Bash zostają bajt w bajt. Zostają liczby: limit 600000 ms, sprawdzenie co 5 sekund, 590 sekund, 118 obiegów, najwyżej 5 oczekiwań. Zostają trzy warunki nieodczytanego przebiegu.
- R12: Z referencji `claude-md-nodes.md` znika zdanie wstępne "The rules of the `CLAUDE.md` nodes and sections below the root: the test a fact must pass, what a node never holds and when a node exists.".
- R13: W referencji `claude-md-nodes.md` dochodzi sekcja `## Couplings` z trzema liniami, które dziś stoją w sekcji Couplings agenta `memory-editor`: definicja couplingu ("A coupling ties a name, a value or a file on one side to another on the other side: a label and its uses, a constant and its copies, a file name and the code that reads it."), ocena przez Grep po całym repozytorium ("Judge a coupling by the whole repository: Grep the entire repository, not only `target:`, for each name the coupling ties (a label, a constant, a file name). Never a generic word.") oraz definicja couplingu strzeżonego wraz ze sposobem znalezienia plików testów i zdaniem o katalogu ignorowanym przez gita ("A coupling is guarded when a file the project's test command runs would fail after a change of one side only. Find those test files by reading the project (its test command and the test files it runs). A file under a git-ignored directory is no test of the project."). Jedyna zmiana brzmienia: zwrot "not only `target:`" staje się "not only the directory you cover".
- R14: W referencji `claude-md-nodes.md` sekcje `Fact test`, `Never` i `New node` zachowują nazwy i treść (agenci wskazują je po nazwie), w tym warunek Fact testu "A coupling between files (change one, change the other) passes only when no test fails on breaking it." i pozycja Never "A coupling a test guards.".
- R15: Z referencji `claude-md-root.md` znikają zdanie wstępne "The rules of a project's root `CLAUDE.md`: the principle it follows, what it holds, what it never holds, where its commands come from and its limit." oraz zdanie sekcji Principle powtarzające sekcję Never: "Descriptions of the technology stack, of the directory structure and of standard import paths are superfluous: the code shows them, and they burden the context. Leave them out.".
- R16: W referencji `claude-md-root.md` sekcje `Principle`, `Contents`, `Never`, `Commands`, `Limit` i `Setup prompt` zachowują nazwy, a `Contents` numerację pozycji 1-5.
- R17: Nowa wspólna referencja `memory-root.md` przejmuje z agenta `memory-editor`, bez zmiany brzmienia: (1) regułę briefu `mode: root` (dziś punkt sekcji Brief zaczynający się od "`mode: root`: `repo:` has no root `CLAUDE.md`."); (2) regułę `root: verify` (dziś punkt sekcji Brief zaczynający się od "`root: verify`, with `target:` `.` only:"); (3) klauzulę o roocie z punktu `back: take off:` ("In `mode: root` the file is the root `CLAUDE.md` you create: cut it by the rules of `<refs>/claude-md-root.md`, and the rules of this bullet about nodes do not apply to it."); (4) zdanie sekcji Note o `mode: root` ("In `mode: root`, it holds `file: CLAUDE.md | <files proving it>` and one `missing: <item>` line per item left out.").
- R18: W agencie `memory-editor` w miejsce reguł przeniesionych w R17 zostaje jedna linia: brief z `mode: root` lub z `root: verify` czyta `<refs>/memory-root.md`. Zostają wyjątki dla `mode: root` w punktach otwierających (prawo zapisu głównego `CLAUDE.md`), zdanie "Never in `mode: root`" przy odczycie `claude-md-nodes.md` oraz zdanie sekcji Note o `root: verify` ("With `root: verify`, it also holds the `claude:` lines.").
- R19: W agencie `memory-editor`, w sekcji Couplings, po przeniesieniu z R13 zostają dwie linie: "A guarded coupling is cut from the existing nodes and sections of `target:` and never written." oraz "A coupling for which no such test file is found stays, or may be written.".
- R20: Z agenta `memory-editor` znikają dwa powtórzenia wewnętrzne. W punkcie `mode: update` znika ostatnie zdanie "A line with no proof is still cut (Proof).", bo sekcja Proof mówi to w zdaniu "Cut a line with no proof.". W punkcie `mode: rewrite` znika końcowe wyliczenie ": the documents named above, and the code only as a coupling no test guards", bo powtarza źródła z punktu `mode: update`, na który ten punkt już wskazuje.
- R21: W agencie `memory-editor` zdanie "A file under a git-ignored directory (`.temp/`, build output) is no part of the code." w punktach otwierających zostaje.
- R22: W agencie `memory-writer` punkt sekcji Scope zaczynający się od "Before you write a coupling" dziś powtarza definicję couplingu, Grep po całym repozytorium, definicję couplingu strzeżonego, sposób znalezienia plików testów i zdanie o katalogu ignorowanym przez gita. Po zmianie mówi tylko: coupling strzeżony (sekcja Couplings pliku `<refs>/claude-md-nodes.md`) nigdy nie jest zapisywany, a coupling, dla którego nie znaleziono takiego pliku testu, może być zapisany. Punkt sekcji What leaves o couplingu, dla którego build dodał strzegący test, zostaje bez zmian.
- R23: Każde wskazanie na sekcję lub plik w zdaniach przeniesionych i w zdaniach, które zostały (na przykład "(Couplings)", "judged as in Couplings", "by the rules of Proof", "see Nodes and sections"), po zmianie prowadzi do miejsca, w którym ta treść faktycznie stoi.
- R24: Referencje `test-run.md` i `claude-md-root.md` oraz agenci `memory-editor` i `memory-writer` mają mniej bajtów niż w HEAD.
- R25: Definicja couplingu ("a label and its uses, a constant and its copies") stoi w dokładnie jednym pliku pluginu, a żadne zdanie przeniesione do `memory-root.md` (R17) ani do sekcji `## Couplings` (R13) nie stoi już w agencie `memory-editor`.

## Out of scope

- Główny `CLAUDE.md`, pliki `CLAUDE.md` katalogów `viber` i `tests`, `docs/` i `.claude/rules/` nie są zmieniane tą zmianą: dostają osobną zmianę po trzech fazach. Skutek przyjęty przez użytkownika: zdania głównego `CLAUDE.md` o plikach `claude-md-root.md` i `claude-md-nodes.md` będą do tego czasu niepełne (nie wymienią `memory-root.md` ani sekcji Couplings). Odrzucona opcja: poprawienie tych zdań w tej zmianie.
- Akapit o mockupie w agentach `task-coder` i `simple-coder` (D5).
- Referencje i szablony pojedynczych skilli (`ui-designer`, `code-auditor`, `skill-designer` i inne) oraz plik skilla `ui-designer`. Dostają osobny audyt.
- Rozmiar ciała agenta `memory-editor` nie jest wymaganiem. Założenie niezweryfikowane i niewiążące: przebieg `memory-editor` dla podkatalogu traci około 19% ciała agenta (około 1,8 KB z 9,3 KB); to szacunek z długości linii, nie pomiar.

## Must not change

- Skill `setup` bierze z referencji `claude-md-root.md` pozycje 2 do 4 sekcji `## Contents` i wkleja dosłownie tekst sekcji `## Setup prompt`.
- Skill `memory` i jego skrypt wysyłają `viber:memory-editor` z tymi samymi liniami briefu co dziś (`mode:`, `repo:`, `target:`, `note:`, `refs:`, `specs:`, `adr:`, `root: new`, `root: verify`, `other:`) i tymi samymi liniami `back:`. Agent zwraca `STATUS: DONE`. Linia `refs:` wskazuje ten sam katalog wspólnych referencji.
- Czterej czytelnicy referencji `test-run.md` (R10) zachowują własne reguły nazw logów i własne reguły po drugim nieodczytanym przebiegu, zapisane w ich plikach agentów. Te pliki agentów nie są zmieniane.
- Agent `memory-writer` zwraca `STATUS: UPDATED | NONE` z linią `FILES:` jak dziś.

## Decisions

- D1: Metoda to wyłącznie usuwanie powtórzeń i narracji o czytelnikach oraz przenoszenie zdań między plikami bez zmiany ich brzmienia. Odrzucona opcja: pełna redakcja każdego zdania. Powód: reguły skilla `skill-designer` zabraniają przeredagowywać mitygacje modeli, a w plikach nie są one oznaczone, więc każde przepisane zdanie może zmienić zachowanie agenta.
- D2: Reguła couplingu stoi w referencji `claude-md-nodes.md`, bo obaj agenci (`memory-editor` w każdym briefie z `target:`, `memory-writer` zawsze) czytają ten plik w całości zawsze, gdy oceniają coupling; brief `mode: root` go nie czyta i couplingów nie ocenia. Odrzucona opcja: osobna wspólna referencja `claude-md-couplings.md`. Powód: dodatkowy odczyt w każdym przebiegu, a żaden czytelnik nie potrzebuje couplingów bez reszty `claude-md-nodes.md`.
- D3: Sekcja `## Setup prompt` zostaje w referencji `claude-md-root.md`. Odrzucona opcja: przeniesienie jej do pliku skilla `setup`. Powód: zysk to około 330 bajtów w przebiegu, który zdarza się raz na projekt, a skill `setup` czytałby dwa pliki zamiast jednego.
- D4: `memory-editor` zostaje jednym agentem, a reguły roota idą do referencji czytanej warunkowo. Odrzucona opcja: nowy agent `viber:memory-root` tylko do tworzenia roota. Powód: wymagałby zmiany skryptu `memory-run.ts` (osobna linia dla briefu roota), nagłówka `memory.ts`, skilla `memory` i testu `memory-run.test.ts` dla przebiegu, który zdarza się raz na projekt, gdy brakuje głównego `CLAUDE.md`.
- D5: Akapit o mockupie w agentach `task-coder` i `simple-coder` zostaje w obu plikach bez zmian. Odrzucona opcja: wspólna referencja `mockup.md`. Powód: kosztowałaby odczyt przy każdym zadaniu z mockupem.

## Constraints

- Zmiana dotyka wyłącznie plików pod `viber/agents/` i `viber/references/`. Żaden skrypt i żaden test nie jest zmieniany.
- Żaden skrypt ani test nie czyta żadnego z pięciu istniejących plików (R2) i żaden skrypt nie wymienia z nazwy pliku wspólnych referencji: skrypty przekazują agentom tylko katalog w linii `refs:`. Nowy plik wśród wspólnych referencji nie wymaga zmiany skryptu.

## Tests

Żaden test automatyczny nie obejmuje tekstu tych plików. Wymagania widać w dwóch miejscach: w zielonym przebiegu pełnego zestawu testów projektu, uruchomionego z katalogu głównego repozytorium, oraz w odczycie plików pod kątem R24 i R25.

## Phases

Fakty wspólne faz:
- Każda reguła zachowuje warunek, zakres i wyjście awaryjne; zachowanie agentów się nie zmienia.
- Metoda: usuwanie powtórzeń i narracji o czytelnikach oraz przenoszenie zdań bez zmiany brzmienia; zmiana słów tylko tam, gdzie faza ją wymienia.
- Zmieniane są tylko pliki pod `viber/agents/`, `viber/skills/` i `viber/references/`. Skrypty i testy bez zmian.
- Główny `CLAUDE.md`, `viber/CLAUDE.md`, `tests/CLAUDE.md`, `docs/` i `.claude/rules/` czekają na osobną zmianę po trzech fazach.
- Bez zmian zostają: akapit o mockupie w `task-coder.md` i `simple-coder.md`, blok `## Questions` w skillu `planner`, `viber/skills/ui-designer/SKILL.md`.
- Referencje i szablony pojedynczych skilli są poza wszystkimi fazami.

### P1 - Pamięć i test-run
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
