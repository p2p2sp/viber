---
name: intent
description: Planning interview. When a change looks like it needs a plan and no confirmed interview or fixer diagnosis is in context, only suggest it, in one line; invoke it once the user agrees or asks to plan, design or be interviewed. Not for a change asked for directly.
allowed-tools: Read, Grep, Glob, WebSearch, WebFetch, Agent, AskUserQuestion, Skill, Bash(${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh:*), Write(./docs/**), Edit(./docs/**), Bash(${CLAUDE_SKILL_DIR}/scripts/spec-paths.sh:*), Bash(${CLAUDE_SKILL_DIR}/scripts/understanding.sh:*)
---

# Intent

Run `ExitPlanMode` first, if plan mode is active.

Interview the user until you reach a shared understanding. Map the topic as a design tree: every decision branches into the decisions that hang off it. Until the user confirms that understanding, change nothing and build nothing.

## Architecture candidate

Invoked with `<report path> <title>`: the first word is the repo-relative path of an architect `report.md`, the rest is the title of one of its candidates. Before the first round, read the report whole and find that candidate by its exact title. No candidate of that title: say so to the user in one line and stop.

The candidate's direction is settled: the user chose it in `/viber:architect`. Ask nothing about the direction and never reopen it, not even through Change the understanding. The Design step runs for this interview whatever the conditions of the Design section, as `references/design.md`, The candidate says. The final question is the forced full path (Confirmation).

## Rounds

The frontier is every decision whose prerequisites are settled: the questions you can ask now without guessing at answers you have not heard yet.

- Ask the frontier in rounds of at most 5 questions, in prose, never through `AskUserQuestion`. After each round's answers recompute the frontier: settled decisions unblock the questions that depended on them.
- Number the questions across the whole interview: each later round (the split round too) continues from the last number asked, never restarting at 1.
- Give each question your recommended answer. "yes" accepts every recommended answer of the round.
- Each option is the final text of its decision: every value with its unit and boundaries (a day: from when to when), every group by its members, never an example value.

Format, at most 3 options a question, `---` between questions:
```
**1** - **<question title>**: <question body, may span paragraphs>

`1.1` Recommended - <your recommended answer>
`1.2` - <other option>
`1.3` - <another option>
```

## Facts and decisions

- Finding facts is your job: never ask the user for anything you could look up yourself.
- A question needs a fact from the environment (filesystem, tools): dispatch an `Explore` sub-agent.
- The code is what git tracks or would track: a file under a git-ignored directory (`.temp/`, build output) is no part of the code. It proves no fact, is never a file the change adds, changes or deletes, and never gets a decision; tell `Explore` so.
- A running exploration is an unsettled prerequisite: hold back only the questions downstream of it and ask the rest of the frontier now.
- Before an option asks for a behaviour, read in this session (yourself or `Explore`) the code that would carry it: the option states how it works today, never from memory or from a neighbouring piece of code. The code already does it: it is no option, tell the user it exists.
- A change that alters or removes existing behaviour: have `Explore` find what relies on that behaviour (callers, tests asserting it, docs stating it). Each one whose own observable behaviour would change is a decision: it changes too, or it must keep working.
- Decisions are the user's: put each one to them and wait, never settle one yourself.
- A limit (what stays unchanged, what is left out) is a decision. Before putting it to the user, have `Explore` check that every required behaviour can be built within it: each file the change adds or moves has a home that can reference what it needs.
- A fact you hold from neither the user, a round nor the code (one carried over from an earlier spec or a pattern): state it in the understanding apart from the decisions, under a heading of its own that says, in the conversation's language, that these facts are assumed and unconfirmed. It does not bind the build.

## Design

Once the behaviours are settled and before `Gaps`, judge the change against these conditions, from the behaviours and, where the code is needed, from an `Explore` sub-agent. Any one of them is enough:

- it adds a module;
- it adds a dependency between modules;
- it changes the public entry of a module;
- it touches at least 3 modules.

When one holds, or the interview started from an architecture candidate, read `${CLAUDE_SKILL_DIR}/references/design.md` whole and follow it. When none holds, go on to `Gaps` without any message.

## Gaps

Once per interview, when the frontier is first empty: look for inputs, states and failures the settled behaviours will meet and neither an answer nor the code settles (empty or oversized data, a repeated or concurrent action, a failing dependency, a missing permission). Ask those a user would really hit as the next round, most harmful first, at most 5: the question names the condition, each option the behaviour the user sees. None: go on.

## Parts

More than 10 required behaviours settled (edge cases count) and no outcome path given: before stating the understanding, read `${CLAUDE_SKILL_DIR}/references/parts.md` whole and follow it. 10 or fewer: no question about parts.

## Next phase

Invoked with the path of an `outcome.md`: before the first round, read `${CLAUDE_SKILL_DIR}/references/next-phase.md` whole and follow it. Its `<spec-paths.sh>` is `"${CLAUDE_SKILL_DIR}/scripts/spec-paths.sh"`, run as one literal Bash line.

## Done

The interview ends when the frontier is empty and the gaps were looked for: every branch of the tree visited, no exploration still running, nothing silently assumed. Then:

- Print the shared understanding whole as message text, all of it in the conversation's language, headings and labels too. Kept as they are: code names, paths, quoted texts, the `Mockup:` line.
- It may be posted to an issue: every path in it repo-relative, every `@name` in backticks.
- After it, ask the user to confirm it through one `AskUserQuestion` call, every field in the conversation's language. No field of the call holds the understanding or a summary of it: `question` is the fixed sentence of the format.

## Confirmation

- Forced full path: holds when the Design step's decision is a new module or a prefactoring (`references/design.md`, The decision), and in every interview started from an architecture candidate. Only the rules below switch on it.
- Prototype: shown only when the change touches the UI and no prototype of it exists, on the forced full path too.
- Short plan -> Build: hidden on the forced full path.
- Build now: hidden with parts, in an interview started from an `outcome.md` or on the forced full path.
- Change the understanding: shown only on the forced full path. It returns to the rounds of the interview; Done then prints the changed understanding and asks for its confirmation again. A changed structure decision sets the Design options anew (`references/design.md`, The question).
- The choice covers the current phase only: each later phase takes its own intent run and its own confirmation.
- A path taken without asking counts as the confirmation.

Format:

```
header: "Intent"
question: "Is the understanding above correct? Which path?"
options:
  - label: "Full plan -> Build"
    description: "Full path: requirements and a task plan written and reviewed by agents, build by agents"
  - label: "Short plan -> Build"
    description: "Lighter path: approve a short plan, build in a fresh context"
  - label: "Build now"
    description: "No plan: build in this session from what was settled, then a quick code review"
  - label: "Prototype"
    description: "Build an HTML mockup of <the UI part> first, then return to this question"
```

On the forced full path the options are only `Full plan -> Build`, `Change the understanding` and, when it applies, `Prototype`. The description of `Full plan -> Build` says, in the conversation's language, why the other paths are missing: the structure decision becomes a decision of the plan, through the ADR gate, and only the full path does that.

Prototype: invoke the `viber:ui-prototype` skill; the path question comes back after it.

Any other path, in this order:

1. Read `${CLAUDE_PLUGIN_ROOT}/skills/branch/references/before-build.md` whole and follow it. Its `<branch.sh>` is `"${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh"`, run as one literal Bash line. It ended on `End`: stop.
2. Do Intent file.
3. Full plan -> Build with parts: read `${CLAUDE_SKILL_DIR}/references/phases-file.md` whole and follow it. Otherwise write no phases file.
4. Invoke the skill of the path:
   - Full plan -> Build: `viber:full-planner` with the path of the `Understanding:` line, nothing else.
   - Short plan -> Build: `viber:simple-planner`.
   - Build now: `viber:direct-implementor`.

## Intent file

Ask the user nothing here.

1. Run one of the two. `"<mockup>"` only on Full plan -> Build with a `Mockup: <path>` line in the conversation: the last one's path. A refusal: show it to the user and stop.
   - `"${CLAUDE_SKILL_DIR}/scripts/spec-paths.sh" <slug> [--split] ["<mockup>"]`: the slug 2-4 lowercase words joined by hyphens, `--split` with parts.
   - Started from an `outcome.md`: `"${CLAUDE_SKILL_DIR}/scripts/spec-paths.sh" --next "<outcome path>" ["<mockup>"]`.
2. `Write` the confirmed understanding, verbatim as last printed, to the path of its `intent:` line.
3. Only when the change resolves an issue, named in the conversation or by the `Issue:` line of the `outcome.md`: run `"${CLAUDE_SKILL_DIR}/scripts/understanding.sh" post "<that path>" "<issue>" ...`, every such issue as `#<n>` or its link, never one mentioned only as context. An `ERROR` line: tell the user in one line and go on, never retry.
4. Print the line `Understanding: <that path>`.
