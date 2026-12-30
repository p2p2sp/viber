/*
 * rules.ts - the deterministic steps of the rules skill around its
 * rules-editor agents: which user rules can be adopted, which rule goes to
 * which target, what each agent may write, whether it kept to it, and the
 * report; and around the check-writer, in the mode `check` and for the
 * checkable rules of update and rewrite and the checks an update finds with no rule file: whether the checks hold after it, each
 * with its rule file, the way back when they do not, and which rules lose their text. The entry holds no logic: lib/rules-run.ts routes the call.
 *
 * A rule is a `.md` file under .claude/rules/; the plugin's rules live flat in
 * .claude/rules/viber/<topic>.md, every other rule is the user's own.
 * .claude/rules/viber/check-<id>.md is the rule file of the check <id>, known
 * by its name alone. No call but a restore of prove deletes one, not a dead one, one with uncommitted
 * changes or one on a rewrite; none is assigned, briefed, measured or counted
 * toward the 20000 bytes. "A rule of viber/" and "the bytes of viber/" below
 * leave them out. Its shape: a frontmatter whose `paths:` hold the globs of the
 * check's `files`, in any order, then one line with the order alone, at most 150
 * bytes. The check-writer adds, corrects and removes it with its check. A target
 * is a directory of the repository, `.` the root. A file a rule's `paths:`
 * globs match is a file of `git ls-files`. A path in the argv is resolved
 * against the cwd. A path printed on stdout or written to a brief is absolute
 * with forward slashes; the report and state.json are repo-relative. A file
 * has uncommitted changes unless it is tracked and equal to HEAD (untracked,
 * ignored, staged and changed all count). No call stages or commits:
 * deletions and moves are plain file operations, the result stays in the work
 * tree. The scripts never write rule content. <work> is
 * .temp/viber/<id>/rules/ at the repository root.
 *
 * Contract:
 *   argv   : list
 *              Prints `OWN: <path>` for each rule under .claude/rules/ outside
 *              .claude/rules/viber/, sorted; nothing when there is none. Writes
 *              nothing.
 *            prepare <id> <mode> [<dir>...] [--adopt <file>...]
 *              <id>   : the run id, letters, digits, `.`, `_`, `-`.
 *              <mode> : update | rewrite.
 *              <dir>  : a target directory; none is the root. A
 *                       repeat is dropped; the order is kept and decides ties.
 *              <file> : a user rule picked for adoption (each argument after
 *                       `--adopt`), under .claude/rules/ outside viber/.
 *              Everything is validated before any file changes; then, in order:
 *              1. Dead rules: a rule of viber/ with `paths:` that match no
 *                 file is deleted, or kept when it has uncommitted changes.
 *                 Both modes, no agent.
 *              2. Assignment: every other rule of viber/ goes to the target
 *                 holding the most files its `paths:` match, a file in nested
 *                 targets counted for the innermost alone, a tie to the first
 *                 target named; a rule with no `paths:` goes to the first
 *                 target. A rule matching no file of any target is not
 *                 assigned and not touched.
 *              3. rewrite: deletes every assigned rule; with the root among the
 *                 targets, every rule of viber/ but a dead kept one. When any
 *                 of them has uncommitted changes, the whole call is refused:
 *                 a `REFUSED: <path> has uncommitted changes` line each, exit
 *                 3, nothing deleted or moved, no <work> written. update
 *                 deletes nothing here.
 *              4. Adoption: a picked file with `paths:` moves to
 *                 viber/<file name> and is assigned as in 2, to the first
 *                 target when it matches no file of any target (in both modes,
 *                 a rewrite never deletes it). A picked file with no `paths:`
 *                 stays where it is and is handed to the first target under
 *                 `adopt:`.
 *              5. Room: 20000 minus the bytes of viber/ now, split evenly
 *                 between the targets, rounded down. When viber/ is over, the
 *                 excess is split by the bytes of the rules assigned to each
 *                 target, rounded up: negative for a target owning bytes, 0
 *                 for one owning none. An agent's own deletions add to it.
 *              A file operation failing in 1 to 5 or in writing <work> exits 2,
 *              its error line naming the deletions and moves done before it.
 *              Clears <work>, then writes <work>/brief-<k>.md for target k
 *              (1, 2, ... in argument order), one `<label>: <value>` a line:
 *                mode: <mode>
 *                target: <dir>
 *                rule: <path>               one per rule assigned, none on a
 *                                           rewrite but the adopted ones
 *                rule limit: 2000 bytes
 *                room: <n> bytes            the net growth of viber/ it may add
 *                own: <path>                one per user rule outside viber/ not
 *                                           adopted: read only to avoid a
 *                                           duplicate, never verified or changed
 *                adopt: <path>              first target only, one per adopted
 *                                           file with no `paths:` (never in an
 *                                           `own:` line of the first target)
 *                name: <prefix>             only with several targets: what the
 *                                           name of every file the agent creates
 *                                           or moves in opens with, `<slug>.`,
 *                                           different per target, as the agents
 *                                           write viber/ at the same time
 *                other: <path>              one per target nested in this one:
 *                                           its agent covers it
 *                checks: on                 only with the runner
 *                                           .claude/checks/run.test.mts installed
 *                                           and `build.checks` of
 *                                           .claude/viber.yml not `false`
 *                note: <work>/note-<k>.md   the note file the agent writes
 *              and <work>/state.json: per target its directory, brief, note,
 *              rules and room; the hash and byte size of every rule of viber/
 *              at this point; the dead rule lines.
 *              Prints `BRIEF: <work>/brief-<k>.md` per target, in order: one
 *              rules-editor each, in parallel.
 *            turn <id>
 *              Run once after the agents returned, before `check`. With no
 *              `checks: on` in the briefs, or with neither a `checkable:` line in
 *              a note nor, after an update, a check with no rule file (a rewrite
 *              looks for none): prints `DONE`, briefs nobody. A check with no
 *              rule file that does not load is not briefed, no pair of it can
 *              be verified: the report names it. Else copies .claude/checks/ as
 *              `request` does, writes <work>/check-brief.md, the brief of
 *              `request` with, before `note:`, one line per `checkable:` line,
 *              then one per check with no rule file
 *                candidate: <n> | <rule file> | <the rule line>
 *                no rule file: <id>        the agent adds it, the check unchanged
 *              and prints `BRIEF: <work>/check-brief.md`: one check-writer for
 *              every target. A further call copies nothing: the same line, or
 *              `DONE` after the `DONE` of prove. No rule loses text here.
 *            check <id>
 *              Run after the agents returned and the cuts of prove are made,
 *              once more after the send-back.
 *              A changed file is a rule of viber/ (now or in state.json) whose
 *              content differs from state.json: new, changed or deleted. It
 *              belongs to the target whose note names it in a `file:` line, as
 *              the path before its first `|` (the first such note), else the target it was assigned to by
 *              prepare, else the target its `paths:` give by the rule of
 *              prepare 2, else the first target.
 *              Violations of a target: a changed file over 2000 bytes, a
 *              changed file with no `paths:`, the net growth of its changed
 *              files (bytes now minus bytes in state.json, a deleted file
 *              negative) over its room.
 *              First check with violations of a target: prints one line
 *                BACK: <brief> | <violation> | <violation>...
 *              each violation one of
 *                take off: <n> bytes from <file>   (over the rule limit)
 *                no paths: <file>
 *                take off: <n> bytes               (growth over its room)
 *              The skill sends that agent back once with them.
 *              A later check with violations of a target sent back: prints
 *              nothing for it and records for the report, replacing the last
 *              record, `OVER: <file> <n> bytes` per file over the limit,
 *              `OVER: <dir> <n> bytes` for growth over the room, `no paths:
 *              <file>` per file with none. Nothing is deleted or restored: the
 *              user decides before committing.
 *              Prints `DONE` when it printed no BACK line. Rewrites state.json.
 *            request <id>
 *              The start of the mode `check` of the skill, whatever
 *              `build.checks` of .claude/viber.yml says; the description of the
 *              user is no argument, the skill hands it to the agent.
 *              With no .claude/checks/run.test.mts, the runner: prints one
 *              `REFUSED: ...` line that names /viber:setup, exit 3, nothing
 *              written.
 *              Else clears <work>, copies every file of .claude/checks/,
 *              uncommitted and git-ignored ones included, to
 *              <work>/checks-before/ and the rule file of every check to
 *              <work>/checks-before-rules/, runs the runner once to note the
 *              checks red before the agent, writes <work>/state.json and
 *              <work>/check-brief.md, one `<label>: <value>` a line:
 *                root: <the repository root>
 *                runner: <the runner>
 *                note: <work>/check-note.md   the note file the agent writes
 *              Prints `BRIEF: <work>/check-brief.md`: one check-writer. Then
 *              `PROMPTS: <work>/check-prompts.md`, here and after the `BRIEF:` of
 *              `turn`: what its prompt names on `prompts:` (scripts/lib/prompts.ts
 *              of the plugin), written anew for a `BACK:`.
 *            prove <id>
 *              Run after each return of the check-writer: puts the runner back
 *              when the agent changed it, runs it on the whole repository,
 *              verifies the pairs of check and rule file the run is about and
 *              writes the runner's output to <work>/checks-<1|2>.log, then one
 *              line per mismatch, `check <id> fails: <what>`: no rule file, a
 *              rule file without its check, `paths:` other than the check's
 *              `files`, a text that is not one line of at most 150 bytes.
 *              The run is about each check whose file or rule file differs from
 *              the copy, that an `added:`, `corrected:` or `removed:` line names
 *              or that a `covers:` line of a candidate names, and each check of a
 *              `no rule file:` line of the brief. The rule file of
 *              any other check is not verified.
 *              Red below is a mismatch or a red runner, unless the only checks
 *              it fails were red before the agent and are not among those the
 *              run is about, a check whose rule file alone was missing and is
 *              added counting as not among them.
 *              Green: prints `DONE`, the changes stay in the work tree. After
 *              `turn`, one line comes before it per target with a rule whose
 *              check stands (a `covers:` line, its check file and valid rule file there, no
 *              `refused:` or `linter:` line for the same candidate):
 *                CUT: <brief> | cut: <work>/cut-<k>.md
 *              the file holding per such rule the lines `rule: <file> | <the
 *              rule line>`, `check: <id>`, `covered: all | <the part>`. The
 *              skill sends that agent back with it, and only then does a rule
 *              lose text: a refused or restored check cuts nothing.
 *              First red: prints
 *                BACK: <brief> | red: <log> | prompts: <file>
 *              The skill sends the agent back once with it.
 *              Second red: puts every file of .claude/checks/ and the rule file
 *              of every check back to its copy, an added one deleted, any other
 *              rule left as it is, and prints `DONE`.
 *              After a `DONE` a further call prints the same `CUT:` lines and
 *              `DONE`, and runs nothing.
 *            report <id>
 *              Joins the notes of every target with the findings of prepare
 *              and check into <work>/report.md and prints it. A note line
 *              counts only by its prefix, after indentation and a `- ` or `* `
 *              bullet; any other line is ignored:
 *                check: <a linter or test check to add>
 *                claude: <a suggestion for the root CLAUDE.md>
 *                removed: <file> - <reason>
 *                file: <path> | <file>, <file>   every rule file the agent
 *                                  wrote, changed, moved or deleted, then the
 *                                  files proving it (read by check, and by
 *                                  report for the rules with no reason)
 *              with `checks: on` in the brief, instead of `check:`:
 *                checkable: <file> | <rule line>   a check can verify it, its text
 *                                  still in the file (read by turn only)
 *                linter: <linter rule> - <file> | <rule line>   a ready rule that is off
 *                text: <file> | <rule line> - <why no check can verify it>
 *              and in the note of the check-writer:
 *                added: <id> | known: <n>       n old violations in `known`
 *                corrected: <id> | known: <n>
 *                removed: <id> - <reason>
 *                rule file: <id>           added to a check of a `no rule file:` line
 *                refused: <problem> - <reason>
 *                linter: <rule> - <what it catches>
 *              where a candidate of `turn` is answered by its number, by one of
 *                covers: <n> | <id> | all, or the part of the rule covered
 *                refused: <n> - <reason>
 *                linter: <n> - <rule> - <what it catches>
 *              the report giving `<file> | <rule line>` in place of <n>.
 *              The report: `# Rules report`, then each non-empty section in
 *              this order, `## <heading>`, an empty line, one `- ` line each:
 *                Proposed checks   the `check:` texts
 *                CLAUDE.md         the `claude:` texts
 *                Removed rules     the `removed:` texts
 *                Dead rules        `deleted: <path>`, `kept, uncommitted: <path>`
 *                Over budget       the OVER and `no paths:` records of check
 *                Checks            the `added:`, `corrected:`, `removed:` and `rule file:` lines
 *                                  of the check-writer; none after a restore
 *                Restored checks   after a second red: whether the runner or
 *                                  a rule file failed, the log, `failed: <id>`
 *                                  per failing check, `put back: <path>` per file
 *                Refused checks    the `refused:` texts
 *                Linter rules to enable  the `linter:` texts, the editors' first
 *                Rules kept as text  with `checks: on` only: the `text:` texts,
 *                                  each candidate with no standing check and no
 *                                  answer, with the reason, and `no reason given:
 *                                  <path>` per rule file of a target that no line
 *                                  of this section or the two before it names
 *                Checks left with no rule file  `<id>: the check does not load`
 *                Missing notes     each note file absent
 *   cwd    : any directory inside the host project, a git repository.
 *   exit   : 0 done; 3 a rewrite or a request refused; 2 with one `error: rules.sh: ...`
 *            line on stderr on a bad argument (an unknown subcommand or mode, a
 *            bad id, a target or a picked file outside the repository, a target
 *            that is no directory, a picked file absent, not a
 *            rule or inside viber/, two picked files or a picked file and a
 *            rule of viber/ with one file name, compared ignoring case, a
 *            picked file named check-<id>.md),
 *            outside a repository, with no or a damaged state.json for check,
 *            turn, prove and report, a state.json without a check-writer for prove, or on a failed file operation. Exit 3 and every exit
 *            2 but a failed file operation of prepare change no file.
 */

import { run } from "./lib/rules-run.ts";

process.exitCode = run(process.argv.slice(2), process.cwd());
