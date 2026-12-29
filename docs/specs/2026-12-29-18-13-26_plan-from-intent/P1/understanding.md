# Full bez speca i faza uzupełniająca po buildzie

## Cel
W ścieżce Full spec w dużej mierze przepisuje ustalenia z wywiadu. Dokłada osobny plik, recenzję i zatwierdzenie, a po odpowiedziach z planowania bywa nieaktualny. Po zmianie ustalenia czyta człowiek w `intent.md`, a część techniczna dla agentów trafia od razu do planu. Istotne problemy, których build nie rozwiązał, przestają ginąć w `outcome.md`.

## Wspólne dla obu faz
- `intent.md` to dawny `understanding.md`: zwykły tekst dla człowieka.
- Plan jest technicznym zapisem dla agentów, zawsze po angielsku.
- Ścieżka Simple zostaje.
- Razem z kodem zmieniają się README, `docs/viber-flow.svg`, pliki `CLAUDE*.md` pluginu, nagłówki skryptów, szablon rozszerzeń i testy.

## P1 - Plan bezpośrednio z `intent.md`

### `intent.md`
1. `understanding.md` nazywa się `intent.md` we wszystkich trzech ścieżkach. Treść i forma się nie zmieniają: zwykły tekst w języku rozmowy, taki sam w komentarzu do issue, bez wymuszonej numeracji.
2. Decyzje podjęte podczas planowania są, jak dziś, dopisywane zwykłym zdaniem na końcu pliku i w komentarzu do issue.
3. W ścieżce Full `intent` zapisuje `phases.md` razem z `intent.md`, zaraz po potwierdzeniu. Dotyczy to też fazy z lukami po niedokończonym buildzie.

### Planowanie
4. Planner dostaje `intent.md` zamiast speca. Znikają skill `spec`, agenci `spec-writer` i `spec-reviewer`, roboczy plik z liniami `I<n>` i pytanie „Confirm -> Planner". Jedynym zatwierdzeniem po wywiadzie jest zatwierdzenie planu.
5. `plan-writer` pracuje w dwóch krokach. Najpierw pisze wymagania `R<n>` z podpunktami `R<n>.<k>` dla kilku miejsc oraz sekcje techniczne. Po pracy mapperów dopisuje zadania.
6. Plan ma stałe nagłówki i przejmuje wszystkie techniczne sekcje speca: `Out of scope`, `Must not change`, `Decisions`, `Contracts`, `Constraints`, `Tests`, `Root cause`, `Code`, oznaczenia zmienionych i usuwanych zachowań oraz wskazanie makiety.
7. Nowa sekcja `Assumed` zawiera fakty niepotwierdzone, które nie wiążą buildu. Gdy założenie okaże się fałszywe, koder realizuje cel zadania i zapisuje to jako `DECISION`, więc trafia to do `outcome.md`.
8. `plan-reviewer` porównuje cały plan z `intent.md` i zgłasza wszystko, co zgubiono, dodano lub zniekształcono.
9. Odpowiedź na sprzeczność z kodem, na brakującą decyzję i uwagi przy odrzuceniu planu zmieniają plan, także jego wymagania, i trafiają na koniec `intent.md`.
10. Gdy zmiana jest za duża, a użytkownik zgodzi się na podział, `plan-writer` przenosi część wymagań do `phases.md` jako następną fazę. Skrypt porządkuje numery, a na końcu `intent.md` dochodzi zdanie, co odłożono.

### Build
11. Skrypt wycina plik każdego zadania w całości z planu. Plik zawiera:
    - tytuł, będący też tytułem commita, oraz pola zadania z `DoD` i `Verify`;
    - pełny tekst pokrytych wymagań;
    - w całości `Out of scope`, `Must not change`, `Decisions`, `Constraints`, `Root cause` i `Assumed`;
    - kontrakty wskazujące pokryte wymaganie oraz kontrakty bez wskazania;
    - makietę i wyniki zadań blokujących.
12. Kontrakt wymusza recenzję tylko tego zadania, w którego pliku się znajduje. Pozostałe reguły pomijania recenzji się nie zmieniają: brak testu dla punktu `DoD` nadal ją wymusza.
13. W zadaniach pominiętych dzięki testom `final-reviewer` sprawdza też, czy test naprawdę dowodzi punktu `DoD`.
14. Agenci końcowi (recenzja, QA, pamięć, reguły, checki, podsumowanie, rozszerzenia) czytają plan zamiast speca.
15. Po zamknięciu buildu `plan.md` zostaje obok `intent.md`, a numery `R<n>` w `outcome.md` i plikach QA odnoszą się do niego.
16. Rozpoczęty build i zatwierdzony plan z linią `Spec:` da się dokończyć na `spec.md` według starych zasad. Sam `spec.md` bez planu nie jest obsługiwany.

### Wybór ścieżki
17. `intent` proponuje „Plan -> Build", „Short plan -> Build", „Build now" i, gdy pasuje, „Prototype". Przy fazach „Build now" jest ukryte, jak dziś.
18. `fixer` po udowodnieniu błędu kieruje tylko do Simple. Opcja Full znika.

### Bez zmian w P1
- Simple i „Build now" działają jak dziś, poza nazwą `intent.md`. W Simple `phases.md` nadal zapisuje `simple.sh`.
- Mappery, kontrole `plan.sh`, zapisy ADR, limity wielkości, równoległe zadania i wznawianie buildu.
- Liczba recenzji planu w pętli.
- `code-review` nie dostaje planu ani makiety w ścieżce Full.
- Archiwalne `spec.md` i `understanding.md` zostają na miejscu, a `memory-editor` nadal potrafi z nich korzystać.

## P2 - Faza uzupełniająca z nierozwiązanych problemów
1. Build naprawia tylko uwagi `Critical` z `final-reviewer` i `important` z `code-review`. Dotyczy to Full i Simple, przy czym w Simple jest tylko `code-review`.
2. Uwagi `Minor`, `pre_existing` i `nit` nie są naprawiane i nie tworzą fazy. Zostają tylko w `outcome.md`.
3. Gdy po buildzie zostają nierozwiązane problemy, skrypt sam dopisuje fazę uzupełniającą na końcu `phases.md` i commituje ją przy zamknięciu. Tworzy plik, gdy go nie ma.
4. Do fazy trafiają:
    - uwagi `Critical` i `important`, których nie udało się naprawić;
    - testy, które nadal nie przechodzą po naprawach i nie są uznane za stary błąd;
    - kroki zatrzymane przez użytkownika;
    - zadania zapisane bez recenzji (`unreviewed`), tylko w Full;
    - pliki w konflikcie.
5. Nie trafiają do niej: decyzje koderów, uwagi obalone dowodem, stare błędy testów i rozbieżności z planem.
6. Gdy faza uzupełniająca już istnieje i nie jest zbudowana, kolejne buildy dopisują do niej. Build samej fazy uzupełniającej działa według tych samych reguł.
7. Komunikat końcowy podaje gotowe `/viber:intent <outcome>`. Wpisy fazy są już ustalone, więc wywiad pyta tylko o to, co wymaga decyzji. Budowę uruchamia użytkownik.
8. Wstrzymane zadania i niedokończone etapy działają jak dziś: ich faza zostaje niezbudowana i jest powtarzana.
9. „Build now" zostaje bez zmian: już dziś naprawia tylko `important` i nie tworzy faz.

## Poza zakresem
- Usunięcie lub uproszczenie Simple.
- Skracanie pętli recenzji planu.
- Automatyczne planowanie i budowanie fazy uzupełniającej.

## Odrzucone
- Numerowane punkty i podpunkty w `intent.md`: tekst w issue byłby mniej czytelny.
- Jeden krok planowania bez wymagań przed mapowaniem: skrypt nie sprawdziłby, czy mapa kodu obejmuje każde wymaganie.
- Kasowanie planu po buildzie.
- Odrzucanie buildów ze starszej wersji.
- Budowanie fazy uzupełniającej od razu: zmieniałoby kod według planu, którego nikt nie zatwierdził.
- Naprawianie lub odkładanie do fazy uwag `Minor`, `pre_existing` i `nit`: recenzja zawsze coś znajdzie.
- Naprawianie samych `Critical`: `code-review` nie używa tego poziomu, więc jego prawdziwe błędy zostawałyby w kodzie.

## Fakty sprawdzone
- `viber/skills/spec/scripts/spec-paths.sh` obsługuje też `intent`, więc musi przetrwać usunięcie skilla `spec`. Dziś drukuje już ścieżkę `intent:` do pliku roboczego, więc nazwy się pokrywają.
- `viber/skills/planner/scripts/lib/plan-check.ts` odrzuca dziś każdą dodatkową sekcję nad `## Tasks`, a `landedText` w `plan-run.ts` pomija nieznaną treść.
- `viber/skills/spec-implementor/scripts/lib/build-close.ts` usuwa przy zamknięciu katalog `work/` razem z planem i ma na stałe wpisaną ścieżkę `spec.md` w poleceniach dla agentów.
- Ten sam plik proponuje dziś dalszy krok po ukończonym buildzie tylko dla linii `- tests |` i kroków zatrzymanych przez użytkownika.
- Full i Simple naprawiają dziś wszystkie uwagi `code-review` poza `nit`, także `pre_existing`.
- Znacznik komentarza w issue zawiera ścieżkę pliku. Komentarze starych zmian zostają bez aktualizacji.
- `state.json` musi dać się wznowić w nowszej wersji: pól nie wolno usuwać ani zmieniać im nazw.

## Assumed
- Dwa kroki `plan-writer` zmieszczą się w obecnym limicie kontekstu agenta także przy dużych zmianach.
