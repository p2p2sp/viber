# architecture

## Lens

The constraints on where code may go and what it may touch, with just enough map to read them.

A fact belongs here when all three hold:

- Reading the code does not settle it: the code shows what depends on what today, not what must never, nor why a module is separate.
- Not knowing it, a competent change could compile, pass the tests and still be wrong.
- It should still be true in a year.

The module map is the one exception to the first: a person needs it once and the rules use its names. Keep it to its limit.

Pointer condition: before adding a module, a dependency or an external system, or moving code or data across module boundaries

## Read first

- Workspace and package manifests, build files: the units that exist, their declared dependencies, the stack. Never why.
- Entry points (main, routes, commands, handlers, jobs, public exports): what starts a flow.
- Imports between the top-level units, by `Grep`: the actual direction. A direction with no exception is a candidate rule, one with a few is a question. Neither proves intent.
- Import linters, architecture tests, visibility modifiers, module or project references, compiler settings, CI: rules already enforced. These prove intent.
- Deployment and infrastructure files, client SDKs, names of environment variables: external systems and separately running parts.
- Schemas, migrations and the code that writes them: which module writes which data.
- `docs/adr/`, `README.md`, an existing architecture document, comments saying "never", "must not" or "do not import": stated intent. Check each against the code before using it.

## Ask

Put each candidate rule with its evidence as a question: a rule, or how it happened to turn out? Never offer an inferred rule as settled.

1. Which dependency must never appear, even where it would be the shortest way? Good: two named modules, a direction, what breaks. Challenge "keep it loosely coupled", "clean architecture", "separation of concerns": ask which import they would reject in a review.
2. For each exception found to a candidate rule: is the rule wrong, or is the code? Good: one of the two. Challenge "legacy": may new code do the same?
3. What does the system deliberately not do or not have, that a newcomer would add? Good: an absence ("the core does no I/O", "no cache in front of the database"). Challenge an aim ("should be fast"): ask what a change would have to do to break it.
4. Which change passed the tests and a review and still had to be undone because of the design? Good: a case that yields a rule for Boundaries or Invariants.
5. Why is a module separate, where its name and code do not say? Good: a different consumer, rate of change, deployment, owner or trust. Challenge a description of what it does: ask what would go wrong if it were merged into its neighbour.
6. Which module alone may write each important piece of data, and which copy wins when two differ? Challenge "both": ask which is rebuilt from which.
7. What must every module do the same way, and through which single entry? Good: a concern and a named entry. Challenge a library name alone: ask whether calling it directly is allowed.
8. Which external system or technology is a fixed constraint, and which could be replaced? Good: who imposed it, or what depends on it.

Skip a question the kind of repository makes empty: a library with no stored data has no question 6.

## New project

- Ask first: which parts run separately, which data the system owns, which external systems and technologies are already fixed and by whom. Then propose 2 module layouts for this product, each with what it makes hard later, and let the user choose. Skip questions 2 and 4.
- `Modules`: at most 6, under the names the code will take. Never a module for a need nobody has named.
- `Boundaries` and `Invariants`: only rules the first code must already follow. End each with the check to set up, if one is planned.
- `Stack`, required: each technology chosen, with its reason, since no manifest shows it yet. Once manifests exist, an update cuts it to the limit in `Sections`.
- The `Check` by `Grep` and the one against the code do not apply.

## Sections

Name modules, types and files as code names, findable by search. No links, line numbers, versions or counts. An entry is one line. Repeat the line of the template per entry.

- `Overview`, required: at most 4 sentences. What the system does in one, its kind and the parts that run separately, the one idea that explains its structure.
- `Modules`, required: the map, at most 12 lines, coarse units only, each with why it is separate. More units: group them by layer or domain. Never a directory listing, a unit whose name says it all, or how a module works inside. A single-module repository: its main internal parts.
- `Boundaries`, required: at most 15 lines, the most often endangered first. Each: the forbidden or only allowed direction between named modules, or the single way across, then what breaks, then the check that enforces it, if any: never that none does, a later build may add one. A tolerated exception stands in the line of its rule, with whether new code may repeat it. A reason recorded in an ADR: its file name in place of the reason.
- `Invariants`, required: at most 10 lines, same format. What holds across the system and is no dependency between modules, absences first.
- `Data Flow`, optional: at most 5 flows that cross three or more modules, or whose order matters, each as one chain of module names. Then at most 8 lines of data whose writer or authoritative copy is not obvious.
- `External Systems`, optional: at most 10 lines, only systems outside the repository that it calls or that call it. Each: what for, and the only module that talks to it. A library is none.
- `Cross-cutting Concerns`, optional: at most 8 lines. Only concerns with one mandatory entry or convention: configuration, logging, errors, transactions, feature flags, localization.
- `Stack`, optional: at most 6 lines, only choices the manifests do not explain: a technology that is imposed, or one that is ruled out though a newcomer would reach for it. Never a list of the dependencies.

The user confirms that a required section has nothing to hold: write that as one sentence, not `Not settled`.

## Belongs elsewhere

- Users, purpose, scope, supported platforms: PRODUCT. `Overview` keeps one sentence.
- Definitions of domain terms: GLOSSARY.
- Trust boundaries, authorization, tenant isolation, secrets: SECURITY, even when the rule is about modules.
- Timeouts, retries, fallback when an external system fails, targets, what to log or measure: RELIABILITY. The entry every module logs through stays here.
- Components and tokens of the interface: DESIGN.
- Test levels and what to mock: TESTING.
- Commands and traps: `CLAUDE.md`. Style and naming inside a file: a linter, else a rule of the user's own in `.claude/rules/`, outside `viber/`.
- Alternatives weighed and the history of a decision: `docs/adr/`.
- Planned changes and technical debt: the issue tracker. In an existing project a target structure is no architecture until the code follows it.

## Check

- `Modules` has at most 12 lines and no directory listing.
- Each line of `Boundaries` and `Invariants` names something a reviewer could point to in a diff as a violation.
- Each of those lines says what breaks, or names an ADR; none says that no check enforces it.
- Each module named anywhere stands in `Modules` or is found by `Grep` under that exact name.
- No rule is contradicted by the code without its exception being named.
- Each line in `Modules` says why the module is separate, beyond what its name tells.
- No link, line number, version or count.
- At most 100 lines.
