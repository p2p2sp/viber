/*
 * plan.ts - names the work files of a plan, checks a plan draft, lands it as
 * the plan, orders its tasks and lists the decision records staged for it. The entry holds no logic: lib/plan-run.ts
 * runs the subcommand.
 *
 * It exists because everything it decides is a fact of the text and the tree:
 * a model that checks a plan by reading misses a rule on every pass, and one
 * that copies a plan retypes it. The wave of a task, its model and the lock on
 * integration tasks are functions of the task fields, so no model spends a
 * thought on them. The full-planner skill runs it through the wrapper plan.sh;
 * `order` shows the order of a landed plan. The full-implementor skill's build.ts
 * imports lib/plan-parse.ts, lib/plan-order.ts and lib/adapters/tree.ts: the
 * task block and the order have one reader.
 *
 * Contract:
 *   argv   : start <intent> [<issue>] | next <intent> <id> <line>... (the run, see
 *            `run` under stdout: the full-planner skill calls these two and `drop`; the
 *            steps below are what they run) | at <intent> |
 *            paths <intent> | head <draft> <intent> |
 *            maps <code map> <tests map> | sizes <code map>
 *            <draft> <intent> | split <draft> <intent> <code map> <tests map> |
 *            check <draft> <intent> | land <draft> <intent> <plan> [<issue>] |
 *            order <plan> | adr <adr dir> | drop <adr dir> <file>... <issue> is `#<n>`, `<n>` or a GitHub issue link.
 *            <intent> is the `intent.md` of the phase: it names the run's
 *            directory, its text is not judged.
 *            A relative path resolves against the cwd, or, when no file is
 *            there, against the work tree root if one is there; a backslash
 *            read as "/".
 *   cwd    : any directory inside the host project: the tree is the work tree
 *            git reports for it, the cwd itself outside a repository.
 *   reads  : the files named in argv (for `adr` and `drop` the `.md` files of <adr dir>), the tree's file list (tracked and
 *            untracked, ignored left out), for `check` and
 *            `land` the names in <work>/adr, for `head`, `land`, `sizes` and
 *            `split` the phases file of the change (`phases.md` beside the
 *            phase directory of <intent>; `paths` too), for `split`
 *            <work>/split-before.md, <work>/split-before-phases.md and
 *            <work>/phase.md, for `check`, `land` and the run
 *            <root>/.claude/viber.yml and whether
 *            <root>/.claude/verification/run.test.mts is there (see
 *            Verification under `check`),
 *            <work> being <root>/.temp/viber/<change>-<P dir> for an <intent>
 *            in a phase directory (`<change>/P<n>[-<k>]/intent.md`), else
 *            <root>/.temp/viber/<the name of its directory>.
 *   writes : `land` only <plan>, its directories created; `sizes`
 *            <work>/split-before.md, a copy of <draft>, and
 *            <work>/split-before-phases.md, a copy of the phases file of the
 *            change (removed when it has none); `split`
 *            <draft> and <code map>, in place, and the phases file of the
 *            change; `paths`, `head` and `sizes` <work>/phase.md, the slice of
 *            that file (phaseSlice of scripts/lib/phase-dir.ts of the plugin:
 *            the shared facts, the current phase, the titles behind it), the
 *            only part of it an agent is handed, removed when the change has
 *            no phases file; `paths` removes
 *            <work>/adr and <work>/plan-draft.md, `head` on `PASS`
 *            <work>/adr; `drop` removes the named
 *            files of <adr dir>.
 *   stdout :
 *     run   : `start` and `next` (lib/plan-drive.ts) print blocks, a blank line
 *             between two, and keep the run in <work>/planner.json, the prompts
 *             of its agents in <work>/prompts/ (scripts/lib/prompts.ts of the
 *             plugin). `start` runs `paths` and sends the writer. `next` takes
 *             what the block <id> was answered with, one argument a line: the
 *             lines of an agent's return (none it must hold, `DRAFT:`, `MAP:`,
 *             `ADR:` or `VERDICT:`: sent once more, a second one ends the
 *             run), the plan file of `PLAN MODE`, one answer a question of
 *             `ASK`, one a line of `OPEN`, `DISMISSED` for a question the user dismissed:
 *             asked once more, a second time ends the run (one on a failed
 *             review: at once). An answer that is no option of a question on
 *             the size or a staged record settles nothing: asked again. One
 *             on a failed review is the user's word on the fix: kept by a
 *             `RECORD` block and handed to the writer as a `fix:` line beside
 *             `review:`, then one more review. A call waits for the one before it
 *             (<work>/planner.lock). <id> `reject` hands the user's words on a
 *             plan they rejected. An id nothing awaits changes nothing: `WAIT`.
 *             Blocks: `DISPATCH: <agent> | id: <id>` and `MESSAGE: <agent> |
 *             id: <id>` (to the writer at work) with the body below; `ASK | id: <id>` with
 *             `header:`, `question:`, `option: <label> | <description>` lines,
 *             4 questions at most, the rest after them; `OPEN | id: <id>` with
 *             the `OPEN:` lines; `RECORD` with the decisions to keep in
 *             intent.md, and once records were ruled on `STAGED: <adr dir>`
 *             with their lines; `SAY`; `PLAN MODE | id: <id>`; `LANDED:
 *             <plan>` (read by the plan gate); `EXIT | id: <id>`; `WAIT`;
 *             `END` with the lines to show. The order:
 *               head   : the writer writes the sections, `head` checks them.
 *               maps   : both mappers, once a run, and, on an `adr:` line,
 *                        the adr agent; `maps` reads them. A `CONFLICT:`
 *                        line is asked about; any answer but keeping the
 *                        requirement rewords it, then `head` and the records
 *                        again. Then an `OVER:` line, then the staged records.
 *               split  : `sizes`, the writer (with the answers it has not seen
 *                        yet), `split`, once more on `OVER:`; then `head`
 *                        and the records again.
 *               tasks  : the writer writes the tasks, `check` checks them;
 *                        `LARGE:` is asked about once a run.
 *               review : `land`, then viber:full-plan-reviewer, from the second on
 *                        with `changed:`. The first two `FAIL` go to the
 *                        writer; the third, one after a landing that changed
 *                        nothing and each after `Fix again` ask the user.
 *             A failed check goes back to where it is mended: `OPEN:` to the
 *             user, then the writer, any other line to the writer. The fifth
 *             of one kind in a row (third of `split`) ends the run.
 *             A round is a message to the writer at work, unless its step
 *             changed, `split` or plan mode came between or it had two messages.
 *             A writer that replaces one fixing a split is handed the `split:`
 *             lines again.
 *             While the plan may hold a verification task (see Verification
 *             under `check`), the writer of the tasks and the reviewer get a
 *             line `verification: <kind>, <kind>`, by which prompts.ts adds
 *             the parts on such a task and on each kind; with no kind there is
 *             no line and no part. With an entry under `build.gates` of
 *             .claude/viber.yml the writer of the tasks gets a line `gates:
 *             <root>/.claude/viber.yml`, by which prompts.ts adds the part
 *             keeping those commands out of every `Verify`; `check` sends
 *             back a `Verify` that runs one. Kinds listed with no runner installed: a
 *             `SAY` block of one line naming /viber:verification stands
 *             before `EXIT`.
 *     at    : `intent: <intent>`, then the lines of `paths`, nothing removed.
 *     paths : `draft:`, `code-map:`, `tests-map:`, `review:`, each an absolute
 *             path under <work>/, then `phases: <work>/phase.md`, the
 *             slice, there or not. Creates nothing but the slice; removes <work>/adr and the draft, void once the phase
 *             is planned anew: call it once per run, never after a rework of
 *             the requirements, which the draft holds. An <intent> not named
 *             `intent.md`: refused, exit 2.
 *     head  : checks what stands above `## Tasks` in a draft, its tasks
 *             written or not, before the mapping and after each rework of
 *             it. `PASS`, and on a draft holding a `- D<n>: ` item also
 *             `adr: <work>/adr`, the directory the adr agent stages its
 *             decision records in, and `stamp: <yyyyMMddHHmmss>`, the local
 *             time that names them; the records staged before are removed.
 *             Or, nothing removed, one line per problem:
 *             `OPEN: line <n>: <text>` for an `OPEN:` line and for a line of
 *             a section carrying the gap marker `[?]` (in backticks, with no
 *             `?` behind it, it is a mention), `FIX: line <n>: <problem>` or
 *             `FIX: mandatory section '<name>' is missing` for a broken
 *             rule, `FIX: line <n> of <phases file>: <problem>` for the
 *             phases file of the change, when there is one: every `###` line
 *             outside a code block is `### P<n> - <title>`, ` (built)`
 *             optionally appended, numbered from P1 without gaps, at least
 *             one; code blocks closed. The rules of the draft:
 *               Sections   : `## ` headings in this order, each once and not
 *                            empty: Requirements, Out of scope (these two
 *                            mandatory), Must not change, Decisions,
 *                            Contracts, Constraints, Tests, Root cause,
 *                            Assumed (facts nobody confirmed, not binding
 *                            the build), Code. A code block stands only in
 *                            Contracts, closed; no `{{` or `}}` is left
 *                            outside one, nor in the title.
 *               Items      : every line of Requirements is `- R<n>: <text>`
 *                            and of Decisions `- D<n>: <text>`, numbered
 *                            upwards, each number once (one that went leaves
 *                            a gap), or is indented under one.
 *                            A place or case of an R is an indented
 *                            `- R<n>.<k>: <text>`, numbered likewise.
 *               Code       : every line is `- <path>[:<lines>] | <what is
 *                            there today> | <R ids>`, its R's declared.
 *               Files      : no other section but Contracts holds a file
 *                            path (`<directory>/<name>.<ext>`).
 *     maps  : `PASS`, or one `CONFLICT: <path> | <what the code does> | R<n>`
 *             line per `conflict | ...` entry of the code map (the code
 *             contradicts that R), then one `OVER:` line per map more than a
 *             quarter past its limit (rounded down): 90 entries for the code
 *             map, 8 of them marked `read`, 100 files named by its entries
 *             (a glob counted as the tree files it matches, a `conflict`
 *             line as none), 30 entries for the tests
 *             map. The line of a limit one R of the code map breaks alone
 *             ends in `; R<n> alone holds|names|marks <count>, which no
 *             split brings under`. An entry is a written line that is no `#`
 *             comment. The map is a start for the writer: no other rule holds
 *             it, and nothing sends it back.
 *     sizes : `BUDGET: <e> entries | <r> read | <f> files`, then one `SIZE:
 *             R<n> | <e> entries | <r> read | <f> files` line per R the code
 *             map names, in id order: the entries carrying that R, those of
 *             them marked `read` and the files they name (counted as for
 *             `maps`), an
 *             entry counted for each of its R's. The budget is what the sizes
 *             of the R's a split keeps may sum to: each limit of `maps` times
 *             the sum of the sizes over the entries of the map, rounded down,
 *             never under the limit. Nothing on a map naming no R. Saves
 *             <draft> and the phases file of the change as they are, before
 *             the writer splits the draft, for `split`, and cuts the slice anew.
 *             The ids of an entry are its last field that is nothing but
 *             `R<n>` and `R<n>.<k>` ids, separated by blanks or commas; a
 *             sub-item counts for its R, here and in `split`.
 *     split : makes whole a draft from which the plan writer moved R's into a
 *             new phase of the slice <work>/phase.md, right below the current
 *             one (`### P<n> - <title>` headings outside code blocks, the shared
 *             facts above the first). Both phases take the place of the
 *             current one in the phases file saved by `sizes` (behind its
 *             last phase when all are built; the slice is the file when there
 *             was none), numbered here, the phases behind numbered on, no
 *             other line changed. The R and D items still declared
 *             are numbered from 1 in their order, every `R<n>`/`D<n>` above
 *             the tasks following (of a `## Code` line only
 *             those of its ids field, of a code block none). `## Tasks` and all below it are
 *             cut, written for the R's before the split: the tasks are planned anew. Each code-map entry keeps the R's still
 *             declared, renumbered, and goes when none is left. Then `PASS`,
 *             `NOW: P<n> - <title>` (the first phase heading of the phases
 *             file not ending in ` (built)`) and one `LATER: P<n> - <title>`
 *             line per phase after it, then one `WHOLE: <the text of that OVER: line>` line
 *             per limit the cut maps are still past that one kept R breaks
 *             alone; or, past any other limit, the `OVER:` lines of `maps`,
 *             the files written all the same. Or `FIX:`
 *             lines, nothing written: a bare number behind an id (`R2-4`, `R2 to
 *             4`) may end a range whose ids change, the slice is missing, Requirements holds no R item, an id is
 *             declared twice, the slice holds other than two phases, a
 *             code block never closed or shared facts that changed, or `line <n>` of the draft names an id that went
 *             (an R the map still names or below the highest declared, a D
 *             below the highest declared). No saved draft: refused, exit 2.
 *             A second call changes nothing.
 *     check : `PASS`, followed by `LARGE: <n> tasks, past 25` on a plan of
 *             more than 31 tasks; or one line per problem: `OPEN: line <n>:
 *             <text>` for an `OPEN:` line of the draft, `FIX: <T<n> | line <n> | R<n>>: <problem>` for a
 *             broken rule.
 *             A draft is `# <title>`, the sections of `head`, held to its
 *             rules here and by `land` too (the phases file is not), and,
 *             anywhere above `## Tasks` outside a code block, optional `OPEN:` lines, `## Tasks`, then
 *             `### T<n> - <title>` blocks numbered from 1; the title is the
 *             subject of the task's commit, the template asks for at most 64
 *             characters and no rule holds it to that. A block holds the
 *             fields Delivers, Covers, Files, Blocked-by, TDD, Tests,
 *             DoD and Verify once each, Consumes, Produces, Hard and UI optionally, Model never, and
 *             nothing else. The rules:
 *               Covers     : `R<n>`/`D<n>` ids of the draft; every R of the
 *                            draft is covered by some task. Every sub-item
 *                            `R<n>.<k>` of the draft is named in a DoD clause
 *                            of a task covering `R<n>`.
 *               Files      : repo-relative paths separated by commas. `+`
 *                            marks a file the task creates (absent from the
 *                            tree), `-` one it deletes, `~` one it only adds
 *                            its own entries to; any but a `+` path is in
 *                            the tree or created by an earlier task. An
 *                            entry with `*` or `?` is a glob (`**`
 *                            crosses directories), unmarked, matching at least
 *                            one file. No entry names a decision record
 *                            the adr agent writes: `docs/adr/<name>` for a
 *                            `<name>` staged in <work>/adr, and, once it
 *                            staged any, a new `docs/adr/<digits>-<slug>.md`;
 *                            the build lands those. `\`, a repeated `/` and
 *                            case are ignored in that test. With nothing
 *                            staged a task creates the record. No entry
 *                            holds a placeholder (`<`, `>`, `{`, `}`,
 *                            `yyyy`, `YYYY`): a name known only when the
 *                            file is made is left out, a DoD clause places
 *                            it, the coder reports it in FILES. `none`
 *                            when that file is the task's only one. At most
 *                            30 files, a glob counted as the tree files it
 *                            matches: past it the task is split.
 *               Blocked-by : `none` or lower-numbered task ids.
 *               Consumes   : ids of other tasks of the plan, each with a
 *                            Produces line, none also in Blocked-by. It
 *                            orders nothing.
 *               TDD        : `optional` (the coder picks the order of tests
 *                            and code by its rules), or `none (<reason>)`
 *                            with no-runtime, refactor, shape or integration,
 *                            and verify in a plan that may hold a
 *                            verification task.
 *               Tests      : none, unit, composite or integration; not none on
 *                            TDD optional. integration on TDD none
 *                            (integration), which takes no other value, on
 *                            none (refactor) or beside a Hard line. On any
 *                            task without it no `+` path of Files is an
 *                            integration test and Verify runs none (a build,
 *                            and a path behind an option leaving it out, are
 *                            no run): a path in a directory named
 *                            integration-tests and the like or ending in
 *                            `.IntegrationTests`, in one named integration
 *                            below a directory of tests, or holding
 *                            `.integration.`.
 *               Test files : on TDD optional Files names one, by the names
 *                            the common runners look for, or a `.rs` file. In
 *                            a draft with Root cause, each test file of Code
 *                            stands in the Files of some task: the build
 *                            commits a file dirty at its start for no other.
 *               UI         : yes.
 *               DoD        : `- ` clauses on the lines below, at least one.
 *                            Each clause of TDD none (integration), and one
 *                            of a Hard task with Tests integration, ends
 *                            ` | mistake: <...> | why real: <...>`.
 *               Verify     : one line, not wrapped in backticks.
 *               Verification : a plan may hold a task of each kind that
 *                            `build.verification` of <root>/.claude/viber.yml
 *                            lists and the planner has a task for
 *                            (PLANNED_KINDS of scripts/lib/prompts.ts),
 *                            once <root>/.claude/verification/run.test.mts is
 *                            there. With no such kind `none (verify)` is no
 *                            TDD value and no line names it. With one, a task
 *                            of TDD none (verify) has Tests none, names in
 *                            Files exactly one definition
 *                            `.claude/verification/defs/<kind>-<slug>.mts`
 *                            (lowercase letters, digits, hyphens) of an
 *                            enabled kind no earlier task holds, and a Verify
 *                            that runs no test: a part of the command naming
 *                            a test runner counts as a run unless it carries
 *                            `list`, `--list...`, `-list`, `--collect-only`,
 *                            `--co`, `--dry-run` or `--no-run`.
 *     land  : the lines of `check` when the draft fails it, nothing written.
 *             Else `LANDED: <plan>` and `changed: all | none | <section>,T<n>,T<n>`:
 *             the sections (a removed one too) and the tasks whose text
 *             differs from the plan <plan> held before, `all` when it held
 *             no task. The plan written is the hand-off line
 *             `Invoke the viber:full-implementor skill to implement this
 *             plan.`, the title, `Intent: <intent>`, `Plan: <plan>`, `Phases:
 *             <phases file>` when the change has one, `Issue:
 *             <#n or link>` when an <issue> is given, one `ADR: <path>` line per `.md` file of <work>/adr (each path
 *             repo-relative inside the tree; build.ts moves those files to
 *             docs/adr/ at its start), the sections of the draft as written, `## Order` with one `- Wave
 *             <k>: T<n>, T<n>` line per wave, then `## Tasks` with each block
 *             as written plus a `Model:` line above `DoD:`. Only the lines
 *             above the first `## ` heading are facts of the run: a section
 *             may quote a line of the same form.
 *             Model: opus on a task carrying `Hard:` or `UI:`, else haiku
 *             on TDD none (no-runtime), sonnet on none (shape) or none
 *             (refactor), opus otherwise.
 *             Wave: one past the last wave of the tasks it runs after, those
 *             being its Blocked-by, every lower-numbered task sharing a
 *             file with it (a glob counted as the files it matches),
 *             every lower-numbered task whose glob matches a literal path of
 *             it or whose literal path its glob matches, and every
 *             lower-numbered task whose glob matches a literal path of an
 *             earlier task that a glob of it matches too; a file both tasks
 *             mark `~` counts in none of these; a task with Tests
 *             integration moves on to the first wave holding no other such
 *             task.
 *     adr   : for each `.md` file of <adr dir>, a staged new record, one line
 *             `ADR: <file> | <title> | <decision sentence> | Rejected:
 *             <option>`: <file> the file name, <title> the text of the first
 *             `# ` line, <decision sentence> the first sentence of the
 *             paragraph after the `Status:` line, <option> the text after
 *             `Rejected: `. A field the record does not hold is `?` and the
 *             record is still listed. A rewritten old record whose `Status:`
 *             line reads `superseded by docs/adr/<new>`, or whose `Addendum`
 *             paragraph names `docs/adr/<new>`, <new> being staged, prints no
 *             line of its own: it is one line `  also: <old file> |
 *             <superseded|deprecated|addendum>` under the `ADR:` line of
 *             <new> (an addendum line reading `- superseded by
 *             docs/adr/<new>` is `superseded`, one reading `- deprecated`
 *             is `deprecated`), one per rewrite. A rewrite naming no staged
 *             record (a record whose `Status:` line is `deprecated`, an
 *             `Addendum` naming no staged record, a `Status:` line
 *             `superseded by docs/adr/<X>` with <X> not staged) prints one line
 *             `CHANGE: <file> | <superseded|deprecated|addendum> | <sentence>`,
 *             <sentence> being the deprecation sentence, the addendum text or
 *             `superseded by docs/adr/<X>`, and no `ADR:` line and no warning.
 *             Lines follow the file names in order. An empty or missing <adr dir>
 *             prints nothing. Writes nothing.
 *     drop  : `drop <adr dir> <file>...` removes each named <file> of <adr dir>
 *             together with every rewrite joined to it (the `  also:` lines of
 *             its `adr` group) and prints `DROPPED: <file>` once per file
 *             removed. A <file> that is not staged prints `MISSING: <file>`,
 *             the other files are still removed. A <file> that is a rewrite
 *             joined to another record removes only itself, that record
 *             stays. After `drop`, `land` names only the files still staged.
 *     order : for a landed plan, one `wave <k>: T<n> T<n>` line per wave, then
 *             per task `T<n> | model: <m> | tdd: <value> | integration:
 *             true|false | after: none | T<n>, T<n> (file)`, `(file)` marking
 *             a task it follows only because they share a file, a glob of one
 *             matches a literal path of the other, or a glob of each matches
 *             the same literal path of an earlier task.
 *   stderr : one line naming the cause when the exit is 2, the usage on a
 *            call that matches no subcommand.
 *   exit   : 0 on PASS, LANDED, for sizes, order, adr, drop (also with a `MISSING:` line) and paths; 1 with CONFLICT, OVER, OPEN or
 *            FIX lines (of `head` too); 2 on bad usage, an <issue> that is none, an <intent> of `paths` not named `intent.md`, an unreadable or unwritable file
 *            or a plan with no task (stdout empty).
 */

import { systemClock } from "./lib/adapters/clock.ts";
import { nodeFs } from "./lib/adapters/fs.ts";
import { projectTree } from "./lib/adapters/tree.ts";
import { runDrive } from "./lib/plan-drive.ts";
import { runPlan } from "./lib/plan-run.ts";

const argv = process.argv.slice(2);
const run = argv[0] === "start" || argv[0] === "next" ? runDrive : runPlan;
const result = run(argv, process.cwd(), { fs: nodeFs, tree: projectTree, clock: systemClock });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
