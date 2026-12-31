## Wspólne rozumienie: skill `/viber:e2e`

Cel: pokrycie wstecz testami e2e kodu, który już istnieje. Bez części: uruchamianie i przegląd odpadają, zostaje jeden build.

### Zachowania

1. **Wywołanie:** `/viber:e2e <ścieżka>` (plik lub katalog), tylko na polecenie użytkownika (`disable-model-invocation: true`), tylko rodzaj `e2e`. Brak ścieżki albo więcej niż jedna: linia użycia i stop.
2. **Warunki wstępne:** skill staje z jednym zdaniem, co zrobić, gdy brakuje któregokolwiek z trzech: projektu e2e w repozytorium, `e2e` na liście `build.verification` w `.claude/viber.yml`, zainstalowanego nocnego joba (`.claude/verification/run.test.mts`, instaluje go `/viber:verification`).
3. **Projekt e2e:** ten, który wskazują instrukcje projektu, inaczej ten, którego konfigurację frameworka znajduje Glob. Gdy jest ich kilka i żaden nie jest wskazany, skill pyta, którego użyć, z listą znalezionych jako opcjami.
4. **Scenariusze:** jeden agent czyta kod pod ścieżką (widoki, trasy, handlery, pliki tłumaczeń) oraz istniejące testy e2e. Zwraca zachowania widoczne w UI lub przez endpoint, z pominięciem tych, które istniejący test e2e już sprawdza.
5. **Nic do pokrycia:** jedno zdanie i stop, żaden plik nie powstaje.
6. **Lista:** wszystkie scenariusze, ponumerowane i pogrupowane po pliku, który je renderuje, każdy w jednej linii (co robi użytkownik, co widzi). Scenariusz zmieniający dane wdrożonego środowiska ma oznaczenie „zmienia dane”. Bez limitu długości. Użytkownik akceptuje wszystkie, wybrane numery albo żaden; testy powstają tylko dla zaakceptowanych.
7. **Pisanie:** osobny agent na każdy plik testu, naraz najwyżej tylu, ile mówi `build.parallel` (3 bez wpisu).
8. **Test:** test weryfikacyjny rodzaju `e2e` według reguł z `viber/prompts/shared/verification-test.md` i `viber/prompts/shared/verification-test-e2e.md`:
   - we frameworku i konwencjach projektu e2e, bez nowej konfiguracji i zależności,
   - pomija się bez `VIBER_VERIFICATION`,
   - jeden test na zaakceptowany scenariusz, z asercją wyniku widocznego dla użytkownika,
   - nazwy elementów UI z kodu i plików tłumaczeń, bez przeglądarki.
9. **Definicja:** jedna na plik testu, `.claude/verification/defs/e2e-<slug>.mts`. `run` startuje tylko ten plik, `why` opisuje jego scenariusze.
10. **Dowód i koniec:** skill nie uruchamia testów; każdy plik jest dowodzony komendą, która go kompiluje, sprawdza typy albo listuje. Niczego nie commituje i kończy listą ścieżek nowych testów i definicji.

### Poza zakresem

- Uruchamianie nowych testów, ich poprawianie, obsługa testu czerwonego i przegląd przez agenta (decyzje 5, 8, 13).
- Pozostałe rodzaje weryfikacji (`property`, `fuzz`, `contract`, `smoke`).
- Zakładanie projektu e2e.

### Założone, niepotwierdzone

- `README.md` dostaje opis skilla obok `/viber:verification`.
- Warunki wstępne sprawdza skrypt skilla, nie model, tak jak `viber/skills/verification/scripts/verification.sh`.
- Model i effort dwóch nowych agentów wynikają z reguł `viber:skill-designer`.
