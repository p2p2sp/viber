# Wspólne ustalenia: wznawianie buildów i nowa warstwa pamięci

**Cel:** przerwany build da się wznowić. Obecne mechanizmy `memory` i `rules` zastępuje jeden nowy: buildy tylko zbierają krótkie zdarzenia, a o każdym trwałym zapisie decyduje użytkownik. Pamięć nie może rosnąć bez końca ani powielać repozytorium.

## Ustalenia wspólne

- **Bez powielania:** żaden wpis logu, reguła ani `CLAUDE.md` z tego mechanizmu nie zawiera kodu i nie powtarza kodu ani komentarzy.
- **Role:** agenci builda nigdy nie zmieniają reguł ani żadnego `CLAUDE.md` i nie czytają logu. Komentarze zostawia coder; mechanizm pamięci ich nie dotyka.
- **Drabinka, pierwszy pasujący szczebel:** błąd w obecnym kodzie, linter lub check, reguła z `paths:`, zagnieżdżony `CLAUDE.md`, odrzucone.
- **Próg:** 3 różne zmiany. Fazy i ponowienia jednej zmiany liczą się raz. Bez progu przechodzą błędy, nieaktualne instrukcje i wiedza krytyczna.
- **Direct:** poza mechanizmem. Nie ma writera, logu ani listy napraw, a jego code review się nie zmienia. Nadal przestrzega checków, a otwarte znaleziska tylko wypisuje.
- **Dokumentacja:** każda część aktualizuje `README.md` i opisy, które unieważnia.

## P1 - Wznawianie przerwanych buildów w Full i Simple

1. Run przerywa: „stop” użytkownika bez nazwy kroku, zatrzymanie zadania lub etapu, zadanie lub etap nieukończone po dwóch próbach albo agent utracony dwa razy z rzędu. „Stop” z nazwą kroku końcowego pomija tylko ten krok.
2. Gdy w Full zadanie nie zostanie ukończone, wszystkie niezależne od niego są budowane do końca, także jeszcze nierozpoczęte. Potem run się przerywa. „Stop” bez nazwy przerywa od razu.
3. Przerwany run nie ma finalizacji: bez kroków końcowych, finalizera, commita zamykającego i kasowania stanu. Faza pozostaje otwarta.
4. Utrata agenta, np. przez limit użycia, nie zużywa próby.
5. Połowiczna praca codera zostaje w drzewie bez commita. Po wznowieniu nowy coder dostaje listę tych plików i kontynuuje. Pliki, których run nie zapisał ani nie ma w planie, należą do użytkownika i nie trafiają do commita. Poprawka użytkownika w pliku codera wejdzie do commita tego pliku.
6. Wznowienie nie powtarza gotowych zadań i etapów, a nieukończonym daje dwie nowe próby.
7. Simple trzyma stan i kopię planu w `work/` w katalogu fazy i commituje je z etapami. Działa to w nowej sesji, a po wypchnięciu brancha także na innym komputerze. `work/` znika dopiero po pełnym zakończeniu.
8. Przerwany run wypisuje powód, stan zadań oraz gotowe polecenia wznowienia i porzucenia.
9. Porzucenie nie uruchamia agentów. Skrypt zapisuje w `outcome.md`, co zrobiono, a czego nie, usuwa `work/` i commituje to. Kod zostaje, a faza jest niezbudowana.
10. Naprawione przypadki:
    - przerwana naprawa testów lub znalezisk trafia do commita i nie zużywa rundy,
    - plik ukończonego zadania zawsze trafia do commita,
    - uszkodzony lub brakujący `state.json` nie blokuje runu,
    - gdy na branchu brakuje commitów runu, `start` odmawia i podaje powód,
    - `/viber:intent` na otwartym runie odmawia od razu i podaje polecenie wznowienia.

## P2 - Log znalezisk w Full i Simple

1. Jeden `memory-writer` działa tuż przed finalizerem, tylko w buildzie, który doszedł do końca. Bez kandydatów nie startuje. Znaleziska przerwanego runu czekają w jego stanie.
2. Do logu trafiają: znaleziska wszystkich recenzji, naprawione i otwarte, z nitami i `pre_existing`; stare i niestabilne testy; przyczyny naprawianych bugów i pułapki spoza kodu; instrukcje, którym build zaprzeczył. Pomijane są znaleziska obalone, duplikaty, decyzje coderów i wszystko, co widać w kodzie lub komentarzu.
3. Wpis ma klasę, rodzaj, ścieżkę, stan i jedno zdanie do 160 znaków o tym, co poszło źle, bez rad. Writer wybiera istniejącą klasę albo tworzy nową. Build i datę dodaje skrypt. Pełny opis otwartych znalezisk zostaje w `outcome.md`.
4. Skrypt odrzuca wpis za długi albo ze znakami kodu (backtick, nawiasy klamrowe, średnik, `=>`, `()`) i raz odsyła go do poprawy. Dalszy błąd, zatrzymanie lub utrata writera nie zatrzymuje builda.
5. Log to commitowany katalog `.claude/memory/log/`, jeden plik na build, czytany jako jedna baza.
6. Najwyżej 10 wpisów na build, od najpoważniejszych. Otwarte `Critical` i `important` wchodzą zawsze, także ponad limit.
7. END wypisuje nierozwiązane znaleziska, unieważnione instrukcje z propozycją poprawki oraz liczbę znalezisk, które nie trafiły do logu.
8. Znikają kroki zapisu pamięci i reguł w buildach. Run rozpoczęty na starej wersji pluginu kończy się bez błędu, ale już ich nie zapisuje.
9. Build nie tworzy nowych checków. Nadal poprawia lub usuwa check, który zamówiona zmiana celowo łamie.
10. W `viber.yml` znika `build.rules`, a `/viber:setup` usuwa go z plików użytkowników. `build.checks` decyduje tylko o poprawianiu nieaktualnych checków. Dochodzi `build.memory`, domyślnie `true`; `false` wyłącza writera i log. Schemat rośnie z 7 do 8.

## P3 - Najpierw naprawa pozostałości

1. Zakończony build zapisuje jedną listę na początku następnej niezbudowanej fazy, a planner robi z niej pierwsze zadanie.
2. Lista obejmuje nity, `Minor`, nienaprawione `Critical` i `important`, nieprzechodzące testy, konflikty oraz kroki zatrzymane lub bez recenzji.
3. Gdy nie ma następnej fazy, lista tworzy dodatkową.
4. Nity i `Minor` z samej fazy naprawczej trafiają tylko do logu. Kolejną fazę otwierają wyłącznie pozostałe pozycje z punktu 2.
5. `pre_existing` trafia tylko do logu.

## P4 - Nowe `/viber:memory`: rozmowa, błędy i `init`

1. Skill sam grupuje log i proponuje szczebel drabinki dla każdej grupy.
2. Pyta prozą w rundach do 5 pytań, z rekomendacjami, bez `AskUserQuestion`. `manifest.md` dostaje ten wyjątek.
3. Jedno uruchomienie to najwyżej 5 propozycji prozy, 5 checków i 1 paczka błędów, od najpoważniejszych.
4. Wyraźne odrzucenie zamyka klasę na stałe i zostawia jedną linię w logu. Brak odpowiedzi niczego nie zapisuje, a klasa wraca następnym razem.
5. Otwarte błędy bez zaplanowanej fazy skill sprawdza w aktualnym kodzie i usuwa z logu już naprawione. Błąd nie czeka na powtórzenie.
6. Po zgodzie zapisuje paczkę do 10 błędów z jednego obszaru w `.temp/viber/memory/` i podaje gotowe `/viber:intent "<ścieżka>"`. Naprawa obejmuje test regresji.
7. Wpisy z paczki mają stan „przekazane”. Następne uruchomienie usuwa je, gdy błędu już nie ma, albo pokazuje ponownie.
8. Skill usuwa wpisy rozstrzygnięte i niepowtórzone nity starsze niż 180 dni.
9. `/viber:memory init` tworzy root `CLAUDE.md` tylko raz. Istniejącego nie zmienia, a jedynie wypisuje gotowe linie do wklejenia. `/viber:setup` odsyła do `init`. Unieważnione zdania w root i `PROJECT.*.md` poprawia użytkownik. `/viber:project` działa bez zmian.
10. Skill nie rusza pliku z niezacommitowanymi zmianami, tylko go wypisuje. Własnych zmian nie commituje.

Znika stary skill `memory` z agentem `memory-editor`.

## P5 - Checki z powtórzeń

1. Klasa po 3 zmianach, którą da się sprawdzić maszynowo, dostaje propozycję checka. Naruszenie musi psuć coś poza zmienianym plikiem; styl i nazwy odpadają.
2. Gdy linter projektu ma gotową regułę, skill proponuje jej włączenie zamiast checka.
3. Check powstaje po zgodzie przez `check-writer` i zostaje tylko wtedy, gdy przejdzie w runnerze.
4. Bez runnera skill podaje `/viber:setup`, a klasa czeka. Proza nigdy nie zastępuje checka.
5. `/viber:memory check "<opis>"` zastępuje `/viber:rules check`, także w komunikatach buildów i Direct.
6. Check nie ma już bliźniaczej reguły `check-<id>.md`. Agent poznaje zasadę przy naruszeniu.
7. Gdy klasa wróci w choć jednej nowej zmianie mimo checka, skill oznacza go jako nieskuteczny i proponuje poprawę lub usunięcie.

Znika skill `rules` z agentami `rules-writer` i `rules-editor`.

## P6 - Proza pod kontrolą

1. Regułę lub wpis w zagnieżdżonym `CLAUDE.md` może dostać tylko wiedza, której nie da się wyczytać z kodu, komentarzy, testów, konfiguracji, ADR ani `PROJECT.*.md`. Wyjątek: konwencja, którą agenci złamali w 3 zmianach, a check jest niemożliwy.
2. Konwencja dla wskazanych plików trafia do reguły z `paths:`, a ogólny, trwały problem obszaru do zagnieżdżonego `CLAUDE.md`.
3. Limit to 20 wpisów w całym repozytorium, każdy jednym zdaniem do 200 bajtów, reguły i `CLAUDE.md` razem. Pilnuje go skrypt. Przy 20 nowy wchodzi tylko za usunięty, wskazany przez użytkownika.
4. Treść to zakaz, nakaz lub ograniczenie z krótkim powodem, prawdziwe także po przepisaniu implementacji od nowa. Nie zawiera nazw plików, funkcji, typów i pól ani wartości stałych z repozytorium. Może nazwać zewnętrzny system, bibliotekę lub narzędzie. Ścieżki stoją tylko w `paths:`.
5. Wiedza krytyczna omija próg, gdy spełnia oba warunki: jej złamanie grozi utratą danych, luką bezpieczeństwa, stratą pieniędzy, awarią produkcji albo zerwaniem umowy z zewnętrznym systemem, a jej źródło leży poza kodem i komentarzami.
6. Zanim użytkownik zobaczy propozycję, osobny agent, który nie zna uzasadnienia, próbuje ją obalić na kodzie. Obalona lub niesprawdzona nie jest pokazywana.
7. Propozycja zawiera dokładną treść, miejsce, zmiany, w których problem wystąpił, i cytat dowodu. Każda jest akceptowana osobno, a skrypt zapisuje treść co do znaku.
8. Każde uruchomienie sprawdza wszystkie wpisy i proponuje usunięcie tych, których `paths:` do niczego nie pasuje, którym przeczy kod, które build zgłosił jako nieaktualne lub które zastąpi check.
9. Gdy klasa wróci w choć jednej nowej zmianie mimo wpisu, skill proponuje zamianę na check albo usunięcie, nigdy dłuższą treść ani drugi wpis.

## P7 - `/viber:memory clean`

1. Ocenia każde zdanie zagnieżdżonych `CLAUDE.md`, `CLAUDE.<temat>.md` i `.claude/rules/viber/` według zasad z P6 i pokazuje plik po pliku: usunąć, zamienić na check albo zostawić jako jeden z 20 wpisów.
2. Nic nie znika bez zgody.
3. Plik wskazany jako własny zostaje nietknięty i poza limitem. Reguły spoza `viber/` nie są ruszane.
4. Wszystkie `check-<id>.md` znikają po jednej wspólnej zgodzie.
5. Stary rejestr `.claude/checks/findings.md` jest usuwany bez przenoszenia wpisów.

Do uruchomienia `clean` stare pliki nadal trafiają do agentów.

## Założone, niepotwierdzone

- Reguły z `paths:` docierają także do zwykłych subagentów, w tym coderów. Dokumentacja Claude Code mówi o ładowaniu przy odczycie, zapisie i edycji pasującego pliku, ale nie potwierdza tego wprost dla subagentów.

---

- Wznowienie rusza od przerwanego kroku końcowego i nie powtarza kroków końcowych zakończonych przed przerwaniem, chyba że po nich zmienił się kod: wtedy końcowe testy idą jeszcze raz.
- Zmiany codera przerwanego w trakcie naprawy znalezisk lub testów zostają bez commita, a po wznowieniu coder je kończy i wchodzą do commita tej naprawy.
- Gdy 'state.json' jest uszkodzony lub go brakuje, wznowienie rozpoznaje gotowe zadania i etapy po commitach runu na branchu, resztę buduje od nowa i mówi, co odtworzyło.
- Porzucenie runu to słowo w tym samym skillu: '/viber:full-implementor abandon "<ścieżka do work/plan.md>"' w Full i '/viber:simple-implementor abandon "<ścieżka do work/plan.md>"' w Simple, bez osobnego skilla.
