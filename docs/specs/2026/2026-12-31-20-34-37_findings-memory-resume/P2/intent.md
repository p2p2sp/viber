# Zrozumienie: P2 - Log znalezisk w Full i Simple

Punkt wyjścia: `docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/P1/outcome.md`

## Cel

Build Full i Simple na końcu zapisuje krótki log tego, co poszło źle. Przestaje sam zmieniać `CLAUDE.md` i reguły oraz tworzyć checki.

## Kandydaci do logu

1. Kandydatami są znaleziska wszystkich recenzji, naprawione i otwarte, z nitami i `pre_existing`: recenzja zadań, recenzja końcowa i code review w Full, code review w Simple. Także `Minor` naprawione w zadaniu, których tekst dziś ginie.
2. Kandydatami są też testy stare i niestabilne, które coder dziś zgłasza linią `JUDGED`.
3. Coderzy zadań, etapów i napraw zgłaszają osobną linią w notatkach lub raporcie: przyczynę naprawionego buga, pułapkę spoza kodu, instrukcję, której zmiana zaprzeczyła (plik, cytat, stan faktyczny). Instrukcje to reguły, `CLAUDE.md` i `PROJECT.*.md`. Kandydatem jest również każda linia `Root cause` z planu.
4. Pomijane są: znaleziska obalone, duplikaty, decyzje coderów i wszystko, co widać w kodzie lub komentarzu. Obalone to takie, które coder zakwestionował, a kolejna recenzja zadania go nie powtórzyła, albo zakwestionowane w naprawie końcowej. Duplikat to ta sama klasa i ścieżka w jednym buildzie.
5. Kandydaci są trzymani w stanie runu, więc przetrwają przerwanie i wznowienie. Trafiają do logu raz, po dokończeniu builda. Porzucony run nie zapisuje logu.

## Writer

6. `memory-writer` działa po rozszerzeniach, tuż przed finalizerem, tylko w buildzie, który doszedł do końca. Bez kandydatów nie startuje. Zmienionych plików sam nie przeszukuje.
7. Writer nadaje klasę i pisze zdanie. Zaprzeczoną instrukcję najpierw sprawdza w kodzie, nieprawdziwe zgłoszenie odrzuca.
8. Skrypt podaje mu wszystkie nazwy klas z logu, bez zdań, ścieżek i liczników. Writer bierze istniejącą nazwę tylko dla tego samego problemu, w razie wątpliwości tworzy nową. Klasa nazywa problem, nie miejsce: kebab-case, po angielsku, 2-5 słów.
9. Writer nigdy nie zmienia reguł, `CLAUDE.md` ani `PROJECT.*.md`.

## Wpis i plik logu

10. Wpis ma klasę, rodzaj, ścieżkę, stan i jedno zdanie po angielsku do 160 znaków o tym, co poszło źle, bez rad. Bez pliku, którego dotyczy, ma `-` w miejscu ścieżki. Build i datę dodaje skrypt; data to lokalny dzień zapisu, `YYYY-MM-DD`.
11. Rodzaje: `critical` (`Critical` i `important`), `minor`, `pre-existing`, `nit`, `test`, `cause`, `trap`, `instruction`.
12. Stan: `cause` jest zawsze naprawione, `test`, `trap` i `instruction` zawsze otwarte, reszta według wyniku builda.
13. Log to commitowany katalog `.claude/memory/log/`, jeden plik na build, nazwany katalogiem zmiany i fazą (`<zmiana>-P<n>.md`). Skrypt czyta wszystkie pliki jako jedną bazę. Ponowny zapis tego samego builda zastępuje jego plik.
14. Plik logu wchodzi do commita zamykającego build. Nie liczy się jako zmiana kodu, więc nie powtarza końcowych testów.
15. Najwyżej 10 wpisów na build, w kolejności: otwarte `critical`, `instruction`, `cause`, `trap`, naprawione `critical`, `test`, `minor`, `pre-existing`, `nit`. Otwarte `critical` zajmują miejsca z limitu; jest ich więcej niż 10, to wchodzą wszystkie i nic poza nimi.
16. Skrypt odrzuca wpis za długi, ze znakami kodu (backtick, nawiasy klamrowe, średnik, `=>`, `()`), ze znakiem `|` w zdaniu albo z nieznanym rodzajem lub stanem. Poprawne zapisuje, odrzucone odsyła do poprawy raz, a po drugim odrzuceniu pomija.

## Awarie i zatrzymanie

17. Błąd, zatrzymanie lub utrata writera nie zatrzymuje builda. Utracony jest wysyłany jeszcze raz; druga utrata z rzędu, inaczej niż dziś, nie przerywa runu, build kończy się bez logu.
18. „stop” z nazwą `memory` pomija tylko log i nie zostawia problemu do fazy naprawczej. Nazwa `rules` przestaje istnieć. `all writers` oznacza `memory`, `qa` i `checks`.
19. Gdy git projektu ignoruje `.claude/memory/log/`, plik powstaje lokalnie, build kończy się normalnie, a END mówi, że log nie trafił do commita.

## END i outcome

20. END w obu ścieżkach wypisuje każde nierozwiązane znalezisko osobną linią; w Simple to nowość, dziś są tam tylko liczby i ścieżka pliku.
21. END wypisuje unieważnione instrukcje: plik, cytat i propozycję poprawki. To samo trafia do `## Notes` w `outcome.md`. Gdy writer nie działał (wyłączony, zatrzymany, utracony), są wypisane jako niesprawdzone zgłoszenia coderów.
22. END podaje liczbę znalezisk, które nie trafiły do logu przez limit, odrzucenie lub brak writera. Pominiętych z punktu 4 nie liczy. Przy `build.memory: false` tej linii nie ma.
23. Pełny opis otwartych znalezisk zostaje w `outcome.md`.

## Co znika z buildów

24. Znikają kroki zapisu pamięci i reguł, a z nimi agent `rules-writer`. QA, rozszerzenia i finalizer działają jak dziś.
25. Build nie tworzy nowych checków. Nadal poprawia lub usuwa check, który zamówiona zmiana celowo łamie.
26. Znika rejestr `.claude/checks/findings.md`: jego kod, plik w tym repozytorium i plik u użytkowników, który usuwa `/viber:setup`. Wpisy nie są przenoszone do logu.
27. Run rozpoczęty na starej wersji pluginu, także przerwany w kroku pamięci lub reguł, kończy się bez błędu i już ich nie zapisuje. Zgłoszeń, których stary stan nie ma, w logu po prostu brak.

## `viber.yml` i `/viber:setup`

28. Schemat rośnie z 7 do 8. Dochodzi `build.memory`, domyślnie `true`; tylko `false` wyłącza writera i log.
29. `build.rules` znika. Migracja w `/viber:setup` usuwa klucz razem z komentarzem tuż nad nim, zachowuje resztę pliku i nie przenosi wartości do `build.memory`. Pozostawiony klucz jest ignorowany.
30. Ta sama opcja `migrate`, po zgodzie użytkownika, usuwa `.claude/checks/findings.md`, z kopią w `.temp/viber/setup/`. Jest proponowana także wtedy, gdy został tylko ten plik.
31. `build.checks` dotyczy wyłącznie buildów: `false` znaczy, że build nie poprawia ani nie usuwa nieaktualnego checka, tylko wypisuje go w END. `/viber:rules update` i `rewrite` tworzą checki niezależnie od klucza.

## Granice

32. Poza punktem 31 `/viber:rules` i `/viber:memory` działają jak dziś. Direct nie dostaje writera ani logu.
33. `README.md`, `docs/viber-flow.svg`, komentarze szablonu `viber.yml`, opisy w `viber/` i testy asertujące stare zachowanie są aktualizowane razem ze zmianą.

---

- Gdy duplikaty w jednym buildzie różnią się rodzajem lub stanem, wpis zachowuje rodzaj i stan tego, który stoi wyżej w kolejności limitu wpisów, a przy tym samym rodzaju stan otwarty wygrywa z naprawionym.
- Rejestr .claude/checks/findings.md znika, bo zastępuje go nowy log: buildy nie tworzą już checków z powtórzonych klas, więc nikt by go nie pisał ani nie czytał.
