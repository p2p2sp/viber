# Checki: kontrola po pracy codera i jedna linia reguły na check

## Cel
Model ma znać regułę przed pisaniem kodu, a check ma ją egzekwować zaraz po pracy codera. Dziś `/viber:rules` wycina tekst reguły pokrytej checkiem, a naruszenie wychodzi dopiero w końcowym przebiegu testów.

## Kontrola po pracy codera
1. Zapisy przez `Edit`, `Write` i `NotebookEdit` są rejestrowane osobno dla każdego agenta.
2. Gdy `task-coder` lub `simple-coder` kończy z `DONE`, na jego plikach lecą raz checki, których `files` do nich pasują. Dopasowanie globów i pomijanie plików (ignorowane przez git, symlinki, usunięte) jest takie jak w runnerze.
3. Liczy się tylko plik, który ma więcej naruszeń niż w `known`.
4. Przy naruszeniu powrót jest wstrzymany. Coder dostaje id checka, plik, linie z `message`, `why` i polecenie: popraw kod, a jeśli zlecenie wymaga naruszenia, zgłoś `OUTDATED` i zakończ.
5. Drugie zakończenie zawsze przechodzi.
6. `BLOCKED` nie jest wstrzymywany.
7. Checki już zgłoszone w tym buildzie jako `OUTDATED` są pomijane.
8. Uszkodzony check jest pomijany, a pozostałe działają. Po 30 s łącznie lub przy błędzie samego hooka agent przechodzi.
9. Bez `.claude/checks/run.test.mts` hook nic nie robi. Wyłącznika w `viber.yml` nie ma.

## Linia reguły dla każdego checka
10. Check `<id>` ma plik `.claude/rules/viber/check-<id>.md`: `paths:` równe `files` checka i jedna linia nakazu, najwyżej 150 bajtów (bez `paths:`), bez uzasadnienia.
11. `check-writer` dodaje, poprawia i usuwa oba pliki w tym samym kroku: w buildzie, w `/viber:rules check` i przy zamianie reguł na checki.
12. Skrypt sprawdza parę: istnienie, zgodność `paths:` z `files` i limit. Niezgodność cofa writera tak samo jak czerwony przebieg.
13. Cofnięcie zmian writera cofa oba pliki, a commit w buildzie obejmuje oba.
14. `/viber:rules` usuwa pokrytą część reguły z pliku tematycznego dopiero, gdy stoi check ze swoją linią. Część niepokryta zostaje na dzisiejszych zasadach.
15. `/viber:rules update` dopisuje linie istniejącym checkom, które ich nie mają, ale nie przy `build.checks: false`.
16. `rewrite` i usuwanie martwych reguł omijają pliki `check-*.md`. `rules-editor` i `rules-writer` ich nie zmieniają.
17. Pliki `check-*.md` nie liczą się do limitu 20 000 bajtów katalogu ani do 200 bajtów przyrostu na build.

## Bez zmian
- Końcowy przebieg checków zostaje w Full, Simple i „Build now". W „Build now" już działa przed commitem.
- Planner, kontrakt checka i runner się nie zmieniają.
- `check-writer` nadal rozstrzyga zgłoszenia `OUTDATED` na końcu buildu Full i Simple. W „Build now" robi to użytkownik.
- `build.checks: false` nadal wyłącza tylko pisanie checków.

## Poza zakresem
- Kontrola głównej sesji i innych agentów.
- Wykrywanie przez hook zmian zrobionych przez Bash. Łapie je końcowy przebieg.

## Odrzucone
- Checki po każdym `Edit`/`Write`: fałszywe alarmy w połowie zmiany i w fazie red TDD.
- Lista checków dla plannera i pole `rule` w checku: zbędne, gdy reguła zostaje w kontekście.
- Usunięcie końcowego przebiegu: agent może zignorować komunikat, a hook nie widzi zmian przez Bash.
- Wspólny plik reguły dla kilku checków: trudniej sprawdzić zgodność skryptem.

## Fakty sprawdzone
- Hook `SubagentStop` wstrzymuje powrót subagenta i oddaje mu powód w tym samym kontekście. Wejście hooka zawiera `agent_id`, `agent_type`, `stop_hook_active` i `last_assistant_message`.
- Wejście `PostToolUse` zawiera `agent_id`, gdy zapisuje subagent.
- Wczytanie 1000 prostych checków i sprawdzenie nimi 20 plików zajęło 0,22 s.
- Runner dopasowuje pliki przez `posix.matchesGlob`, a `globRegex` pluginu daje inne wyniki (kropki, klamry). Import runnera uruchamia testy.
- Komunikat hooka ponad 10 000 znaków trafia do pliku, a model widzi tylko podgląd.

## Assumed
- `agent_type` agentów pluginu ma postać `viber:task-coder` i `viber:simple-coder`. Próba objęła tylko agenta wbudowanego.
- Harness wstrzykuje regułę z `paths:`, gdy agent czyta pasujący plik, także w subagentach.

---

- Komunikat dla wstrzymanego codera zawsze mieści się w 10 000 znaków: polecenie, tyle naruszeń, ile się zmieści, a przy pominiętych ich liczba i ścieżka do pliku z pełną listą w .temp/viber/.
- Przy '/viber:rules check' i '/viber:rules rewrite' brak lub błąd pliku reguły starego checka, którego uruchomienie nie dotyczy, jest ignorowany: skrypt sprawdza tylko pary checków, których dotyczy uruchomienie, a brakujące linie dopisuje '/viber:rules update'.
