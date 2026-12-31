# Lint, martwy kod i granice importów w repo viber

## Cel

CI ma wykrywać błędy, które przechodzą przez `tsc`: podejrzane konstrukcje, nieużywane eksporty i pliki oraz importy łamiące zapisane granice.

## Wymagane zachowania

1. **Zależności**: `package.json` i `package-lock.json` dostają w `devDependencies` `@biomejs/biome` w dokładnej wersji `2.6.12` oraz `knip` `^6.59.0`.
2. **Lint**: nowy `biome.json` w katalogu głównym obejmuje `viber/**/*.ts`, `viber/**/*.mts`, `tests/**/*.ts` i `.claude/checks/**/*.mts`. Formatter i `assist` są wyłączone. Reguły to `"preset": "recommended"`, bo pole `recommended` jest w tej wersji przestarzałe.
3. **Reguły wyłączone w całym repo**: `noVoidTypeReturn`, `noEmptyCharacterClassInRegex`, `noTemplateCurlyInString`, `noNonNullAssertion`, `noAssignInExpressions`, `noCommaOperator`, `useTemplate`, `noControlCharactersInRegex`.
4. **Poprawki w kodzie**: znika pozostałe 20 trafień, bez zmiany działania skryptów: `useIterableCallbackReturn` (7), `noAdjacentSpacesInRegex` (4), `useLiteralKeys` (4), `noShadowRestrictedNames` (2), `noUselessEscapeInString` (2), `noExplicitAny` (1).
5. **Test ścieżki Windows**: `tests/skills/full-implementor/scripts/lib/build-run.test.ts:219` dostaje podwójne `\\` w obu stringach i naprawdę sprawdza `C:\Users\me\plan.md`. Na kopii tak poprawiony test przechodzi, więc `planArgument` się nie zmienia.
6. **Granice importów**: `noRestrictedImports` na poziomie `error` w `overrides`, także dla `import type`, każda z komunikatem nazywającym granicę:
   - `viber/**/scripts/lib/*.ts` nie importuje z `**/adapters/**`; pliki w samym `adapters/` mogą,
   - `viber/skills/*/templates/*.mts` nie ma importów względnych,
   - `.claude/checks/**/*.mts` nie importuje z `viber/`.
7. **Martwy kod**: nowy `knip.json` w katalogu głównym.
   - Wejścia: `viber/scripts/*.ts`, `viber/hooks/scripts/*.ts`, `viber/skills/*/scripts/*.ts`, `viber/skills/*/templates/*.mts`, `tests/**/*.test.ts`, `.claude/checks/defs/*.mts`. `.claude/checks/run.test.mts` knip znajduje sam, a wpisany zgłasza jako zbędny.
   - Zakres: `viber/**/*.{ts,mts}`, `tests/**/*.ts`, `.claude/checks/**/*.mts`.
   - `ignoreExportsUsedInFile` nie jest ustawione.
8. **Zbędne eksporty**: słowo `export` znika przy 26 symbolach używanych tylko we własnym pliku (18 wartości i funkcji, 8 typów). Same symbole zostają.
9. **CI**: job `typecheck` w `.github/workflows/ci.yml` dostaje po `npx tsc` kroki `npx biome lint --error-on-warnings` i `npx knip`. `biome.json` i `knip.json` dochodzą do `paths`.
10. **Komendy w głównym `CLAUDE.md`**: `npx biome lint --error-on-warnings <file>` dla zmienionych plików `.ts` i `.mts` oraz linia `Analysis of the whole repository: npx knip`.

## Co blokuje CI

- Lint: poziomy `error` i `warning`. `info` jest tylko wypisywany.
- knip: każde trafienie.
- Kroki idą po kolei: gdy padnie `npx tsc`, lint i knip się nie uruchomią.

## Poza zakresem

- `release.yml`, skrypty w `package.json`, `tsconfig.json` i treść pluginu inna niż poprawki z punktów 4 i 8.
- Zgodność z granicami inna niż importy, np. rdzenie używające `node:fs` bezpośrednio.

## Sprawdzenie

- `npx tsc`, `npx biome lint --error-on-warnings` i `npx knip` kończą się kodem 0.
- Testy plików zmienionych w punktach 4, 5 i 8 przechodzą.
- Celowo zły import dla każdej z trzech granic daje błąd lintu, a plik, którego nic nie importuje, daje błąd knip. Pliki próbne nie zostają w repo.
