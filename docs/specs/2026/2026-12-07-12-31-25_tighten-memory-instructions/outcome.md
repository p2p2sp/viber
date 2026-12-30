# Outcome: Zwięzłe instrukcje pamięci i uruchamiania testów (P1)

## Summary

Delivered: faza P1, wszystkie 5 zadań zrobione i zacommitowane (T1-T5). Referencja `test-run.md` bez narracji o czytelnikach i powtórzeń, z trybem rozkazującym (R4-R11); `claude-md-nodes.md` i `claude-md-root.md` bez zdań wstępnych, a `claude-md-nodes.md` z sekcją `## Couplings` (R12-R16); nowa referencja `memory-root.md` z regułami `mode: root` i `root: verify` (R17); `memory-editor` z jedną linią-wskaźnikiem, dwiema liniami Couplings i bez powtórzeń wewnętrznych (R18-R21); `memory-writer` z punktem o couplingu skróconym do wskazania na Couplings (R22).
Not delivered: none (R23 jest spełnione tylko częściowo: dwie poprawki wskazań w `memory-root.md` zostały krytycznymi uwagami końcowego przeglądu, patrz Next).
Spec drift: none
Next: (1) `viber/references/memory-root.md:6`: zdanie o `missing:` zgubiło poprzednik "it", agent może zapisać linie `missing:` do roota zamiast do `note:`; nazwać plik `note:`. (2) `viber/references/memory-root.md:3`: "by the rules of Proof" nie wskazuje miejsca, bo sekcja Proof stoi w `memory-editor`; wskazać ją wprost. (3) Uwaga Minor: pierwsze zdanie `test-run.md` przeformułowane poza wyjątkami R3. (4) Testy FAIL po 2 rundach napraw: `tests/scripts/pr-facts.test.ts` (cztery przypadki, EPERM symlink i `undefined.split` w `runWithNode` na Windows) i `tests/skills/setup/scripts/branching.test.ts` (niezgodność `C:/` i `C:\` w RESET_ASK); notatki uznają je za wcześniej istniejące, diff dotyka tylko markdown. (5) `rules-writer` zwrócił LOST: reguły nie zostały zaktualizowane. (6) Fazy P2 i P3 czekają na kolejne przebiegi.

## Tasks

- T1 - Skróć referencję test-run.md bez powtórzeń i narracji: done 3bcfaa1
- T2 - Usuń zdania wstępne i powtórzenie z referencji claude-md: done f2505d0
- T3 - Przenieś regułę couplingu do claude-md-nodes.md: done 3edba6c
- T4 - Przenieś reguły roota do referencji memory-root.md: done 0ba23de
- T5 - Usuń dwa powtórzenia wewnętrzne z memory-editor: done 32cb6f4

## Notes

### Close

- final review | Minor | viber/references/test-run.md:3 | The opening sentence was reworded into a new imperative ("Follow these rules for every such command you run."). It is not one of the three R9 sentences or another R3 exception. It has no effect on behaviour.
- final review | malformed | Critical | viber/references/memory-root.md:6 | R23 | The `mode: root` sentence moved from the Note section of `memory-editor` kept its pronoun, and the pronoun lost its antecedent (the `note:` file). In `memory-root.md` the sentence before it is about the root `CLAUDE.md`, so "it" now reads as the root file. The agent can then write the `missing:` lines into the root `CLAUDE.md` instead of the note. The script reads them only from the note.
    viber/references/memory-root.md:5: "- In `mode: root` the file is the root `CLAUDE.md` you create: ..."
    viber/references/memory-root.md:6: "- In `mode: root`, it holds `file: CLAUDE.md | <files proving it>` and one `missing: <item>` line per item left out."
    viber/skills/memory/scripts/lib/memory-run.ts:218: "return fs.readFileSync(note, "utf-8").split("\n").filter((line) => line.startsWith("missing: "));"
  | Name the file, for example "In `mode: root`, the `note:` file holds `file: CLAUDE.md | <files proving it>` and one `missing: <item>` line per item left out."
- final review | malformed | Critical | viber/references/memory-root.md:3 | R23 | The moved `mode: root` rule still points to "the rules of Proof". R23 names this pointer as one that must lead to where its content stands, but `memory-root.md` has no Proof section. The section is in `viber/agents/memory-editor.md:20` ("## Proof"). Line 5 of the same file does qualify its own pointer ("the `back: take off:` bullet of `memory-editor`"), so this one was missed, not left on purpose.
    viber/references/memory-root.md:3: "a trap of the root may come from an ADR record, by the rules of Proof."
  | Change it to "by the rules of the Proof section of `memory-editor`".
- tests | failing after 2 repair rounds:
  - Critical | tests/scripts/pr-facts.test.ts | Test | with no node on the PATH the block is today's: no target, no number from the branch name, the question about the target, no message: EPERM, symlink not permitted on Windows | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that writes to stderr and exits non-zero, as one older than 22.18 does on a .ts file, gives the same block with no message: TypeError reading 'split' of undefined at runWithNode (line 261) | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that prints a target and a number and then exits non-zero is a failed node part: the same block: TypeError reading 'split' of undefined at runWithNode (line 261) | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/scripts/pr-facts.test.ts | Test | a node that exits 0 with an empty output gives the same block with no message: TypeError reading 'split' of undefined at runWithNode (line 261) | node --test "tests/scripts/pr-facts.test.ts"
  - Critical | tests/skills/setup/scripts/branching.test.ts | Test | setup asks nothing about a viber.yml that differs from the template only by the group, and asks reset or keep in its place of today for any other difference: path form mismatch, actual "C:/Projects/viber/viber/..." vs expected "C:\\Projects\\viber/viber/..." | node --test "tests/skills/setup/scripts/branching.test.ts"
- rules | the writer returned LOST

## Phases

Fakty wspólne faz:
- Każda reguła zachowuje warunek, zakres i wyjście awaryjne; zachowanie agentów się nie zmienia.
- Metoda: usuwanie powtórzeń i narracji o czytelnikach oraz przenoszenie zdań bez zmiany brzmienia; zmiana słów tylko tam, gdzie faza ją wymienia.
- Zmieniane są tylko pliki pod `viber/agents/`, `viber/skills/` i `viber/references/`. Skrypty i testy bez zmian.
- Główny `CLAUDE.md`, `viber/CLAUDE.md`, `tests/CLAUDE.md`, `docs/` i `.claude/rules/` czekają na osobną zmianę po trzech fazach.
- Bez zmian zostają: akapit o mockupie w `task-coder.md` i `simple-coder.md`, blok `## Questions` w skillu `planner`, `viber/skills/ui-designer/SKILL.md`.
- Referencje i szablony pojedynczych skilli są poza wszystkimi fazami.

### P1 - Pamięć i test-run
- `viber/references/test-run.md` skrócony: bez narracji o czytelnikach, bez powtórzeń, zdania opisowe w trybie rozkazującym, bez podziału pliku.
- `viber/references/claude-md-nodes.md`: bez zdania wstępnego, z nową sekcją `## Couplings`.
- `viber/references/claude-md-root.md`: bez zdania wstępnego i bez zdania powtarzającego sekcję Never; `## Setup prompt` zostaje.
- Nowy plik `viber/references/memory-root.md` z regułami `mode: root` i `root: verify`.
- `viber/agents/memory-editor.md`: jedna linia-wskaźnik zamiast reguł roota, z sekcji Couplings zostają dwie linie, bez powtórzeń wewnętrznych.
- `viber/agents/memory-writer.md`: punkt o couplingu skrócony do wskazania na sekcję Couplings.

### P2 - Podziały według czytelnika
- Skill `intent`: sekcja `## Parts` przechodzi do `viber/skills/intent/references/parts.md`, w ciele zostaje linia z warunkiem i wskazaniem pliku.
- Skill `intent`: sekcja `## Next phase` przechodzi do `viber/skills/intent/references/next-phase.md`, w ciele zostaje linia z warunkiem i wskazaniem pliku.
- Agent `plan-mapper`: reguły trybów przechodzą do `viber/skills/planner/references/map-code.md` i `viber/skills/planner/references/map-tests.md`; agent czyta plik z linii `lens:` w całości przed pracą.
- Skill `planner`: linia wysyłki mappera podaje `lens: <ścieżka pliku>` zamiast `lens: code` i `lens: tests`.
- `viber/references/qa-format.md`: sekcja `## Automation` znika, w `## Never write these` dochodzi jedna linia: sekcji `## Automation` nie pisze się nigdy, dodaje ją przebieg e2e.

### P3 - Przeredagowanie i drobne cięcia
- `viber/agents/simple-reviewer.md` przeredagowany: opis na rozkaz, proza na punkty, zdania mówiące to samo scalone.
- `viber/skills/branch/SKILL.md` przeredagowany tak samo, z zachowaniem 11 fragmentów tekstu przypiętych przez `tests/skills/branch/scripts/branch.test.ts`.
- Proza w `viber/references/qa-format.md` przeredagowana na reguły.
- Kroki 3-4 `viber/skills/simple-plan/SKILL.md` przeredagowane bez powtórzeń.
- Cztery punkty `viber/skills/spec-implementor/SKILL.md` kończące się "it is sent like any other block" scalone w jeden.
- `viber/skills/rules/SKILL.md`: znika opis trybów `update` i `rewrite`.
- `viber/agents/rules-writer.md`: granica zapisu pod `.claude/rules/viber/` powiedziana raz.
- `viber/agents/task-reviewer.md`: "never fails the task" powiedziane raz.
- `viber/skills/implementor/SKILL.md`: skrócony cytat notki harnessu i zakaz ponaglania powiedziany raz.
- `viber/references/testing-strategy.md`: znika zdanie wstępne.
