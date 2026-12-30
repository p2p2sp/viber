## Zrozumienie: P2 - Faza uzupełniająca z nierozwiązanych problemów

Kontynuacja `docs/specs/2026/2026-12-29-18-13-26_plan-from-intent/P1/outcome.md`. Budowana jest tylko faza P2, bez podziału.

### Co naprawia build
1. Full naprawia tylko `Critical` z `final-reviewer` i `important` z `code-review`. Simple naprawia tylko `important`.
2. `Minor`, `pre_existing` i `nit` nie są naprawiane i nie tworzą fazy. Zostają w `outcome.md`. Simple nie zapisuje dziś w nim żadnych uwag recenzji, więc zacznie, w tych samych liniach co Full.
3. Koder poprawek zgłasza każdą uwagę, której nie naprawił: `UNFIXED | <miejsce> | <powód>`, a obaloną `DISPUTE | <miejsce> | <dowód>`. Obie linie działają w Full i Simple. Bez nich skrypt nie wie, które uwagi zostały po `DONE`.
4. `code-review` zwraca liczbę wszystkich uwag i liczbę `important` (dziś: liczbę uwag innych niż `nit`).

### Co trafia do fazy uzupełniającej
5. Uwagi `Critical` i `important`, których nie naprawiono: zgłoszone jako `UNFIXED` oraz wszystkie, gdy koder poprawek nie skończył albo zatrzymał go użytkownik. W Simple także `important` z pliku recenzji, która nie podała liczb.
6. Testy, które nadal nie przechodzą po naprawach i nie są uznane za `old`, `parallel` ani `unstable`. Także końcowe testy bez odczytanego wyniku.
7. Kroki zatrzymane przez użytkownika: testy, recenzja końcowa, pamięć, reguły, QA, checki, rozszerzenia. Zatrzymana poprawka daje wpisy z pkt 5, bez osobnego wpisu.
8. Tylko w Full: zadania `unreviewed` i pliki w konflikcie, po jednym wpisie na zadanie i na plik.
9. Nie trafiają: decyzje koderów, uwagi obalone dowodem, błędy uznane za `old`, `parallel` lub `unstable`, rozbieżności z planem, testy integracyjne, które się nie uruchomiły. Te ostatnie zostają w `outcome.md` i w komunikacie końcowym.

### Jak powstaje faza
10. Skrypt dopisuje na końcu `phases.md` nagłówek `### P<n> - Fix what the builds left unresolved`, gdzie `<n>` to najwyższy numer plus jeden. Pod nim daje jedną linię `- ` na problem, z katalogiem fazy, z której pochodzi. Plik wchodzi do commita zamykającego.
11. Niezbudowaną fazę o tym tytule kolejne buildy uzupełniają. Ta sama linia nigdy nie pojawia się dwa razy.
12. Najpierw oznaczana jest zbudowana faza, potem dopisywane są problemy. Dzięki temu problemy po buildzie samej fazy uzupełniającej tworzą nową, a po niedokończonym trafiają do niej.
13. Gdy nie ma `phases.md`, skrypt tworzy go z nagłówkiem `### P1 - <tytuł outcome>`, z ` (built)` po buildzie zamkniętym w całości. Dopisuje też linię `Phases:` do `outcome.md`.

### Kiedy faza jest zbudowana
14. Gdy wszystkie zadania lub etapy są gotowe, faza dostaje ` (built)` także przy nieprzechodzących testach. Dziś zostaje niezbudowana, więc byłaby powtarzana razem z fazą uzupełniającą.
15. W Simple nieudane dwa razy testy końcowe albo poprawka nie kończą już builda. Idą dalej recenzja, poprawka, pamięć, reguły, checki i rozszerzenia. Gdy poprawka po nieudanych testach zwróci `DONE`, wpis o testach znika.
16. Wstrzymane zadanie lub niedokończony etap: faza zostaje niezbudowana i jest powtarzana. Problemy z pkt 5-8 i tak są dopisywane. Bez `phases.md` skrypt tworzy go wtedy zawsze, z niezbudowanym P1.

### Komunikat i wywiad
17. Komunikat końcowy używa istniejącej linii o pozostałej fazie i podaje `/viber:intent <outcome>`. Znika komunikat „The build is done, with gaps its outcome notes".
18. `intent` nie tworzy już fazy z luk i nie szuka ich w `outcome.md`: bierze pierwszą niezbudowaną fazę, a gdy takiej nie ma, mówi, że wszystko jest zbudowane. Przy fazie uzupełniającej pyta tylko o to, co wymaga decyzji.
19. Zatwierdzone już plany z linią `Gaps of:` nadal startują. Stary `outcome.md` z samymi lukami nie da już fazy.

### Bez zmian
- „Build now", poziom i flagi `code-review`, jedna runda poprawek bez drugiej recenzji, limity prób.
- Rejestr powtarzających się problemów: nadal bierze `pre_existing`.
- `state.json` z wcześniejszej wersji da się wznowić.
- Uwagi z poprawki, której commit odrzucił git, są jak dziś uznane za naprawione, a zmiana zostaje w drzewie.
- Razem z kodem zmieniają się README, `docs/viber-flow.svg`, pliki `CLAUDE*.md`, nagłówki skryptów, prompty i testy.

### Poza zakresem
- Automatyczne planowanie i budowanie fazy uzupełniającej.

### Odrzucone
- Budowanie fazy od razu: zmieniałoby kod według planu, którego nikt nie zatwierdził.
- Naprawianie lub odkładanie `Minor`, `pre_existing` i `nit`: recenzja zawsze coś znajdzie.
- Naprawianie samych `Critical`: `code-review` nie ma tego poziomu.
