# Fazy: wznawianie buildów i nowa warstwa pamięci

- Cel: przerwany build da się wznowić, a obecne mechanizmy `memory` i `rules` zastępuje jeden nowy. Buildy tylko zbierają krótkie zdarzenia, o każdym trwałym zapisie decyduje użytkownik. Pamięć nie może rosnąć bez końca ani powielać repozytorium.
- Żaden wpis logu, reguła ani `CLAUDE.md` z tego mechanizmu nie zawiera kodu i nie powtarza kodu ani komentarzy.
- Agenci builda nigdy nie zmieniają reguł ani żadnego `CLAUDE.md` i nie czytają logu: zły wpis nie może wpłynąć na kod.
- Komentarze w kodzie zostawia coder; mechanizm pamięci ich nie dotyka. Odrzucone: komentarz jako szczebel drabinki.
- Drabinka, pierwszy pasujący szczebel: błąd w obecnym kodzie, linter lub check, reguła z `paths:`, zagnieżdżony `CLAUDE.md`, odrzucone.
- Próg to 3 różne zmiany; fazy i ponowienia jednej zmiany liczą się raz. Odrzucone: liczenie każdej fazy osobno, bo próg spełniałby jeden błąd powtórzony w fazach jednej zmiany. Bez progu przechodzą błędy, nieaktualne instrukcje i wiedza krytyczna.
- Direct jest poza mechanizmem, bo służy tylko do nagłych, nieznaczących zmian: nie ma writera, logu ani listy napraw, jego code review się nie zmienia. Nadal przestrzega checków, a otwarte znaleziska tylko wypisuje.
- Każda faza aktualizuje `README.md` i opisy, które unieważnia.
- Założone, niepotwierdzone: reguły z `paths:` docierają także do zwykłych subagentów, w tym coderów. Dokumentacja Claude Code mówi o ładowaniu przy odczycie, zapisie i edycji pasującego pliku, ale nie potwierdza tego wprost dla subagentów.

### P1 - Wznawianie przerwanych buildów w Full i Simple (built)

- Run przerywa: „stop” użytkownika bez nazwy kroku, zatrzymanie zadania lub etapu, zadanie lub etap nieukończone po dwóch próbach albo agent utracony dwa razy z rzędu. „Stop” z nazwą kroku końcowego (np. `tests`, `qa`) pomija tylko ten krok.
- Gdy w Full zadanie nie zostanie ukończone, wszystkie niezależne od niego są budowane do końca, także jeszcze nierozpoczęte, a potem run się przerywa. Odrzucone: dokończenie tylko zadań już pracujących. „Stop” bez nazwy przerywa od razu.
- Przerwany run nie ma finalizacji: bez kroków końcowych, finalizera, commita zamykającego i kasowania stanu. Faza pozostaje otwarta. Zastępuje to obecną zasadę Full, że żaden run nie zostaje otwarty do wznowienia.
- Utrata agenta, np. przez limit użycia, nie zużywa próby.
- Połowiczna praca codera zostaje w drzewie bez commita; po wznowieniu nowy coder dostaje listę tych plików i kontynuuje. Pliki, których run nie zapisał ani nie ma w planie, należą do użytkownika i nie trafiają do commita. Przyjęte ograniczenie: poprawka użytkownika w pliku codera wejdzie do commita tego pliku. Odrzucone: cofanie plików do ostatniego commita, bo praca przepada.
- Wznowienie nie powtarza gotowych zadań i etapów, a nieukończonym daje dwie nowe próby.
- Simple trzyma stan i kopię planu w `work/` w katalogu fazy i commituje je z etapami. Działa to w nowej sesji, a po wypchnięciu brancha także na innym komputerze. `work/` znika dopiero po pełnym zakończeniu. Odrzucone: stan w `.temp/`, bo wznowienie działałoby tylko na tym samym komputerze.
- Przerwany run wypisuje powód, stan zadań oraz gotowe polecenia wznowienia (ze ścieżką do `work/plan.md`) i porzucenia.
- Porzucenie nie uruchamia agentów: skrypt zapisuje w `outcome.md`, co zrobiono, a czego nie, usuwa `work/` i commituje to. Kod zostaje, faza jest niezbudowana.
- Naprawione przypadki: przerwana naprawa testów lub znalezisk trafia do commita i nie zużywa rundy; plik ukończonego zadania zawsze trafia do commita; uszkodzony lub brakujący `state.json` nie blokuje runu; gdy na branchu brakuje commitów runu, `start` odmawia i podaje powód; `/viber:intent` na otwartym runie odmawia od razu i podaje polecenie wznowienia.
- Ta faza jest pierwsza, bo log i lista napraw zależą od tego, kiedy build naprawdę się kończy.

### P2 - Log znalezisk w Full i Simple (built)

- Jeden `memory-writer` działa tuż przed finalizerem, tylko w buildzie, który doszedł do końca. Bez kandydatów nie startuje. Znaleziska przerwanego runu czekają w jego stanie i trafiają do logu raz, po dokończeniu.
- Do logu trafiają: znaleziska wszystkich recenzji, naprawione i otwarte, z nitami i `pre_existing`; stare i niestabilne testy; przyczyny naprawianych bugów i pułapki spoza kodu; instrukcje, którym build zaprzeczył. Pomijane są znaleziska obalone, duplikaty, decyzje coderów i wszystko, co widać w kodzie lub komentarzu. Odrzucone: tylko otwarte znaleziska, bo znika sygnał o błędach, które recenzja za każdym razem poprawia.
- Wpis ma klasę, rodzaj, ścieżkę, stan (naprawione lub otwarte) i jedno zdanie do 160 znaków o tym, co poszło źle, bez rad. Writer wybiera istniejącą klasę albo tworzy nową. Build i datę dodaje skrypt. Pełny opis otwartych znalezisk zostaje w `outcome.md`. Odrzucone: wpis bez zdania, bo naprawione znaleziska trudno byłoby potem ocenić.
- Skrypt odrzuca wpis za długi albo ze znakami kodu (backtick, nawiasy klamrowe, średnik, `=>`, `()`), poprawne zapisuje, a odrzucone raz odsyła do poprawy. Dalszy błąd, zatrzymanie lub utrata writera nie zatrzymuje builda.
- Log to commitowany katalog `.claude/memory/log/`, jeden plik na build, czytany przez skrypt jako jedna baza, więc branche nie dają konfliktów.
- Najwyżej 10 wpisów na build, od najpoważniejszych. Otwarte `Critical` i `important` wchodzą zawsze, także ponad limit. Odrzucone: brak limitu na build.
- END wypisuje nierozwiązane znaleziska, unieważnione instrukcje (reguły, `CLAUDE.md`, `PROJECT.*.md`) z propozycją poprawki oraz liczbę znalezisk, które nie trafiły do logu.
- Znikają kroki zapisu pamięci i reguł w buildach. Run rozpoczęty na starej wersji pluginu kończy się bez błędu, ale już ich nie zapisuje.
- Build nie tworzy nowych checków. Nadal poprawia lub usuwa check, który zamówiona zmiana celowo łamie, bo inaczej CI zostałoby czerwone.
- W `viber.yml` znika `build.rules`, a `/viber:setup` usuwa go z plików użytkowników. `build.checks` decyduje tylko o poprawianiu nieaktualnych checków. Dochodzi `build.memory`, domyślnie `true`; `false` wyłącza writera i log. Schemat rośnie z 7 do 8.

### P3 - Najpierw naprawa pozostałości (built)

- Zakończony build Full lub Simple zapisuje jedną listę na początku następnej niezbudowanej fazy, a planner robi z niej pierwsze zadanie. Dziś faza `Fix what the builds left unresolved` powstaje na końcu, a nity jej nie otwierają.
- Lista obejmuje nity, `Minor`, nienaprawione `Critical` i `important`, nieprzechodzące testy, konflikty oraz kroki zatrzymane lub bez recenzji.
- Gdy nie ma następnej fazy, lista tworzy dodatkową. Same nity jej nie otwierają: dołączają do listy, gdy faza już czeka albo otwiera ją inna pozycja, a w przeciwnym razie trafiają tylko do logu. Odrzucone: nity otwierają fazę, bo prawie każdy build kończyłby się fazą naprawczą.
- Nity i `Minor` z samej fazy naprawczej trafiają tylko do logu. Kolejną fazę otwierają wyłącznie pozostałe pozycje listy. Odrzucone: każde znalezisko otwiera kolejną fazę, bo liczba faz nie miałaby granicy.
- `pre_existing` trafia tylko do logu, bo to stary kod spoza zmiany.

### P4 - Nowe `/viber:memory`: rozmowa, błędy i `init` (built)

- Skill sam grupuje log i proponuje szczebel drabinki dla każdej grupy.
- Pyta prozą w rundach do 5 pytań, z rekomendacjami, bez `AskUserQuestion`, jak `intent`. `manifest.md` dostaje ten wyjątek.
- Jedno uruchomienie to najwyżej 5 propozycji prozy, 5 checków i 1 paczka błędów, od najpoważniejszych.
- Wyraźne odrzucenie zamyka klasę na stałe i zostawia jedną linię w logu. Brak odpowiedzi niczego nie zapisuje, a klasa wraca następnym razem.
- Otwarte błędy bez zaplanowanej fazy skill sprawdza w aktualnym kodzie i usuwa z logu już naprawione. Błąd nie czeka na powtórzenie.
- Po zgodzie zapisuje paczkę do 10 błędów z jednego obszaru w `.temp/viber/memory/` i podaje gotowe `/viber:intent "<ścieżka>"`; `intent` przyjmuje taką paczkę. Naprawa obejmuje test regresji. Odrzucone: issue na GitHubie zamiast paczki.
- Wpisy z paczki mają stan „przekazane”. Następne uruchomienie usuwa je, gdy błędu już nie ma, albo pokazuje ponownie.
- Skill usuwa wpisy rozstrzygnięte i niepowtórzone nity starsze niż 180 dni.
- `/viber:memory init` tworzy root `CLAUDE.md` tylko raz. Istniejącego nie zmienia, a jedynie wypisuje gotowe linie do wklejenia, np. brakującą komendę lintera. `/viber:setup` odsyła do `init`. Unieważnione zdania w root i `PROJECT.*.md` poprawia użytkownik. `/viber:project` nadal za zgodą użytkownika dopisuje do root linię ze wskazaniem dokumentu. Odrzucone: skill sam wpisuje do root zaakceptowaną linię.
- Skill nie rusza pliku z niezacommitowanymi zmianami, tylko go wypisuje, a propozycja wraca następnym razem. Własnych zmian nie commituje.
- Znika stary skill `memory` z agentem `memory-editor`.

### P5 - Checki z powtórzeń (built)

- Klasa po 3 zmianach, którą da się sprawdzić maszynowo, dostaje propozycję checka. Naruszenie musi psuć coś poza zmienianym plikiem; styl i nazwy odpadają.
- Gdy linter projektu ma gotową regułę, skill proponuje jej włączenie zamiast checka.
- Check powstaje po zgodzie przez `check-writer` i zostaje tylko wtedy, gdy przejdzie w runnerze.
- Bez runnera skill podaje `/viber:setup`, a klasa czeka w logu. Proza nigdy nie zastępuje checka. Odrzucone: reguła z `paths:` w zastępstwie.
- `/viber:memory check "<opis>"` zastępuje `/viber:rules check`, także w komunikatach buildów i Direct.
- Check nie ma już bliźniaczej reguły `check-<id>.md`: powtarzała to, czego check pilnuje, i rosła razem z liczbą checków. Agent poznaje zasadę przy naruszeniu. Przyjęty koszt: hook obejmuje tylko coderów, więc główna sesja, także w Direct, pozna zasadę dopiero w końcowych testach. Zmienia to decyzję z `docs/adr/20261229152425-rule-file-per-check.md`. Odrzucone: pliki generowane przez skrypt z treści checka.
- Gdy klasa wróci w choć jednej nowej zmianie mimo checka, skill oznacza go jako nieskuteczny i proponuje poprawę lub usunięcie.
- Istniejące pliki `check-<id>.md` w projektach nie mogą powodować błędów do czasu uruchomienia `clean` z P7.
- Znika skill `rules` z agentami `rules-writer` i `rules-editor`.

### P6 - Proza pod kontrolą (built)

- Regułę lub wpis w zagnieżdżonym `CLAUDE.md` może dostać tylko wiedza, której nie da się wyczytać z kodu, komentarzy, testów, konfiguracji, ADR ani `PROJECT.*.md`; specyfikacje się nie liczą, bo agenci zwykle ich nie czytają. Wyjątek: konwencja, którą agenci złamali w 3 zmianach, a check jest niemożliwy.
- Konwencja dla wskazanych plików trafia do reguły z `paths:`, a ogólny, trwały problem obszaru do zagnieżdżonego `CLAUDE.md`.
- Limit to 20 wpisów w całym repozytorium, każdy jednym zdaniem do 200 bajtów, reguły i `CLAUDE.md` razem. Pilnuje go skrypt. Przy 20 nowy wchodzi tylko za usunięty, wskazany przez użytkownika. Odrzucone: limit na katalog bez limitu na całość oraz całkowity brak prozy.
- Treść to zakaz, nakaz lub ograniczenie z krótkim powodem, prawdziwe także po przepisaniu implementacji od nowa: mała zmiana kodu nie może jej unieważnić. Nie zawiera nazw plików, funkcji, typów i pól ani wartości stałych z repozytorium. Może nazwać zewnętrzny system, bibliotekę lub narzędzie. Ścieżki stoją tylko w `paths:`. Odrzucone: jeden dozwolony symbol sprawdzany przez skrypt.
- Wiedza krytyczna omija próg, gdy spełnia oba warunki: jej złamanie grozi utratą danych, luką bezpieczeństwa, stratą pieniędzy, awarią produkcji albo zerwaniem umowy z zewnętrznym systemem, a jej źródło leży poza kodem i komentarzami. Writer tylko oznacza kandydata, decyduje użytkownik.
- Zanim użytkownik zobaczy propozycję, osobny agent, który nie zna uzasadnienia, próbuje ją obalić na kodzie. Obalona nie jest pokazywana, a niesprawdzona wraca następnym razem.
- Propozycja zawiera dokładną treść, miejsce, zmiany, w których problem wystąpił, i cytat dowodu. Każda jest akceptowana osobno, a skrypt zapisuje treść co do znaku.
- Każde uruchomienie sprawdza wszystkie wpisy i proponuje usunięcie tych, których `paths:` do niczego nie pasuje, którym przeczy kod, które build zgłosił jako nieaktualne lub które zastąpi check. Odrzucone: wygasanie po 180 dniach.
- Gdy klasa wróci w choć jednej nowej zmianie mimo wpisu, skill proponuje zamianę na check albo usunięcie, nigdy dłuższą treść ani drugi wpis.

### P7 - `/viber:memory clean` (built)

- Ocenia każde zdanie zagnieżdżonych `CLAUDE.md`, `CLAUDE.<temat>.md` i `.claude/rules/viber/` według zasad z P6 i pokazuje plik po pliku: usunąć, zamienić na check albo zostawić jako jeden z 20 wpisów.
- Nic nie znika bez zgody: plików napisanych przez plugin nie da się odróżnić od plików użytkownika.
- Plik wskazany jako własny zostaje nietknięty i poza limitem. Reguły spoza `viber/` nie są ruszane.
- Wszystkie `check-<id>.md` znikają po jednej wspólnej zgodzie.
- Stary rejestr `.claude/checks/findings.md` jest usuwany bez przenoszenia wpisów, bo nie mają one opisu ani stanu.
- Do uruchomienia `clean` stare pliki nadal trafiają do agentów.

### P8 - Fix what the builds left unresolved (built)

- stopped | memory | from P2
- stopped | rules | from P2
- Nit | README.md:146 | what `/viber:setup` offers to migrate does not mention that it also removes `.claude/checks/findings.md`, a copy kept in `.temp/viber/setup/` | from P2
- pre_existing | viber/scripts/lib/check-judgement.ts:96 | A stray file the check-writer leaves under `.claude/checks/` (a helper `.ts`, a scratch `.md`) is accepted and committed with the project's checks. Once a report is ruled on, `putBack` takes back only `.mts` files and rule files of checks, while `mine()` returns every claimed file that differs from the copy, so the rest ends in `step.accepted`; the header says whatever it added goes back. Fix: put back every path of `mine()` that is not in `settled`, whatever its extension. | from P2
- Nit | viber/skills/simple-implementor/scripts/lib/simple-run.ts:482 | In a Simple build the writer of the findings log, lost on its second try and sent again, may be judged by the answers of the lost one. `memory()` sends the kept brief anew without removing `<dir>/log-entries.md`, so a half-written file is read when the new writer returns without writing its own; the Full flow clears its directory in `sendLog` for this reason. Fix: remove the answers file before sending the kept brief again. | from P2
- Nit | viber/skills/simple-implementor/scripts/lib/simple-run.ts:470 | A Simple build whose only candidates were disputed by the coder shows the task `Write findings log` and marks it completed though no log is written. `logsFindings` counts `refuted` candidates, while the header of `simple.ts` and `writesLog` of the Full flow ask for one that is not refuted. Fix: use the same condition as `writesLog`. | from P2
- Nit | viber/skills/simple-implementor/scripts/lib/simple-run.ts:1089 | The committed outcome of a Simple run abandoned at the findings log says `not completed from the step "memory" on`, a name the user sees nowhere else; the Full flow writes `findings log`. `subjectOf` got no case for the new step `memory`. Fix: map `memory` to `findings log` there. | from P2
- Nit | viber/skills/simple-implementor/scripts/lib/simple-state.ts:80 | The state fields `kept`, `gone` and `overruns` were dropped, against `.claude/rules/viber/run-state.md`: "Never rename or drop a state field, value or step: keep the old one typed and readable." A run of an earlier version resumed right after a commit then takes memory and rule files its coder left uncommitted, once excluded by `state.kept` in `resume`, for the user's own in `before`. Fix: keep the fields typed as optional and read `state.kept ?? []` in that filter. `reverted` of `ChecksStep` was dropped here and in `build-state.ts` too. | from P2
- Nit | README.md:74 | The README says the findings log holds `traps of the code`, but the coders are told to report the opposite: a `TRAP` is "a fact from outside the code" of a tool, a library, a service or the environment (`viber/agents/task-coder.md`, `viber/prompts/simple-coder/log-report.md`). Fix: write `traps of tools, libraries, services and the environment`. | from P2
- Nit | .claude/rules/viber/markdown-lines.md:3 | The rule on reading `LABEL |` lines of agents tolerantly no longer loads where the new parsers of such lines stand. Its `paths:` lost `findings-register.ts` but did not gain `viber/scripts/lib/findings-log.ts` and `viber/scripts/lib/log-candidates.ts`, which read `LOG |`, `SKIP |`, `CAUSE |`, `TRAP |` and `INSTRUCTION |`. Fix: make the glob `viber/scripts/lib/{checks,findings-log,log-candidates}.ts`. | from P2
