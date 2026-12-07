Invoke the viber:spec-implementor skill to implement this plan.

# Podziały według czytelnika (faza P2)

Spec: docs/_specs/2026-12-07-13-21-47_split-rules-by-reader/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/vast-wondering-cascade-of-e11efd6e-606b-45b8-a4a4-813bfa3991da.md

## Order

- Wave 1: T1, T3, T4
- Wave 2: T2

## Tasks

### T1 - Przenieś reguły Parts skilla intent do references/parts.md
Delivers: Skill `intent` niesie w ciele tylko warunek podziału na części i wskazanie pliku, a reguły podziału czyta dopiero wtedy, gdy warunek zachodzi.
Covers: R1, R2, R4, D1, D4
Files: viber/skills/intent/SKILL.md, +viber/skills/intent/references/parts.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Plik `viber/skills/intent/references/parts.md` istnieje w kształcie z R4 (nagłówek według D4), a jego pięć punktów zgadza się znak w znak z pięcioma punktami sekcji `## Parts` skilla sprzed zadania.
- W `viber/skills/intent/SKILL.md` nagłówek `## Parts` stoi na dotychczasowym miejscu (D1), pod nim jest dokładnie jedna linia w brzmieniu z R2, a poza tą sekcją plik nie różni się od stanu sprzed zadania (R1).
Verify: grep -c "references/parts.md" viber/skills/intent/SKILL.md => 1

### T2 - Przenieś reguły Next phase skilla intent do next-phase.md
Delivers: Skill `intent` niesie w ciele tylko warunek wywołania ze ścieżką `outcome.md` i wskazanie pliku, a reguły następnej fazy czyta dopiero przy takim wywołaniu.
Covers: R1, R3, R5, D1, D4
Files: viber/skills/intent/SKILL.md, +viber/skills/intent/references/next-phase.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Plik `viber/skills/intent/references/next-phase.md` istnieje w kształcie z R5 (nagłówek według D4), a jego cztery punkty zgadzają się znak w znak z czterema punktami sekcji `## Next phase` skilla sprzed zadania.
- W `viber/skills/intent/SKILL.md` nagłówek `## Next phase` stoi na dotychczasowym miejscu (D1), pod nim jest dokładnie jedna linia w brzmieniu z R3, a poza tą sekcją plik nie różni się od stanu sprzed zadania (R1).
Verify: grep -c "references/next-phase.md" viber/skills/intent/SKILL.md => 1

### T3 - Podaj mapperowi reguły trybu plikiem z linii lens
Delivers: Przebieg agenta `plan-mapper` dostaje w linii `lens:` ścieżkę pliku z regułami jednego trybu i czyta tylko ten plik, zamiast nieść w prompcie reguły obu trybów.
Covers: R1, R6, R7, R8, R9, R10, R11, D2, D3, D4
Files: viber/agents/plan-mapper.md, viber/skills/planner/SKILL.md, +viber/skills/planner/references/lens-code.md, +viber/skills/planner/references/lens-tests.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Plik `viber/skills/planner/references/lens-code.md` (nazwa według D3) istnieje w kształcie z R6: po nagłówku (D4) jego treść zgadza się znak w znak z całą treścią sekcji `## lens: code` agenta sprzed zadania.
- Plik `viber/skills/planner/references/lens-tests.md` (nazwa według D3) istnieje w kształcie z R7: po nagłówku (D4) jego treść zgadza się znak w znak z treścią sekcji `## lens: tests` agenta sprzed zadania, bez linii zwrotu `MAP:`, która według R8 zostaje w agencie.
- `viber/agents/plan-mapper.md` ma tylko części wymienione w R8: nie ma w nim sekcji `## lens: code` ani `## lens: tests`, pierwsze dwa zdania wstępu brzmią jak w R9, zdanie o czytelniku mapy stoi raz i brzmi jak w R10 (D2), a frontmatter, nagłówek, dalsza część wstępu i linia zwrotu nie różnią się od stanu sprzed zadania (R1).
- W kroku "1. Map" pliku `viber/skills/planner/SKILL.md` wysyłka mappera podaje obie wartości `lens:` z R11, a poza tymi dwiema wartościami plik nie różni się od stanu sprzed zadania (R1).
Verify: grep -c "lens-code.md" viber/skills/planner/SKILL.md => 1

### T4 - Usuń sekcję Automation z qa-format.md
Delivers: Czytelnik `viber/references/qa-format.md` nie dostaje opisu sekcji `## Automation`, tylko zakaz jej pisania w liście never-write.
Covers: R1, R12, R13, R14, D5, D6
Files: viber/references/qa-format.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- W `viber/references/qa-format.md` nie ma sekcji `## Automation` w żadnej z części, które wymienia R12.
- Sekcja `## Never write these` ma trzy punkty, a trzeci, ostatni, brzmi jak w R13 (D5).
- Akapit pod szablonem handoffu kończy się jak w R14 (D6), a poza miejscami z R12, R13 i R14 plik nie różni się od stanu sprzed zadania (R1).
Verify: grep -c "the e2e run adds it" viber/references/qa-format.md => 1
