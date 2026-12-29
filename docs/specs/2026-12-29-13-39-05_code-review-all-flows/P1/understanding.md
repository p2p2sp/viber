# Wspólne zrozumienie: review w trzech ścieżkach Vibera

**Cel:** każda ścieżka szuka błędów przez wbudowany `code-review`. Własne review Vibera zostaje tam, gdzie sprawdza zgodność z planem i spec.

## Full: `code-review` przy zamknięciu
1. Krok `final-review` wysyła naraz `final-reviewer` i `code-review` (poziom `high`, cały diff od commitu bazowego), po czym czeka na oba.
2. Uwagi do naprawy z obu trafiają do jednego pliku i jednego kodera `final-fix`. Potem idą testy końcowe.
3. Z `code-review` naprawiane jest wszystko poza `nit`, także `pre_existing`. Z `final-reviewer` naprawiane są `Critical`, jak dziś.
4. Brak wyniku jednego review daje notatkę w outcome, bez ponawiania. Uwagi drugiego idą do naprawy.
5. `final-reviewer` można zatrzymać jak dziś, `code-review` nie. Przy wstrzymanym zadaniu nie rusza żadne z nich.
6. Uwagi `code-review` poza `nit` trafiają do rejestru `.claude/checks/findings.md`. Outcome dostaje każdą uwagę, także `nit`, z informacją, czy ją naprawiono.
7. `code-review` nie dostaje spec ani mockupu.

## Full: mniej zadań w `task-reviewer`
8. Koder zapisuje w notatkach pary `DoD.<k> -> nazwa testu`.
9. Skrypt pomija review, gdy każda klauzula bez ` (no test)` ma parę, nazwa testu stoi w pliku testowym z diffu i w logu red zakończonym kodem innym niż 0, a ostatni log `Verify` kończy się `exit=0`.
10. Brak któregokolwiek dowodu oznacza review jak dziś. Dotyczy to też `TDD: optional` bez logu red: kolejność testów nadal wybiera koder.
11. Mimo dowodu review jest zawsze przy `UI:`, `Hard:`, `## Mockup`, `## Contracts`, `Tests: integration` lub choć jednej klauzuli ` (no test)`.
12. Zadania `TDD: none (...)` bez zmian: `no-runtime` bez review, pozostałe z review.
13. **[nowe]** Zadanie, którego review znalazło `Critical`, po poprawce zawsze wraca do `task-reviewer`, także z pełnym dowodem.
14. `final-reviewer` dostaje listę zadań pominiętych dzięki dowodowi. Tylko dla nich sprawdza pozostałości, `Out of scope`, `Must not change`, `Decisions` i jakość testów.
15. Outcome dostaje przy zadaniu linię `- review | skipped, proven` albo `- review | sent | <brakujący dowód lub wyjątek>`. **[nowe]** Zadania `no-runtime` nie dostają tej linii, bo skrypt o nich nie decyduje.

## Direct
16. Po ostatnim etapie, a przed końcowym koderem, rusza `code-review` na poziomie `low`.
17. `direct.sh` pomija je, gdy wszystkie zmienione pliki to dokumentacja lub dane: `.md`, `.txt`, `.json`, `.yml`, `.yaml`, `.toml`, `.csv`, `.svg`, obrazy.
18. Końcowy koder naprawia uwagi `important`, potem uruchamia build, testy i lint.
19. Etap dwa razy `BLOCKED`: review nie rusza. `code-review` bez wyniku: build idzie dalej do końcowego kodera.
20. Komunikat końcowy podaje liczbę uwag, ile z nich to `important`, i ścieżkę pliku, albo zdanie, że review pominięto lub nie dało wyniku. Direct nie pisze do rejestru.

## Simple
21. `simple-run.ts` podaje poziom `high` jawnie. Naprawa wszystkiego poza `nit` zostaje.

## Wspólne
- Poziomy są stałe w skryptach, bez klucza w `viber.yml`.
- `docs/review-data.md` zapisuje podjętą decyzję z liczbami (454 uwagi, 349 w grupie `DoD`, `Test`, `Verify`) i nowe pytanie: ile zadań jest pomijanych i z jakiego powodu pozostałe nie są.
- Zmieniają się też miejsca opisujące dzisiejsze zachowanie: README, `docs/viber-flow.svg`, `viber/CLAUDE.build.md`, `viber/CLAUDE.simple.md`, nagłówki skryptów, skille i agenci oraz opis „Build now” w `intent`.
- Przerwany build Full wznawia się z zapisanego `state.json` także po aktualizacji pluginu.

## Assumed
- Log red zawiera nazwy testów, które padły. Zależy to od runnera projektu. Gdy ich nie wypisuje, zadanie idzie do review.
- Runner, który wypisuje też testy zaliczone, może dać fałszywy dowód, bo skrypt szuka nazwy, a nie wyniku konkretnego testu.
