# Wspólne zrozumienie: poprawki po fazie P1

Faza: P2 - Fix what the builds left unresolved, bez dalszego podziału
Wynik poprzedniej fazy: `docs/specs/2026/2026-12-31-11-41-29_lint-dead-code-boundaries/P1/outcome.md`

## Problem

Poprawka `ci-order` proponowana przez audyt (`viber/agents/guardrails.md:24`) może pozwolić zmergować pull request bez uruchomienia ciężkich testów. Gdy wymaganym checkiem jest tylko `e2e`, a `lint` padnie, GitHub pomija `e2e` i liczy pominięty job jako zaliczony.

## Wymagane zachowania

1. Każda poprawka `ci-order`, która dodaje `needs:`, podaje w polu `Fix:` raportu warunek: jeśli ciężki job jest wymaganym checkiem, każdy szybki job z jego `needs:` też musi nim być, bo GitHub liczy pominięty job jako zaliczony.
2. Agent nie sprawdza ochrony gałęzi i nie twierdzi, że zna jej ustawienia.
3. Lista plików, które agent czyta (`viber/agents/guardrails.md:13`), obejmuje konfigurację testów.
4. Zdanie zamykające setup (`viber/skills/setup/SKILL.md:92`) brzmi: `The audit found gaps. To close them, run:`.
5. `README.md:136` mówi, że setup kończy się poleceniem `/viber:intent`, gdy audyt znajdzie lukę („when it finds a gap”), a nie tylko gdy brakuje zabezpieczenia.
6. Reguła `core-adapters` w `biome.json` obejmuje pliki `.ts` w `scripts/lib/` i we wszystkich jego podkatalogach oprócz `adapters/`. Import adaptera z `scripts/lib/sub/x.ts` jest błędem lintu.

## Bez zmian

- Linia `GAP:` i jej limit 12 słów: warunku o wymaganych checkach w niej nie ma.
- Zakaz `always()` i `!cancelled()` na ciężkim jobie oraz pozostałe zasady `ci-order`.
- Importy typów w miejscu użycia (`import("./adapters/fs.ts").A`) pozostają niewykrywane i nie dopisujemy tego w kodzie.
- Pozostałe dwie granice w `biome.json` i workflow CI tego repo.

## Założone, niepotwierdzone

- Biome przyjmuje w `includes` sekcji `overrides` wykluczenie `!viber/**/scripts/lib/adapters/**`. Trzeba to sprawdzić na pliku próbnym podczas budowy.
- Zachowanie GitHuba przy pominiętych jobach pochodzi z cytatu dokumentacji w `outcome.md` fazy P1, w tej sesji go nie sprawdzano.
