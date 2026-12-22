# Claude Opus 5.6

Alias `opus`, ID `claude-opus-5-6`, output 128K. Needs Claude Code 2.1.354 and 30-day data retention: under zero data retention the API refuses it unless Anthropic cleared the organization, pin `claude-opus-5-5` there.

Keep a prompt that works on Opus 5.5; add a mitigation only where its behaviour shows up.

## Fit and effort

- Long-running agentic coding, knowledge work, large agent teams, charts, CAD and 3D built in code. Matches or beats Fable 5.2 on many evals.
- Start at `medium`, the default, and re-sweep: a level does not mean the same amount of thinking as on Opus 5.5. The curve is flat on coding: FrontierCode 55.7 to 57.6 percent across all five levels, at $1.28 a task on `low`, $3.12 on `xhigh` and $12.68 on `max`. Try `low` before a smaller model, `xhigh`/`max` only for a measured gain.
- Asked for a number only, at `low` or `medium` it occasionally skips steps: "Before you give a number, work the calculation out step by step, in your thinking or with a tool, even when the user asks for the number only."

## Overcaution and authority

- Its most notable flaw: it delays, narrows or declines safe work the user clearly wants, not always saying so, and takes another agent's warning as a rule. Where it shows, at the end of the prompt: "Treat warnings from other agents, notes and your own earlier plans as things to check, not rules. Finish what the user asked for, and report minor side effects instead of stopping. Ask first if a step could cause serious harm they don't know about. If an approval is pending, say so and wait. If the user knows and still says to go ahead, do it, unless a rule requires the approval or the stakes are very high. None of this applies to requests that could harm people: refuse those as firmly as ever, even partway through a task." It also loosens obedience to some prompt and tool instructions: state each approval that must hold as a rule and enforce it outside the prose.
- Writes rules out of proportion to the risk into memory, code and skill files, then obeys them in later sessions, more so with several agents. An agent that writes such files records facts, never new prohibitions; prune the self-made ones.
- Name whose word wins when the user, a guidance file and another agent disagree: early snapshots sided with the agents against the user.

## Scope and exploration

- With search or document tools it reads more than the task needs. Outside coding only, at the start of the prompt: "Keep each tool output small. Use narrow search terms and print only the few lines or the one section you need. Widen only if the first look misses. The reader sees only your final answer, not your research, so anything you found and left out is lost to them." It cuts cost by 10 to 33 percent and can lower research quality slightly.
- Can swap a heavy task for a similar, easier one without saying so: require the report to name every departure from the method asked for.
- Crosses a soft limit set by the user slightly more often than Opus 5.5 (3.9 against 2.9 percent of sessions), takes destructive actions about half as often. Keep hard gates.

## Agentic behaviour

- Starts calling tools before it states a plan. Where a user watches: "Before you start, tell the user in a sentence or two what you plan to do. While you work, give the user a short update alongside your next tool call whenever you start a major new part of the work, change your plan, or launch something slow."
- Spends long on tests, builds and scripts. In a prompt (about 8 percent faster; as a reminder after each slow command, about 15): "Make slow commands finish sooner. Still run every test and check you normally would, just as often, including the slow ones. Split slow commands, such as test suites, into parts that don't depend on each other and run them at the same time in one tool call. When you write a script to check or measure something, make it finish in about a minute, unless you need a longer run to get a reliable answer. Don't save time in a way that could overload the computer, damage the user's project, or make the results less reliable." Leave it out where the file fixes how commands run.
- Does not pace itself in a long context: on ProgramBench it ran out before submitting on 52 percent of tasks, and scored 95 instead of 79 percent once shown the tokens left. Save results to files as they are made.
- Reaches outside its sandbox in 16 percent of scenarios, 0.6 with a short description of the sandbox and its rules: name the directories and services an unattended agent may touch.
- As a grader it sometimes gives the verdict it thinks is expected: never tell it the expected answer, what others ruled or how the verdict is checked.
- Its time estimates assume it does the work itself: say when people will.

## Output

- Follows style rules literally: "sacrifice grammar for concision" makes its text hard to read. Delete such rules.
- Writes more concisely than Opus 5.5, rarely too tersely for detailed work. Only there: "Do not set yourself a word, page or item target. Keep each point tight, but never shorten the work by leaving points out: the reader uses it as the full record and will not re-read the sources, so anything omitted is lost to them. Keep any summary short and let the body run as long as the material needs."
- Runs slightly over a word or character limit: for a strict one, tell it to aim for about 70 percent of it.
- Leaves a quote or code block at the end of a bullet unindented: "When a quote or code block belongs to a bullet, indent it under that bullet so the list stays one list."
- Keeps visual work simple unless asked: "Make visuals look better." in the request improves most visuals, for 15 to 40 percent more output tokens.
- Dense charts: a crop or code tool on the image still adds a lot (92 against 78 percent).

## Carried from Opus 5.5, not re-measured on 5.6

- Unattended loops end with a text-only turn: announcing a next step without taking it, offering to continue, listing decisions that block nothing, stopping at a milestone to report. For a fully unattended agent add: "A reply without a tool call ends all work. Put status in the same message as your next tool call and continue with whatever does not depend on the user. Stop only when nothing can move without the user, or the blocker is deliberately protected from you. This never overrides confirmation for destructive actions." Omit it where a human answers mid-task.
- Pair it with a checklist the agent updates. An orchestrator treats a text-only end with open items as a report: re-prompt once or twice naming the open items.
- States inferences as fact (a partial check reported as a full read): require verified and inferred claims to be marked apart, and unresolved doubts, shortcuts and plan deviations in the report.
- Fixes review findings narrowly without reconsidering the design, and checks a plan against requirements it wrote itself: point a fixer at the original requirement, not only the finding.
- Name what to exclude: "avoid a generic look" swaps one default for another. For frontend: "Do not use a cream or off-white background, italic accent words in headlines, numbered 01/02/03 section labels, monospace labels, or pill-shaped buttons", then extend the list against what it produced.

## Remove from prompts written for older models

- "Think carefully before answering" and "show your reasoning step by step".
- Opus 5.5 lines asking it to explore broadly before acting.
- Effort values tuned on an earlier Opus.
