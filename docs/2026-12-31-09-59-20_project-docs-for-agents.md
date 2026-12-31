# Handoff: dokumenty projektu dla agentów zamiast strategicznego designu w viberze

Date: 2026-12-31 | Branch: main

## Gdzie patrzeć
- `docs/specs/2026/2026-12-30-21-02-21_strategic-design-architect/P1/` - `intent.md`, `plan.md`, `outcome.md` - opis wycofanego podejścia: krok Design w `intent` i skill `/viber:architect`. Usunięte w commicie `3b966161`; treść: `git show 3740860b:<ścieżka>`.
- `.temp/viber/bd344ac0-a09c-4abd-9432-4030ef0bfb2f/strategic-design-backup/` - `uncommitted.patch` (względem commita `3740860b`) i `prompts-architect/` - kopia niezacommitowanych poprawek tego podejścia. Katalog lokalny.
- Commity `a304cc3e`..`f7f7327c` - zacommitowana część wycofanego podejścia; `f9bad61f` (v2.1.4) to stan sprzed niego.
- `viber/skills/intent/SKILL.md` - wywiad, przywrócony do stanu z `f9bad61f`.
- `viber/CLAUDE.planner.md` - zależności między plikami planowania, także przywrócony.

### Pliki dokumentacji i ich znaczenie
Nazwy są konwencjami społeczności, nie standardem Anthropic.

| Plik | Znaczenie | Czego nie wpisywać |
|---|---|---|
| `CLAUDE.md` | Krótki plik wejściowy, ładowany zawsze: komendy, pułapki, wskazania "kiedy czytać który dokument". Cel: poniżej 200 linii | Treści pozostałych dokumentów, rzeczy widocznych w kodzie |
| `ARCHITECTURE.md` | Mapa systemu: problem w skrócie, główne moduły i relacje, granice, niezmienniki (zwłaszcza "X nigdy nie zależy od Y"), zagadnienia przekrojowe | Działania wnętrza modułów, linków do kodu (podawać nazwy), rzeczy często zmiennych |
| `SECURITY.md` | Dla ludzi: wspierane wersje i zgłaszanie podatności (rola na GitHubie). Dla agentów: niezmienniki autoryzacji, izolacji danych, sekretów, redakcji danych | Ogólników typu "waliduj dane" |
| `THREAT_MODEL.md` | Wydzielony model zagrożeń większego projektu: zakres, granice zaufania, przeciwnik, co system gwarantuje, a czego nie. Przykład: Apache Struts | - |
| `PRODUCT.md` (u OpenAI `PRODUCT_SENSE.md`) | Osąd produktowy, którego nie da się wywnioskować z kodu: główny użytkownik, jego zadanie, największa frustracja, próg jakości, reguły produktu, wzorce zakazane | Backlogu, marketingu, niepotwierdzonych decyzji podanych jako fakty |
| `GLOSSARY.md` lub `CONTEXT.md` | Kanoniczne terminy domenowe, przeciw rozjeżdżaniu się nazw | - |
| `TESTING.md` | Uruchamianie testów, fixture'y, konwencje | - |
| `DESIGN.md` | Wygląd UI: tokeny, wzorce komponentów, zalecenia i zakazy. Nie dotyczy architektury kodu. Google ma otwarty format (alfa) | - |
| `REVIEW.md` | Co w review zawsze sprawdzać, a co pomijać | - |
| `CONTRIBUTING.md`, `CODING_STANDARDS.md` | Zasady gita, PR, wydań i kodu | - |
| `RELIABILITY.md`, `QUALITY_SCORE.md`, `tech-debt-tracker.md` | Pliki z układu OpenAI dla dużych systemów: niezawodność, ocena jakości, dług techniczny. Znaczenie odczytane z nazw, treści nie sprawdzono | - |
| `.claude/rules/*.md` z polem `paths` | Reguły ładowane dopiero przy pracy z pasującym plikiem | - |

`README.md`, `CHANGELOG.md` i `llms.txt` są dla ludzi lub odbiorców zewnętrznych; przewodnik BMad odradza ładowanie ich do kontekstu kodowania.

### Źródła
- https://code.claude.com/docs/en/memory i https://code.claude.com/docs/en/best-practices - co ładuje się automatycznie, rozmiar, importy
- https://matklad.github.io/2021/02/06/ARCHITECTURE.md.html - `ARCHITECTURE.md`
- https://openai.com/index/harness-engineering/ - pełny układ `docs/`
- https://docs.bmad-method.org/tips/repo-docs-for-agents/ - lista plików w trzech poziomach
- https://walkinglabs.github.io/learn-harness-engineering/en/resources/openai-advanced/repo-template/docs/PRODUCT_SENSE - szablon pliku o produkcie
- https://raw.githubusercontent.com/apache/struts/main/THREAT_MODEL.md - model zagrożeń (szkic)
- https://cheatsheetseries.owasp.org/cheatsheets/Secure_Coding_with_AI_Cheat_Sheet.html - ochrona plików instrukcji
- https://oreilly.com/radar/coding-agents-love-decision-records/ - ADR-y z agentami
- https://arxiv.org/html/2602.11988 i https://arxiv.org/html/2601.20404v2 - pomiary wpływu plików kontekstowych

## Co zrobione
- Zebrano rekomendacje dla dokumentów (tabela wyżej). Ustalenia:
  - Dokumentacja Claude Code nie wymienia `ARCHITECTURE.md`, `SECURITY.md` ani `PRODUCT.md` wśród plików ładowanych automatycznie. `@import` nie oszczędza kontekstu, więc lepsza jest ścieżka z warunkiem, kiedy czytać.
  - arXiv 2602.11988: pliki kontekstowe podnoszą koszt średnio o ponad 20% bez ogólnej poprawy skuteczności; pisane przez ludzi wypadają lepiej niż generowane przez LLM; przeglądy repozytorium nie pomagają.
  - arXiv 2601.20404: mediana czasu z `AGENTS.md` niższa o 29%, ale tylko Codex i bez oceny poprawności.
  - OWASP: pliki instrukcji traktować jak konfigurację krytyczną dla bezpieczeństwa.
- Wycofano z drzewa roboczego strategiczny design: skill i agenta `architect`, ich testy i prompty, krok Design oraz wymuszoną pełną ścieżkę w `intent`, wpisy w `README.md`, `docs/viber-flow.svg`, `viber/CLAUDE.planner.md` i `.claude/checks/findings.md`. Pliki odpowiadają `f9bad61f`, wyszukiwanie poza `docs/specs` nie znalazło pozostałości. Zacommitowane jako `3b966161`, bez pusha.

## Decyzje
- Strategiczny design w dotychczasowej postaci znika z vibera - użytkownik zmienia podejście.

## Otwarte problemy
- Nowe podejście nie zostało opisane. Związek z dokumentami z tabeli wynika tylko z prośby o ich zapisanie w handoffie; rozstrzygnie użytkownik.
- `PRODUCT.md` ma najsłabsze podstawy: tylko szablony i blogi, ale tworzy go na przykład bardzo popularny skill `impeccable`.
