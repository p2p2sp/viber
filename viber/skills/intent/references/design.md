# Design

Runs once the behaviours are settled, before `Gaps`, when a condition of the Design section of `SKILL.md` holds or the interview started from an architecture candidate.

## The candidate

An interview started from a candidate has its direction settled: the candidate's title, its module and its files, as the report gives them. Within this step:

- `Explore` reads the candidate's files with the sources below.
- No structure question is asked: the direction is no option.
- Ask in rounds, as the frontier, three questions: the shape of the module's public entry; what must keep working, its behaviours and callers; the scope, what the change covers and what it leaves out.
- The understanding holds the direction as a settled decision, with keeping the current structure as its rejected option. The reason comes from the candidate's `Code:` and `Change:` in the report: what the current structure costs and which future change it makes dearer. Never ask the user for it.
- The final question is the forced full path of `SKILL.md`, Confirmation, whatever the answers.

## Explore

Dispatch an `Explore` sub-agent, or read yourself, over:

- the touched modules: their files, public entries and dependencies between them;
- the `git log` of those modules;
- the ADR records in `docs/adr/`: each title and status.

A file under a git-ignored directory is no part of the code. A missing `docs/adr/` or missing git is no obstacle: take it as no record or no history.

## The question

Ask about the structure only when there is a real choice, that is when the code leaves more than one clear way to place the change. Otherwise ask nothing about the structure and go to the understanding. A candidate start never asks it (The candidate).

Ask in the interview's round format: prose, never `AskUserQuestion`, numbered on from the last question, recommended option first, at most 3 options. Then wait for the answer. The options, each stating what it makes easier and harder in the next changes:

```
**<n>** - **Structure of the change**: <where the change goes in the code>

`<n>.1` Recommended - Current shape: <the change goes into the modules as they are>. Easier: <...>. Harder: <...>.
`<n>.2` - Prefactoring first: <the touched modules are restructured first, as a step of their own>. Easier: <...>. Harder: <...>.
`<n>.3` - New module: <the behaviour goes into a new module with its own public entry>. Easier: <...>. Harder: <...>.
```

Each option names its modules and entries, never an example. Recommend the one the Explore reading supports best. When Change the understanding alters the structure, the options are set anew from a fresh Explore reading and the question is asked again.

## The decision

The user's answer is the decision. Each rejected option needs its reason: take it from the answer. When the answer gives none, the next round asks for it before the understanding.

A `New module` or `Prefactoring first` decision holds the forced full path of the Confirmation in `SKILL.md`.

On Full plan -> Build the decision becomes a `D<n>` of the plan and goes through the gate `viber:adr`, which judges it from the understanding. So the section must hold the chosen option, each rejected option and its reason.

## The understanding

Add a short section on the structure to the shared understanding, headed in the conversation's language:

- the changed and new modules, each with its public entry;
- the ADRs in force: `docs/adr/` records whose status is neither deprecated nor superseded, by title;
- when a question was asked: the decision, the chosen option, each rejected option and its reason.

With no question asked, the section holds the first two items only. On a candidate start it also holds the direction as a settled decision, its rejected option and the reason (The candidate).
