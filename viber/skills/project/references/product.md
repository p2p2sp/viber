# product

## Lens

Product judgment nobody can infer from the code. A fact belongs here when it would change what an agent builds, refuses or promises to users, and would survive a complete rewrite of the code.

Pointer condition: before planning a feature, judging scope or writing text users see

## Read first

- `README.md`, `docs/`, site and store copy: the claimed purpose, users and position. Claims, not proof: confirm each with the user.
- Package manifests, entry points, app targets: the platforms, proven. Not which one matters most.
- Routes, commands, public API, roles and permissions: what a user can do today, proven. A role in code is no proof of a primary user.
- Changelog, roadmap, `docs/adr/`: direction and refusals already decided. Check with the user that an old one still holds.
- Testimonials, case studies, benchmarks, sample data: evidence, with its path. Placeholder or generated content is none.
- A `PRODUCT.md` of another tool: confirm its facts instead of asking them again, leave the file untouched and tell the user that two files now hold them.
- Several products in one repository: settle first which one the document covers, or that it covers what they share.

## Ask

1. Who is the primary user, in what situation, doing what job? Good: one role, the moment they reach for the product, the result they need. Challenge "everyone", "developers", a list with no first place: ask who wins when two of them want opposite things.
2. What frustrates that user most? Ask for the last time it happened and what they did about it. Challenge a missing feature given as a frustration: ask what it costs them today.
3. What would they use without this product, and what does it do that this alternative cannot honestly claim? The alternative may be a spreadsheet, a script or nothing. Challenge "faster", "simpler", "AI-powered": ask for the mechanism behind it. An internal tool needs no competitor, only the reason it exists beside the alternative.
4. What will the product not do, though users could reasonably expect it? Propose candidates from the neighbouring features the repository lacks. Challenge a negated goal ("not slow") and a feature merely not built yet.
5. When would you reject a working feature? Good: something a user sees or feels, and behaviour never acceptable, such as a destructive action with no warning. Challenge "high quality", "intuitive".
6. Which good thing do you give up for which other one? Propose principles drawn from the answers so far. Challenge one whose opposite nobody would choose: it settles nothing.
7. What sign, seen in users, says the product succeeds? Challenge a count of features or releases.
8. Which limits come from outside the code: law, contract, budget, a host platform's policy, a promise to existing users? What is still undecided?
9. What happens just before and after the product is used, in which environment, beside which tools? Only when the repository and answer 1 leave it open.
10. Which claims, numbers, customers or content are real, and which would an agent be tempted to invent? Only when the product publishes copy, content or demo data.

## New project

- Ask every question: only the user's notes and answers are sources. Start with 1 and 2.
- Question 2: who was seen having this problem, and what did they do about it? Nobody yet: the user and the frustration are beliefs.
- Take the intended user, and write each unproven belief the product rests on as `Not settled: <question>`.
- `Can` lines hold what the first version promises, at most 5. What comes later is a non-goal with the condition that reopens it.

## Sections

Drop a labelled line with no facts, repeat one with several. Under `Not settled:` stands only what the user left open.

- `Platform`, required: one line per platform, the main one first. Value: `web`, `ios`, `android`, `adaptive` (one app following the design language of each system), `desktop`, `cli`, `library`, `api` or `plugin`; another short noun only when none fits. A mobile site and a web app in a native shell are `web`. After it, how the user reaches it, for a plugin its host. No versions.
- `Users`, required: one `###` entry per user, the primary first, at most 3. `Priority` says whose need wins and when.
- `Product Purpose`, required: the product's name in its exact spelling, what it does and why it exists, at most 3 sentences, then the signs of success, with no current figures.
- `Positioning`, required: the alternative and the one distinction with its mechanism. No slogan.
- `Operating Context`, optional: only what a design decision depends on, such as offline use, CI, shared screens, interruptions.
- `Capabilities and Constraints`, required: at most 7 `Can` lines, each a promise to users that must survive a change, never a feature inventory. `Limit` lines hold constraints imposed from outside, each with its source. In a project with no user interface, also the voice of its output and texts and any accessibility standard it must meet.
- `Non-goals`, required: at most 7, each with its reason and what to do instead, or the condition that would reopen it.
- `Quality Bar`, required: 3 to 7 lines. `Must`: what a user sees or feels in a named situation. `Never`: a forbidden pattern of behaviour with the harm it does.
- `Evidence on Hand`, optional: real material with its path or place; `Missing` names what no agent may invent.
- `Product Principles`, required: 3 to 5, by priority. Each names what is preferred, what it beats and a decision it settles.

## Belongs elsewhere

- Stack, also one chosen before any code exists, modules, integrations: ARCHITECTURE.
- Domain terms and their definitions: GLOSSARY. Use its terms here undefined.
- Logo, visual identity, interface voice, interface accessibility, visual don'ts: DESIGN.
- Availability, latency and recovery targets: RELIABILITY. The Quality Bar says what the user notices, never the number.
- Permissions per role, data isolation: SECURITY.
- Test levels and acceptance tests: TESTING.
- The reasoning behind one decision: `docs/adr/`.
- Backlog, roadmap dates, current metrics, prices: the issue tracker or their own source, no project document.

## Check

- Exactly one user is primary, and `Priority` settles a conflict with every other.
- The name of the alternative cannot replace the product's in `Distinction` and leave it true.
- Every non-goal is something a user could reasonably ask for.
- Every `Must` and `Never` can be judged by using the product, without reading code.
- The opposite of every principle is a choice another product could defend.
- No number, customer or claim stands without a source in the repository or the user's confirmation.
- No fact stands in two sections, and none names a class, file or library outside `Evidence on Hand`, unless the product itself is that library.
- At most 150 lines.
