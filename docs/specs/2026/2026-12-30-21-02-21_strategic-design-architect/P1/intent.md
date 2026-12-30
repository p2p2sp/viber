# Zrozumienie: architektura w planowaniu viber

## Problem
`intent` ustala zachowania, ale nie pyta o strukturę kodu, a `plan-writer` nie może dodać decyzji, której nie było w wywiadzie. `code-auditor` znajduje szkody już potwierdzone historią, ale nie proponuje kierunku.

## Krok Design w `intent`
1. Krok wykonuje się po ustaleniu zachowań, przed `Gaps`, gdy zmiana spełnia co najmniej jeden warunek: dodaje moduł, dodaje zależność między modułami, zmienia publiczne wejście modułu, dotyka co najmniej 3 modułów. W innym przypadku jest pomijany bez komunikatu.
2. `Explore` czyta dotykane moduły, ich `git log` i `docs/adr`.
3. Pytanie o strukturę pada tylko przy realnym wyborze. Możliwe opcje: obecny kształt, najpierw prefactoring, nowy moduł. Każda mówi, co ułatwi, a co utrudni przy następnych zmianach.
4. Decyzja trafia do `intent.md` z odrzuconą opcją i powodem. W pełnym planie staje się `D<n>` i przechodzi przez istniejącą bramkę `viber:adr`.
5. Gdy krok się wykonał, zrozumienie zawiera krótką sekcję o strukturze: zmieniane i nowe moduły, ich publiczne wejścia, obowiązujące ADR-y. Gdy krok pominięto, sekcji nie ma.

## Wybór ścieżki
6. Wybór nowego modułu albo prefactoringu w kroku Design wymusza pełną ścieżkę: `Short plan -> Build` i `Build now` znikają.
7. Pytanie końcowe ma wtedy opcje `Full plan -> Build` (opis podaje powód braku pozostałych) i `Change the understanding`, która wraca do wywiadu, oraz `Prototype`, gdy ma zastosowanie.
8. Etykieta `Plan -> Build` zmienia się wszędzie na `Full plan -> Build`: w `viber/skills/intent/SKILL.md` i jego `references/`, `README.md` (tam zapis z `>`) i `docs/viber-flow.svg` (tam zapis z `→`).

## Skill `/viber:architect [path]`
9. Uruchamia go tylko użytkownik. Bez argumentu przegląda całe repozytorium, zaczynając od plików najczęściej zmienianych w ostatnich 6 miesiącach. Ze ścieżką ogranicza się do niej. Ścieżka, która nie istnieje lub nie zawiera kodu, daje komunikat i koniec.
10. Przegląd robi nowy agent `viber:architect`, bez edycji kodu. Zapisuje raport w `.temp/viber/<session-id>/architect/report.md` i zwraca po jednej linii na kandydata: tytuł, pliki, siła.
11. Kandydatem jest tylko pogłębienie modułu: moduł płytki lub przelotowy, wiedza rozsmarowana po wywołujących, granica w złym miejscu. Duplikacja, cykle i martwy kod zostają w `code-auditor`.
12. Każdy kandydat cytuje kod, podaje liczbę commitów dotykających jego plików w ostatnich 6 miesiącach i jedną realną przyszłą zmianę, która stanie się tańsza. Siła: `Strong`, `Worth exploring`, `Speculative`. Kandydatów jest najwyżej 5, a wynik może brzmieć „brak”.
13. Moduł bez commitów w tym okresie odpada. Gdy repozytorium ma mniej niż 20 commitów albo nie ma gita, historia się nie liczy, siła wynosi najwyżej `Worth exploring`, a raport to zaznacza.
14. Użytkownik wybiera jednego kandydata albo żadnego. Niewybrani nie są zapisywani.
15. Wybrany kandydat uruchamia `intent`. Kierunek jest ustalony i nie ma o niego pytania. `intent` pyta o kształt wejścia modułu, to, co musi działać dalej, i zakres. Obowiązuje wymuszona pełna ścieżka.
16. Gdy użytkownik odrzuca kandydata z trwałego powodu (nie „nie teraz”), skill pyta o zapis ADR. Po zgodzie zapisuje rekord w `docs/adr/` w obecnym formacie, z pominięciem bramki `viber:adr`.
17. Przegląd czyta `docs/adr` i pomija kandydatów już odrzuconych.

## Poza zakresem
- Zapis ADR na ścieżkach `Short plan` i `Build now`.
- Osobny plik z kierunkiem architektury.
- Reguły „dbaj o architekturę” w manifeście i u coderów.
- Pytanie o granice testów i code smells w review, znane ze skilli Matta.

## Musi działać dalej
- `fixer` nadal prowadzi zawsze przez krótki plan.
- `code-auditor` i jego lens `design` bez zmian.
- Drobne zmiany mają te same ścieżki i pytania co dziś, poza nową etykietą.

Całość powstaje jako jeden plan, bez podziału na części.

---

- Gdy repozytorium ma mniej niż 20 commitów albo nie ma gita, przegląd /viber:architect bez ścieżki zaczyna od modułów, które importuje lub wywołuje najwięcej innych plików, a kandydat w miejscu liczby commitów pokazuje 'no history' i liczbę plików używających modułu.
