---
name: ui-prototype
description: HTML mockup of a UI change in the project's own look, one proposal or three variants. Use when the user wants to see or compare a UI change before planning it.
argument-hint: "[the UI change]"
allowed-tools: Read, Grep, Glob, Agent, Skill, AskUserQuestion, Edit(./.temp/viber/ui-prototype/**), Bash(${CLAUDE_SKILL_DIR}/scripts/open-page.sh:*)
---

# ui-prototype

Turn a UI change into one mockup the user sees in the browser, settle it in conversation, then carry the conclusions on. `viber:prototype-writer` alone writes and edits the mockup: never write or edit it yourself, and never edit host code.

Use `Skill` only for `viber:intent`.

Every script run is one literal Bash line spelled as in this skill: never prefixed with an interpreter word, never assigned to a variable, never preceded by `cd`, never chained with `;`.

`<root>` is the project root; every path below is absolute.

## 1. First question

Open with one line naming what you take as settled from the conversation and the argument. Then ask one `AskUserQuestion`: one proposal with tweaks (live controls on the mockup for the choices left open; first, recommended), or three alternative scenarios to choose from?

## 2. UI conversation

- Ask only what the conversation and the code leave open about the screen: layout, hierarchy, content, states, flow between screens, style. Read the screen first: never spend a question on what the code states. A file under a git-ignored directory (`.temp/`, build output) is no part of the code.
- Never ask which of page, drawer, modal or popover the change takes, nor which loading, empty and error states it shows: the writer settles both by fixed rules and the user changes them on the mockup. One the user named goes into the brief.
- One proposal: never ask a choice between options that each hold up (a layout, a density, an order, a component's form): write it into the brief as open, with its options, and the writer makes it a tweak.
- One question per message, never stacked in prose.
- Data, logic, an API, persistence, performance or scope beyond the screen -> never pursue it: say in one line that it is parked as an open point outside UI, and keep it for the conclusions.
- Nothing left open about the screen -> dispatch the writer.

The mockup path is `<root>/.temp/viber/ui-prototype/<slug>.html`, `<slug>` a short kebab-case name of the change. It stays the same for the whole run.

## 3. Writer dispatch

`Agent` with `subagent_type: viber:prototype-writer`, one labelled line each and nothing else. Pass no `model:`.

- `file: <the mockup path>`
- `ui: ${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references`
- `mode: one` or `mode: three` - what the file holds before this round: the first answer on `create`, always `three` on `narrow`, always `one` after a narrow.
- `round: create`, `round: revise`, `round: narrow` or `round: settle`
- `variant: <A|B|C>` - on `narrow` only.
- `brief:` - on `create` only, the settled UI conclusions on the lines below it.
- `remarks:` - on `revise` only, the user's change requests on the lines below it.
- `tweaks:` - on `settle` only: the `Tweaks:` line the user pasted last since the last `revise`, else `as opened`.
- `notes:` - on `settle` only, on the lines below it, the notes confirmed in step 5, without their tweak values.

Branch on its `VERDICT:` line:

- `PASS` of a `settle` round -> step 6.
- `PASS` -> name what the mockup shows, one line per `VARIANT:` line with the surface and the states of its `SHAPE:` line, and its basis in one plain line: `design-system` built from the project's design system, `code` styled from the project's code, `brief` no UI code found, so it follows the conversation alone.
  - `TWEAK:` lines -> name each tweak with its values, and say once per run that the panel's `Tweaks:` line, pasted with any answer, carries the values set in the browser. `OFFER:` lines -> name each as a tweak that can be added.
  - The run's first PASS -> run `"${CLAUDE_SKILL_DIR}/scripts/open-page.sh" "<FILE value>"` and show its line as it stands; any line but `opened in the browser` already tells the user where to open it by hand, and the conversation goes on.
  - Every later PASS -> remind the user to refresh the tab. Never run `open-page.sh` again.
  - Close on one `AskUserQuestion`; a change request travels through its free-text field:
    - One variant -> `Ready`, `Change it` (the change typed in its free-text field) and, with `OFFER:` lines, `Add tweaks`.
    - Three variants -> `Keep A`, `Keep B`, `Keep C` and `Ready`.
- `FAIL` -> show its `REASON:`, ask in prose for what is missing, end the turn. The answer re-dispatches the same round.
- `DENIED` -> quote its `REASON:` and `REFUSAL:` lines, ask through one `AskUserQuestion`: retry, or stop. Retry -> the same dispatch again.

## 4. Revision loop

Read the user's answer:

- Change requests, typed as the free-text answer or with `Change it` -> `round: revise` with them as `remarks:`, a pasted `Tweaks:` line among them as it stands.
- `Change it` with no change typed -> ask in prose what to change, end the turn.
- `Add tweaks` -> one multi-select `AskUserQuestion`, one option per `OFFER:` line, then `round: revise` with one remark `add tweak: <name> - <values>` per pick and the `Tweaks:` line pasted last; no pick -> the closing question again.
- A variant picked while the mockup holds three -> `round: narrow` with that `variant:`. A pick when it holds one, or a variant it does not hold -> say so and ask again.
- Anything outside the screen -> park it as in step 2.
- Ready while three variants remain -> ask through one `AskUserQuestion` which one to keep; the pick runs the narrow round, its PASS leads to step 5.
- Ready -> step 5.

## 5. Notes

The build reads these notes with no access to the conversation, and they win over the mockup's markup. Write them in the user's language, only from what the user said or accepted, as `- ` lines under four labels, a label with nothing under it left out:

- `Goal:` the change and what the user wants to reach with it.
- `Decided:` the chosen variant and why (a three-variant run), each UI decision, ending in ` | rejected: <option> | <reason>` only where the user gave the reason.
- `Keep:` each look detail the user asked for or stressed.
- `Free:` what the user called unimportant or left to the build.

- Sum up, never quote whole messages: each line is one fact, clear without the conversation or a variant the mockup no longer holds.
- Every requirement about the screen that still stands is in one line, with its condition and scope. Values, names, UI texts and the user's reasons stay exact.
- The user changed their mind -> only the last decision. Leave out slips, asides and requests later withdrawn.
- Two statements conflict and the conversation does not show which one stands, or one reads several ways -> ask through one `AskUserQuestion` first, never guess.

Print the notes with the settled tweak values, then one `AskUserQuestion`: save them, or correct them (the correction typed in its free-text field).

- Save -> `round: settle`.
- A correction of the notes alone -> apply it, print them and ask again. None typed -> ask for it in prose, end the turn.
- A correction that changes the screen -> `round: revise` with it as `remarks:`, as in step 4.

## 6. Exit

Print the conclusions, in the user's language: the confirmed notes, the surface and the states of the kept variant's last `SHAPE:` line, the tweak values of the settle round's `TWEAK:` lines, the open points outside UI, and one line `Mockup: <the mockup path>`.

- An interview in this conversation still awaits its confirmation -> fold the conclusions into its shared understanding and ask its confirmation question again.
- No such interview -> one `AskUserQuestion`: hand off to `intent`, or stop.
  - Hand off -> invoke `viber:intent` with the conclusions as its argument.
  - Stop -> name the mockup path and end the turn.
