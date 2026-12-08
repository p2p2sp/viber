# Outcome: 2026-12-08-12-35-21_przep-yw-pe-ny

## Summary

Delivered: oba buildy (przepływ pełny i prosty) drukują przed końcową komendą `/viber:intent <outcome>` zdanie wprowadzające: `Phase P<n> is built. Left to build: P<m> - <title>. Run:` po czystym domknięciu z pozostałą fazą (wariant `A phase is left to build. Run:` bez nazw), `The build did not finish. To go on from its outcome, run:` po runie niedomkniętym. Ostatnią linią `END` zostaje sama komenda, a run czysty bez pozostałej fazy nie drukuje nic. Oba etapy (T1, T2) są wykonane, razem z testami i nagłówkami `build.ts` i `simple.ts`.
Not delivered: none
Spec drift: none
Next: nothing

## Stages

- T1 - Przepływ pełny drukuje zdanie wprowadzające przed komendą `/viber:intent`: done
- T2 - Przepływ prosty drukuje te same zdania przed komendą `/viber:intent`, a dokumenty opisują nowe linie: done
