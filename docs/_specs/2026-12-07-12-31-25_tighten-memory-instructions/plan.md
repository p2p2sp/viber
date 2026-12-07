Invoke the viber:spec-implementor skill to implement this plan.

# Zwięzłe instrukcje pamięci i uruchamiania testów (P1)

Spec: docs/_specs/2026-12-07-12-31-25_tighten-memory-instructions/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/luminous-napping-pnueli-of-afe2950c-83d0-4196-a408-a0a4e1772971.md

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5

## Tasks

### T1 - Skróć referencję test-run.md bez powtórzeń i narracji
Delivers: Agent czytający `test-run.md` dostaje każdą regułę uruchamiania poleceń raz, w trybie rozkazującym, bez zdań o czytelnikach pliku, w tych samych pięciu sekcjach.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R24, D1
Files: viber/references/test-run.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Zdanie cytowane w R4 nie stoi w `viber/references/test-run.md`.
- Komentarz arytmetyczny i zdanie objaśniające cytowane w R5 nie stoją w pliku.
- Każdy z dwóch przypadków nazwanych w R6 jest powiedziany w pliku dokładnie raz.
- Zakaz cięcia logu stoi jako dwie instrukcje z R7, każda raz; zdanie zbiorcze cytowane w R7 nie stoi w pliku, a zdanie o ścieżce logu cytowane w R7 stoi bez zmian.
- To, że reguły pliku obowiązują także drugi przebieg, jest powiedziane w pliku raz (R8).
- Zdania cytowane w R9 stoją w trybie rozkazującym, a fakt z R9, po którym agent rozpoznaje stan, stoi dalej.
- Plik ma mniej bajtów niż w HEAD (R24) i zachowuje pięć sekcji z R10, oba bloki Bash bajt w bajt, liczby i trzy warunki z R11; poza cięciami z R4-R8 i trybem z R9 jego treść jest bez zmian (R1, R2, R3).
Verify: grep -c "Read by the agents that run a test or build command" viber/references/test-run.md => 0

### T2 - Usuń zdania wstępne i powtórzenie z referencji claude-md
Delivers: Referencje `claude-md-nodes.md` i `claude-md-root.md` zaczynają się od reguł, bez zdań wstępnych, a `claude-md-root.md` nie powtarza w sekcji Principle treści sekcji Never.
Covers: R1, R2, R12, R14, R15, R16, R24, D1, D3
Files: viber/references/claude-md-nodes.md, viber/references/claude-md-root.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Zdanie wstępne cytowane w R12 nie stoi w `viber/references/claude-md-nodes.md`, a sekcje nazwane w R14 mają nazwy i treść bez zmian.
- Oba zdania cytowane w R15 nie stoją w `viber/references/claude-md-root.md`, a sekcje nazwane w R16 mają nazwy bez zmian, `Contents` pozycje 1-5 i `Setup prompt` tekst bez zmian (D3).
- `viber/references/claude-md-root.md` ma mniej bajtów niż w HEAD (R24); poza cięciami z R12 i R15 treść obu plików jest bez zmian (R1, R2).
Verify: grep -c "Descriptions of the technology stack" viber/references/claude-md-root.md => 0

### T3 - Przenieś regułę couplingu do claude-md-nodes.md
Delivers: Definicja couplingu, jego ocena po całym repozytorium i definicja couplingu strzeżonego stoją raz, w sekcji `## Couplings` referencji `claude-md-nodes.md`; agenci `memory-editor` i `memory-writer` mówią już tylko, co robią z couplingiem strzeżonym i niestrzeżonym.
Covers: R1, R2, R3, R13, R14, R19, R21, R22, R23, R24, R25, D1, D2
Files: viber/references/claude-md-nodes.md, viber/agents/memory-editor.md, viber/agents/memory-writer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/references/claude-md-nodes.md` ma sekcję `## Couplings` z trzema liniami z R13, w brzmieniu z sekcji Couplings agenta `memory-editor`, z jedyną zmianą zwrotu, którą R13 nazywa; sekcje nazwane w R14 mają nazwy i treść bez zmian.
- Sekcja Couplings w `viber/agents/memory-editor.md` ma dokładnie dwie linie cytowane w R19, żadna z trzech linii z R13 nie stoi już w tym pliku (R25), a zdanie cytowane w R21 stoi w punktach otwierających bez zmian.
- Punkt sekcji Scope w `viber/agents/memory-writer.md` zaczynający się od "Before you write a coupling" mówi tylko to, co R22 podaje, ze wskazaniem sekcji Couplings pliku `<refs>/claude-md-nodes.md`; punkt sekcji What leaves nazwany w R22 stoi bez zmian.
- Każde wskazanie na Couplings w zdaniach, które zostały w `memory-editor` i `memory-writer` (przykłady w R23), prowadzi do miejsca, w którym ta treść stoi po przeniesieniu (R23).
- Fragment definicji couplingu cytowany w R25 stoi w dokładnie jednym pliku pod `viber/`.
- `viber/agents/memory-editor.md` i `viber/agents/memory-writer.md` mają mniej bajtów niż w HEAD (R24); poza R13, R19, R22 i poprawkami wskazań z R23 treść trzech plików jest bez zmian (R1, R2, R3).
Verify: grep -rl "a label and its uses, a constant and its copies" viber => jedna linia: viber/references/claude-md-nodes.md

### T4 - Przenieś reguły roota do referencji memory-root.md
Delivers: Reguły briefu `mode: root` i `root: verify` stoją w nowej wspólnej referencji `memory-root.md`, a agent `memory-editor` wskazuje ją jedną linią i czyta tylko przy takim briefie.
Covers: R1, R2, R3, R17, R18, R23, R25, D1, D4
Files: +viber/references/memory-root.md, viber/agents/memory-editor.md
Blocked-by: T3
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/references/memory-root.md` istnieje i zawiera cztery reguły z R17 w brzmieniu z agenta `memory-editor`, zmienione tylko tam, gdzie R23 wymaga poprawki wskazania.
- Każde wskazanie na sekcję lub plik w zdaniach stojących w `viber/references/memory-root.md` (przykłady w R23) prowadzi do miejsca, w którym ta treść stoi po T3 i po tym przeniesieniu (R23).
- W `viber/agents/memory-editor.md` w miejsce czterech reguł z R17 stoi jedna linia z R18, a żadne zdanie przeniesione do `memory-root.md` nie stoi już w agencie (R25).
- W `viber/agents/memory-editor.md` stoją dalej trzy rzeczy, które R18 każe zostawić, a poza R17, R18 i poprawkami wskazań z R23 treść agenta jest bez zmian (R1, R2, R3).
Verify: grep -c "memory-root.md" viber/agents/memory-editor.md => 1

### T5 - Usuń dwa powtórzenia wewnętrzne z memory-editor
Delivers: Agent `memory-editor` mówi raz, że linia bez dowodu jest cięta, i raz, z jakich źródeł `mode: rewrite` bierze fakty.
Covers: R1, R2, R20, D1
Files: viber/agents/memory-editor.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- W punkcie `mode: update` pliku `viber/agents/memory-editor.md` nie stoi ostatnie zdanie cytowane w R20, a zdanie sekcji Proof cytowane w R20 stoi bez zmian.
- Punkt `mode: rewrite` nie ma końcowego wyliczenia cytowanego w R20, jego wskazanie na źródła punktu `mode: update` stoi dalej, a poza tymi dwoma cięciami treść pliku jest bez zmian (R1, R2).
Verify: grep -c "A line with no proof is still cut" viber/agents/memory-editor.md => 0
