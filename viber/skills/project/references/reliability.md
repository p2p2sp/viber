# reliability

## Lens

How the running system must behave, above all when something fails. A fact belongs here when it says what a user, a caller or the data gets under a failure, or which level the team holds itself to, and a developer could break it without noticing.

It is no runbook: what the system does alone, and the result a recovery must reach, stand here. The steps a person takes (commands, dashboards, contacts, escalation) do not: name the runbook by its path at most.

Pointer condition: before changing a critical path, a call to an external system, a retry, a queue or job, stored data, or logging and alerts

## Read first

- Entry points, routes, job and queue definitions, schedules: the candidate paths, never which ones are critical.
- Clients of external systems, with their timeouts, retries, fallbacks and catch blocks: today's behaviour. A library's default counts only once you know the default of the installed version.
- Writes: transactions, idempotency keys, unique constraints, upserts, dedup on consume. They prove which operation is safe to repeat.
- Signal handlers, shutdown, startup, health checks: what happens to work in hand on a crash or a deploy.
- Deployment and infrastructure files: replicas, restarts, backups. A backup job proves a backup, never a restore.
- Alert rules, SLO files, error tracking setup: a signal exists, not that someone receives it or acts on it.
- Postmortems, incident issues, runbooks: failures that did happen. Ask about these before imagined ones.
- `PROJECT.ARCHITECTURE.md`, `PROJECT.PRODUCT.md`: use their names for modules, external systems and user tasks.

Missing from the repository is not missing from the system: ask about anything a hosting panel may hold.

## Ask

1. Fit, before any other question. Take the form from the evidence and state it with its reason:
   - full: someone depends on it running (a service, a web app with a backend, a scheduled job, a mobile app with sync).
   - short: nothing is operated, but it writes files or data a user would miss, calls the network, or runs unattended (many CLIs, desktop tools, some libraries).
   - none: a pure library, a static site, a local tool that only reads. Recommend no document, offer the short form as the other option. The user agrees: write nothing and end the run.
2. Which paths may not fail, and what is the worst outcome of each? Good: at most 5, each an outcome for someone ("a paid order reaches the warehouse"), ranked. Challenge "everything" and a list of components: ask which one gets fixed first when two are down.
3. For each failure the code handles badly, unclearly or not at all: what must happen? State what the code does today and ask whether that is wanted, tolerated or wrong. Good: what the user sees and what becomes of the work in hand. Challenge "handle it gracefully" and "retry": ask what is shown, and what follows the last attempt.
4. Which level does the team hold itself to on those paths? Held means all three: it is measured now, someone sees a miss, and a miss changes what the team does. Ask what happened at the last miss. Challenge:
   - 100%, "always", "24/7": ask how much failure a month nobody would mind.
   - "99.9%" with no measurement: a wish. Say that 99.9% allows about 43 minutes a month and ask who would notice the 44th.
   - Today's figure offered as the target: ask whether users need it.
   - A contract or a public promise: held even when unmeasured. Record the missing measurement.
5. How much recent data may be lost, how long may recovery take, and when was a restore last carried out? Good: a figure per data set and a restore that happened. Challenge "we have backups" and "the provider does it": ask what was restored, and to where.
6. How does the team learn of a failure on each critical path? Challenge "we have logs": ask who would know within the hour, and which failure only a user would report.
7. Which operations must never run twice, and which must never be dropped? Ask only where the code leaves it open.

Sort every answer about behaviour before writing it:

- The code shows it: state it plainly.
- The code does not do it and the user requires it of new code: an `Intended:` line.
- An idea with no such commitment, or a target that is not held: leave it out and tell the user.
- The code contradicts the user: show the place, then let the user choose between today's behaviour and `Intended:`.

## New project

- Take the form from what will run. The none form holds here too.
- Everything here is intended: drop the sentence on `Intended:` from the opening line, use no marker, and skip the `Check` on it.
- Ask questions 2, 3, 5 and 7 as decisions: what the user gets, what may be lost, what must never run twice. No target can be held yet: write the line for none held, and leave wishes out.
- `Restore` is `never tried`. `Observability`: the signal to build for each critical path.

## Sections

In every section drop a clause or line that does not apply. An unknown one that matters stays as `Not settled: <question>`. Start a line with `Intended:` when the system does not do it yet, and add `Today: <behaviour>` where the difference could mislead. Keep that marker in English.

- Opening line, required: what runs, where, and who depends on it. One sentence. The sentence on `Intended:` stays, translated with the text.
- `Critical Paths`, required: at most 5, most critical first. The outcome, not the steps.
- `Targets`, required in the full form, optional in the short: held targets only, at most 2 a path. None held: the single line `No target is held.`
  - Indicator: good events out of all for requests, freshness or completeness for jobs and pipelines, durability for storage.
  - A promise to outsiders names the promise under `When missed`.
- `Failure Behaviour`, required: one bullet per failure that touches a critical path, at most 12. Cover external systems, and the system's own: crash or deploy in mid-work, overload, a full disk, an interrupted run. `hard`: the path stops without it. `soft`: the path goes on reduced.
- `Retries and Idempotency`, optional: rules that hold across the system. Name the one layer that retries. Name the setting that holds a number, never copy the number.
- `Data and Recovery`, required when the system holds data it cannot rebuild, else optional: one bullet per data set, not per table. Never tried is written as such.
- `Observability`, required in the full form, optional in the short: one bullet per critical path or silent failure. The signal and who it reaches, no dashboard links. A failure nobody would notice is written as `reaches nobody`.

## Belongs elsewhere

- The list of external systems, data flow, how logging is built: `PROJECT.ARCHITECTURE.md`.
- Attacks, abuse limits, failing closed on authorization, what may not be logged: `PROJECT.SECURITY.md`.
- Quality as users feel it, with no measure: `PROJECT.PRODUCT.md`.
- Look and wording of error and offline states: `PROJECT.DESIGN.md`.
- How failures are tested: `PROJECT.TESTING.md`.
- Why a mechanism was chosen: `docs/adr/`.
- Start, deploy and debug commands: `CLAUDE.md`. Recovery steps: a runbook.
- Work to be done: the issue tracker.

## Check

- Every target names its indicator, window, measurement and what a miss changes, or says which of them is missing.
- No "always", "never fails", "highly available", "graceful" or "robust" stands in for a behaviour.
- Every behaviour without `Intended:` was seen in the code or infrastructure, or confirmed by the user as today's.
- Every critical path appears under `Failure Behaviour` and, in the full form, under `Observability`.
- Every failure says what the user or caller gets, not only what the code does.
- Every data set says whether a restore was carried out.
- No command, step list, contact, dashboard link or copied setting value.
- At most 100 lines.
