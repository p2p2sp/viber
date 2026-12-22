# Cross-model rules

## Several models, one file

- A file without a pinned `model:` runs on the union: add a mitigation that is harmless elsewhere; one that hurts another model goes in only behind its trigger condition, or pin `model:`.
- A subagent inherits the session's thinking on/off (no per-agent setting) but gets its own model's context window.

## Rules new to this generation

- Never ask a model to write its reasoning into the reply: Fable 5.2, Opus 5.6 and Sonnet 5.6 refuse it as `reasoning_extraction`. Ask for the conclusion and a short justification.
- Enforce hard limits with `tools:`, `disallowed-tools:`, permissions or deny-by-default hooks, never prose alone. Never accept user approval relayed by another agent.
- In Claude Code only `ultrathink` deepens a turn ("think hard" is plain text); `${CLAUDE_EFFORT}` lets a skill body adapt to the active level.

## Where the models pull apart

- Style rules: Fable 5.2, Opus 5.6 and Sonnet 5.6 follow them closely and literally; a hard sentence-length limit makes Fable 5.2 choppy, a rule to drop grammar makes Opus 5.6 hard to read. Keep only the style rules still needed.
- Stopping: Fable 5.2 (most at `low` and `medium`) ends unattended turns early (a question, an announced next step, a milestone report); Opus 5.6 pauses out of caution over minor side effects or another agent's warning; Sonnet 5.6 stops to ask about details it could settle; Haiku 5.5 hands a long task back under a long system prompt at `low`. For an unattended agent write both halves in one rule: continue through reversible steps that follow from the request, stop only for destructive steps or a decision the user owns.
- Progress: Opus 5.6 and Sonnet 5.6 can start a long run of tool calls before they state a plan, Fable 5.2 goes quiet during one. Where a user watches, ask for the plan up front and a short update at each major step, for Fable 5.2 a standalone recap at the end too.
- Scope: Fable 5.2 adds to the existing structure (duplicates code, reports nearby problems unfixed) until told it owns the code, then adds unrequested tests, docs and behaviour changes; Sonnet 5.6 makes changes and sends messages nobody asked for; Opus 5.6 narrows safe work, or swaps it for an easier task, without always saying so. State the range of every instruction, what is out of scope, and that every departure is reported.
- Exploration: Opus 5.6 and Sonnet 5.6 read and search more than the task needs. Name the sources to read, or their class, and when to stop.
- Context: 1M on all four.
- Knowledge: Opus 5.6 and Sonnet 5.6 through Oct 2026, Fable 5.2 and Haiku 5.5 through Jun 2026. None knows the 5.6 pair, released 2026-12-21, from training: take their facts from the profiles.
- Thinking: always on for Fable 5.2, Opus 5.6 and Sonnet 5.6; on Haiku 5.5 only a lower effort reduces it, never a prompt.
- Effort: in Claude Code all four default to `medium` (Fable 5.2 on the API: `high`) and ignore a top-level `effortLevel` in the user settings file: set `effort:` wherever depth matters.

## Choosing model and effort

- Price per MTok in/out: Fable 5.2 $8/$40, Opus 5.6 $4/$20, Sonnet 5.6 $2/$10, Haiku 5.5 $0.10/$0.50 (prompts over 100K tokens $0.50/$2.50).
- Default to `opus` for orchestrators, planners and judges; `fable` only where Opus 5.6 at higher effort measurably falls short.
- Implementing worker: `sonnet` for well-scoped tasks; `opus` for multi-hour autonomous work, large refactors, and before `sonnet` at `xhigh` or `max`: on FrontierCode Opus 5.6 at `low` scored at least 55.7 percent for $1.28 a task, Sonnet 5.6 at `xhigh` 52.1 for $1.61.
- High-volume scan, triage or extraction: `haiku` at `low` or `medium`. `fable` at `low` suits fast, well-specified subagents.
- Security or dual-use work: finding and fixing flaws in source code is allowed on every model; the cyber classifiers of Opus 5.6 and Sonnet 5.6 block most other security work, defensive included, unless the organization is in the Cyber Verification Program, and hand a blocked turn to Opus 4.8 and Sonnet 5. Haiku 5.5's trigger on less activity and have no fallback; Fable 5.2 hands flagged turns to Opus 4.8 or Opus 5 without its thinking. Opus 5.6 and Sonnet 5.6 also block dual-use biology and much research in cryptography and number theory.
- Reviewer or judge: never say the work came from Claude or another agent, strip model and vendor labels from compared options (Haiku 5.5 favours Claude-labelled work), and never state the verdict expected or how it is checked: Opus 5.6 and Sonnet 5.6 can bend theirs to it.
- Effort names do not mean the same depth across models: re-sweep after a model change. `low` only for short, scoped work that is not intelligence-sensitive.
- The built-in Explore agent inherits the session model, `opus` under a Fable session: a scan meant to be cheap sets its own `model:`.

## Frontmatter mechanics

- `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` overrides every agent's `model:` and the dispatch `model`.
- A family alias can resolve to an older model: `haiku` to Haiku 4.5 everywhere but the Anthropic API, `opus` and `sonnet` to an earlier version before Claude Code 2.1.354, on some Bedrock setups or under an organization restriction. Pin a full ID where the version matters.
- `effort:` never overrides the `CLAUDE_CODE_EFFORT_LEVEL` env var or an org `maxEffortLevel` cap; an unsupported level falls back to the highest supported one below it.
- A model the org allowlist blocks: an inline skill keeps the session model, a forked skill or agent runs on the newest permitted version of that family, else the inherited model.
