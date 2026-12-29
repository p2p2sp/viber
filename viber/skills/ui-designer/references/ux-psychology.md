# UX psychology for conversion and onboarding

Make the user's next action obvious, valuable and worth finishing: apps fail on decision friction, not ugliness.

## Smart defaults

- Pre-fill every field with the most common sensible choice, so the task becomes "accept or correct"; replace open inputs with a small closed set; ask 5 questions, not 20.
- Put the payoff in the CTA itself: "See 12 results", not "Search".
- Mobile: choices as large tap-ready chips. Web/SaaS: pre-fill from known data (country from IP, recommended plan, most common billing cycle).
- Avoid: defaults that serve the metric against the user (pre-checked upsells, marketing consents, hidden auto-renewal).

## Endowed progress + goal gradient

- Never show 0%: count an already-performed action (account created, email confirmed) as step 1 and start the bar at 20-30%.
- Mobile: 3-5 screen flows with a visible "step 2 of 4" and auto-save. Web/SaaS: activation checklist with one item already checked; multi-step forms with a progress indicator and draft save.
- Avoid: a head start tied to no real action.

## Zeigarnik effect - the visible gap

- Make the incomplete state visible and specific, tied to real user value: "Profile 70% complete, finish 2 steps" with the remaining items listed, an "X/Y done" badge, a setup checklist on the home screen or dashboard, sparing push reminders.
- Avoid: artificial forever-open states.

## Reciprocity - value before signup

- Demonstrate concrete value before asking for anything: run the core flow without an account and ask at save/sync, an interactive demo, an immediate visible result.
- Frame the signup CTA as keeping value ("Save your report"), not unlocking it ("Register to view").
- Avoid: blurred "results locked" screens at entry; promised value that turns out gated after signup.

## IKEA effect - light investment

- Invite a light, meaningful investment early (name, goals, palette, workspace setup, data import), only input that visibly changes the product afterward.
- Avoid: questions that change nothing, forced busywork.

## Loss aversion + anchoring

- At conversion points (a trial-end message included) state exactly what the user loses - access, data, progress, discount - instead of listing features, only when the loss is real.
- Never show a price in isolation: yearly next to monthly with "save X%", a highlighted reference plan, a per-day breakdown, the $50 add-on shown after the $1,900 product.
- Avoid: anything the ethics rules below ban; this principle sits closest to dark patterns.

## Escape hatches

- Every multi-step flow has a visible way out: "Skip" / "Do this later" on each non-essential step, and a working back/close that preserves entered data.
- Never force users through steps that do not apply to them: gate optional steps behind the user's own choices.
- A skipped step stays resumable from the activation checklist, and an interrupted flow resumes where it stopped.

## Hard ethics rules (never do)

1. Fake urgency: countdown timers or "offer ends in 5 min" that do not really expire.
2. Fake scarcity: "2 spots left" when untrue.
3. Fake progress: a bar tied to no real action.
4. Fake results, reviews or social proof.
5. Misleading anchors or fake strikethrough prices.
6. Defaults that work against the user: hidden consents, hidden auto-renewal.
7. Forced excess effort only to lock the user in.

Litmus test: if a technique works only because the user does not know something or is misled, it is a dark pattern.

## Citing studies

- Choice overload (the jam study): "fewer choices can help under specific conditions", never a general law; a 2010 meta-analysis found a mean effect near zero.
- Loss aversion: "losses feel about twice as strong as gains"; the exact multiplier varies.
- Never cite the "e-book conversion rose from ~22% to ~48%" story: no traceable source.
