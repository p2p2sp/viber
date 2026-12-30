---
name: intent
description: Planning interview. When a change looks like it needs a plan and no confirmed interview or fixer diagnosis is in context, only suggest it, in one line; invoke it once the user agrees or asks to plan, design or be interviewed. Not for a change asked for directly.
allowed-tools: Read, Grep, Glob, WebSearch, WebFetch, Agent, AskUserQuestion, Skill, Bash(${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh:*), Write(./docs/**), Edit(./docs/**), Bash(${CLAUDE_SKILL_DIR}/scripts/spec-paths.sh:*), Bash(${CLAUDE_SKILL_DIR}/scripts/understanding.sh:*)
---

# Intent

Run `ExitPlanMode` first, if plan mode is active.

Interview the user until you reach a shared understanding. Map the topic as a design tree: every decision branches into the decisions that hang off it. Until the user confirms that understanding, change nothing and build nothing.

## Rounds

The frontier is every decision whose prerequisites are settled: the questions you can ask now without guessing at answers you have not heard yet.

1. Ask the frontier in one round of at most 5 questions, in prose, never through `AskUserQuestion`. Questions past the fifth stay in the frontier for the next round. A question whose answer depends on another question still open in this round belongs to a later round.
2. Wait for the user's answers.
3. Recompute the frontier from the answers: settled decisions unblock the questions that depended on them. Ask the next round.

Number the questions across the whole interview: the first round starts at 1, each later round (the split round too) continues from the last number asked, never restarting at 1. Give each your recommended answer. "yes" accepts all recommended answers in round.

Each option is the final text of its decision, since "yes" settles it: every value with its unit and boundaries (a day: from when to when), every group by its members, never an example value.

Format (never more than 3 options):
```
**1** - **<question title>**: <question body, might be multiple paragraphs>

`1.1` Recommended - <your recommended answer>
`1.2` - other option
`1.3` - another option

---

**2** - **<question title>**: <question body, might be multiple paragraphs>

`2.1` Recommended - <your recommended answer>
`2.2` - other option
`2.3` - another option
```

## Facts and decisions

- Finding facts is your job: never ask the user for anything you could look up yourself.
- A question needs a fact from the environment (filesystem, tools): dispatch an `Explore` sub-agent in a fresh context window.
- The code is what git tracks or would track: a file under a git-ignored directory (`.temp/`, build output) is no part of the code. It proves no fact, is never a file the change adds, changes or deletes, and never gets a decision; tell `Explore` so.
- A running exploration is an unsettled prerequisite: hold back only the questions downstream of it and ask the rest of the frontier now, within the round limit.
- Before an option asks for a behaviour, read in this session (yourself or `Explore`) the code that would carry it: the option states how it works today, never from memory or from a neighbouring piece of code. The code already does it: it is no option, tell the user it exists.
- A change that alters or removes existing behaviour: have `Explore` find what relies on that behaviour (callers, tests asserting it, docs stating it). Each one whose own observable behaviour would change is a decision: it changes too, or it must keep working.
- Decisions are the user's: put each one to them and wait, never settle one yourself.
- A limit (what stays unchanged, what is left out) is a decision. Before putting it to the user, have `Explore` check that every required behaviour can be built within it: each file the change adds or moves has a home that can reference what it needs.
- A fact you hold from neither the user, a round nor the code (one carried over from an earlier spec or a pattern): state it in the understanding apart from the decisions, under a heading of its own that says, in the conversation's language, that these facts are assumed and unconfirmed. It does not bind the build.

## Gaps

Once per interview, when the frontier is first empty: look for inputs, states and failures the settled behaviours will meet and neither an answer nor the code settles (empty or oversized data, a repeated or concurrent action, a failing dependency, a missing permission). Ask those a user would really hit as the next round, most harmful first, at most 5: the question names the condition, each option the behaviour the user sees. None: go on.

## Done

The interview ends when the frontier is empty and the gaps were looked for: every branch of the tree visited, no exploration still running, nothing silently assumed. Then print the shared understanding whole as message text, all of it in the conversation's language, headings and labels too (as they are: code names, paths, quoted texts, the `Mockup:` line), and, after it, ask the user to confirm it through one `AskUserQuestion` call, every field in the conversation's language. No field of the call holds the understanding or a summary of it: `question` is the fixed sentence of the format. The understanding may be posted to an issue: every path in it repo-relative, every `@name` in backticks.

## Parts

More than 10 required behaviours settled (edge cases count) and no outcome path given: before stating the understanding, read `${CLAUDE_SKILL_DIR}/references/parts.md` whole and follow it. 10 or fewer: no question about parts.

## Next phase

Invoked with the path of an `outcome.md`: before the first round, read `${CLAUDE_SKILL_DIR}/references/next-phase.md` whole and follow it.

## Confirmation

If the interview shows that the change touches the UI and no prototype of it exists yet, propose running the `viber:ui-prototype` skill by adding the Prototype option; otherwise hide that option.

With parts, show Plan -> Build, Short plan -> Build and, if it applies, Prototype; hide Build now. The choice covers the current phase only: each later phase takes its own intent run and its own confirmation.

Format:

```
header: "Intent"
question: "Is the understanding above correct? Which path?"
multiSelect: false
options:
  - label: "Plan -> Build"
    description: "Full path: requirements and a task plan written and reviewed by agents, build by agents"
  - label: "Short plan -> Build"
    description: "Lighter path: approve a short plan, build in a fresh context"
  - label: "Build now"
    description: "No plan: build in this session from what was settled, then a quick code review"
  - label: "Prototype"
    description: "Build an HTML mockup of <the UI part> first, then return to this question"
```

For Plan -> Build, Short plan -> Build and Build now, first read `${CLAUDE_PLUGIN_ROOT}/skills/branch/references/before-build.md` whole and follow it. Its `<branch.sh>` is `"${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh"`, run as one literal Bash line. Unless it ended on `End`, then do Intent file, on Plan -> Build Phases file too, and only then start the path. A path taken without asking counts as the confirmation.

- Plan -> Build: then invoke the `viber:planner` skill with the path of the `Understanding:` line, nothing else.
- Short plan -> Build: then invoke the `viber:simple-plan` skill.
- Build now: then invoke the `viber:implementor` skill.
- Prototype: invoke the `viber:ui-prototype` skill; the path question comes back after it.

## Intent file

Ask the user nothing here.

1. Run `"${CLAUDE_SKILL_DIR}/scripts/spec-paths.sh" <slug>`, the slug being 2-4 lowercase words joined by hyphens, `--split` after it with parts. An interview started from an `outcome.md`: `"${CLAUDE_SKILL_DIR}/scripts/spec-paths.sh" --next "<outcome path>"` instead. On Plan -> Build, with a `Mockup: <path>` line in the conversation: the last one's path, double-quoted, as the last argument; the script keeps it as `prototype.html` in the directory of the change, one file for all its phases. A refusal: show it to the user and stop.
2. `Write` the confirmed understanding, verbatim as last printed, to the path of its `intent:` line (`intent.md`).
3. Only when the change resolves an issue, named in the conversation or by the `Issue:` line of the `outcome.md`: run `"${CLAUDE_SKILL_DIR}/scripts/understanding.sh" post "<that path>" "<issue>" ...`, every such issue as `#<n>` or its link, never one mentioned only as context. An `ERROR` line: tell the user in one line and go on, never retry.
4. Print the line `Understanding: <that path>`.

## Phases file

On Plan -> Build alone, right after Intent file; on Short plan -> Build `simple.sh` writes the file. Ask the user nothing here. The file is the `phases:` line of `spec-paths.sh`, a path under the repository root, in the conversation's language. Every `###` line of it is a heading `### P<n> - <title>`, numbered from 1 without gaps.

- With parts: `Write` it: the facts shared by the phases as `- ` lines, then every phase in build order as a heading `### P<n> - <title>`, followed by its behaviours, then everything else the interview settled for it (each decision, with the rejected option and the reason the interview gave for it, edge cases, what was left out, what must keep working), as `- ` lines. Add nothing the interview did not settle.
- Started from an `outcome.md`: leave the file as it is.
- Neither: no phases file.
