## Requirements

- The intent file is your only source for the sections. The lines `- <text>` below its last `---` line are decisions made later: each overrides what it contradicts above.
- The draft alone must be enough to build the change: carry every fact, limit, edge case and decision of the intent file, none weakened. Add no behaviour, decision or constraint it lacks.
- Where it leaves a gap, end the line with `[?]` and the question, never your own answer. Write the marker bare, never in backticks. A decision with no reason or no rejected option is no gap: write the `D` with what the file gives.
- Write in English, whatever the language of the intent file. A text it quotes for the screen, a message or a name keeps its own language.
- The `phases:` file, when it is there, holds of the change's phases what this plan needs: the shared facts, the current phase `### P<n> - <title>` and the titles of the later ones. The plan holds the current phase only, with the shared facts that concern it. The behaviours of the other phases appear nowhere in the plan, not in Out of scope either, also when the intent file tells them. Never write a `Phases:` line.
- Requirements and Out of scope always stay; any other section with no content loses its heading.
- State each fact once; elsewhere refer to its `R<n>` or `D<n>`.
- Number `R` and `D` from 1 without gaps. Once a code map exists, renumber nothing: a new `R`, sub-item or `D` takes the next free number at the end of its list, one that goes leaves its number unused.
- An `R` that holds in 2 or more named places or cases names none of them in its sentence: each is an indented sub-item `  - R<n>.<k>: <place or case>` under it, numbered from 1 without gaps.
- The `was:` of a `[CHANGED - was: ...]` and the `reason:` of a `[REMOVES - reason: ...]` come from the intent file. It gives none: write `?` in its place and end the line with `[?]` and the question.
- A fact the intent file lists as assumed goes into Assumed, and nowhere else as a settled one.
- No steps and nothing on how to build. A file path stands only in Code and Contracts, a code block only in Contracts.
- Code: one line per code place the intent file names, the failing test that proves a bug among them. It names none: no section.
- Contracts: each contract under a `###` heading of its own, or as a paragraph with its list, table or code block right below. It names in its prose, outside any code block, every `R<n>` it concerns: it reaches only the tasks covering one of them. One that names none reaches every task.
- Glob `prototype.html` in the directory above that of the intent file, the one mockup of all phases of the change (in an older change beside the intent file). It is there and this phase builds a screen of it: one `R` says that the screen (with phases, the screens of this one) is built as the mockup `prototype.html` shows it, every element without `data-mock` binding its structure, order, texts, states, interactions, layout, proportions and visual hierarchy.
