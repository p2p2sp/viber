/*
 * plan.ts - names the work files of a plan, checks a plan draft, lands it as
 * the plan, orders its tasks and lists the decision records staged for it. The entry holds no logic: lib/plan-run.ts
 * runs the subcommand.
 *
 * It exists because everything it decides is a fact of the text and the tree:
 * a model that checks a plan by reading misses a rule on every pass, and one
 * that copies a plan retypes it. The wave of a task, its model and the lock on
 * integration tasks are functions of the task fields, so no model spends a
 * thought on them. The planner skill runs it through the wrapper plan.sh;
 * `order` shows the order of a landed plan. The spec-implementor skill's build.ts
 * imports lib/plan-parse.ts, lib/plan-order.ts and lib/adapters/tree.ts: the
 * task block and the order have one reader.
 *
 * Contract:
 *   argv   : start <intent> [<issue>] | next <intent> <id> <line>... (the run, see
 *            `run` under stdout: the planner skill calls these two and `drop`; the
 *            steps below are what they run) | at <intent> |
 *            paths <intent> | head <draft> <intent> |
 *            maps <code map> <tests map> [<draft> <intent>] | sizes <code map>
 *            <draft> <intent> | split <draft> <intent> <code map> <tests map> |
 *            check <draft> <intent> <code map> | land <draft> <intent> <code map> <plan> [<issue>] |
 *            order <plan> | adr <adr dir> | drop <adr dir> <file>... <issue> is `#<n>`, `<n>` or a GitHub issue link.
 *            <intent> is the `intent.md` of the phase: it names the run's
 *            directory, its text is not judged.
 *            A relative path resolves against the cwd, or, when no file is
 *            there, against the work tree root if one is there; a backslash
 *            read as "/".
 *   cwd    : any directory inside the host project: the tree is the work tree
 *            git reports for it, the cwd itself outside a repository.
 *   reads  : the files named in argv (for `adr` and `drop` the `.md` files of <adr dir>), the tree's file list (tracked and
 *            untracked, ignored left out), for `maps` on a code map with a
 *            `gone` line the text of the tree's files, and for `check` and
 *            `land` the names in <work>/adr, for `head`, `land`, `sizes` and
 *            `split` the phases file of the change (`phases.md` beside the
 *            phase directory of <intent>), for `split`
 *            <work>/split-before.md and <work>/split-before-phases.md,
 *            <work> being <root>/.temp/viber/<change>-<P dir> for an <intent>
 *            in a phase directory (`<change>/P<n>[-<k>]/intent.md`), else
 *            <root>/.temp/viber/<the name of its directory>.
 *   writes : `land` only <plan>, its directories created; `sizes`
 *            <work>/split-before.md, a copy of <draft>, and
 *            <work>/split-before-phases.md, a copy of the phases file of the
 *            change (removed when it has none); `split`
 *            <draft> and <code map>, in place, never the phases file; `paths` removes
 *            <work>/adr and <work>/plan-draft.md, `head` on `PASS`
 *            <work>/adr; `drop` removes the named
 *            files of <adr dir>.
 *   stdout :
 *     run   : `start` and `next` (lib/plan-drive.ts) print blocks, a blank line
 *             between two, and keep the run in <work>/planner.json, the orders
 *             of its agents in <work>/orders/ (scripts/lib/orders.ts of the
 *             plugin). `start` runs `paths` and sends the writer. `next` takes
 *             what the block <id> was answered with, one argument a line: the
 *             lines of an agent's return (none it must hold, `DRAFT:`, `MAP:`,
 *             `ADR:` or `VERDICT:`: sent once more, a second one ends the
 *             run), the plan file of `PLAN MODE`, one answer a question of
 *             `ASK`, one a line of `OPEN`, `DISMISSED` for a question the user dismissed:
 *             asked once more, a second time ends the run (one on a failed
 *             review: at once). A call waits for the one before it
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
 *               maps   : both mappers and, on an `adr:` line, the adr agent;
 *                        `maps` checks them. A `CONFLICT:` line is asked about
 *                        unless kept before; any other answer rewords the R
 *                        and starts the maps anew, an R twice at most. Then an
 *                        `OVER:` line, then the staged records.
 *               split  : `sizes`, the writer (with the answers it has not seen
 *                        yet), `split`, once more on `OVER:`;
 *                        then `head`, the tests map and the records, the code
 *                        map too once an answer reworded an R in the split.
 *               tasks  : the writer writes the tasks, `check` checks them;
 *                        `LARGE:` is asked about once a run.
 *               review : `land`, then viber:plan-reviewer, from the second on
 *                        with `changed:`. The first five `FAIL` go to the
 *                        writer; the sixth, one after a landing that changed
 *                        nothing and each after `Fix again` ask the user.
 *             Any failed check goes back to where it is mended: a line of the
 *             map to its mapper, `UNMAPPED:` to the mapper, then the writer,
 *             `OPEN:` to the user, then the writer, any other to the writer. The fifth
 *             of one kind in a row (third of `maps` and `split`) ends the run.
 *             A round is a message to the writer at work, unless its step
 *             changed, a mapper, `split` or plan mode came between or it had two messages.
 *     at    : `intent: <intent>`, then the lines of `paths`, nothing removed.
 *     paths : `draft:`, `code-map:`, `tests-map:`, `review:`, each an absolute
 *             path under <work>/, then `phases: <path>`: `phases.md` of the
 *             change, there or not, relative to the work tree root. Creates
 *             nothing; removes <work>/adr and the draft, void once the phase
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
 *                            from 1 without gaps, or is indented under one.
 *                            A place or case of an R is an indented
 *                            `- R<n>.<k>: <text>`, numbered from 1 likewise.
 *               Code       : every line is `- <path>[:<lines>] | <what is
 *                            there today> | <R ids>`, its R's declared.
 *               Files      : no other section but Contracts holds a file
 *                            path (`<directory>/<name>.<ext>`).
 *     maps  : with <draft>, one `FIX: R<n>.<k> has no map line` line per
 *             sub-item of an R (an indented `- R<n>.<k>: ` line of
 *             Requirements) that no entry, `met` or `none` line of the code
 *             map names in its ids. Also
 *             one `FIX: map line <n>: <problem>` line per code-map entry
 *             whose first field (read as for `check`) is not one path Files
 *             takes (a `+` glob neither) and is not `none`, `conflict`,
 *             `met` or `gone`. Also one `FIX: gone '<name>' is in <n> files
 *             the map does not name: <path>, <path>: ...` line per name of a
 *             `gone | <name> | <R ids>` line (what the change removes or
 *             renames, backticks cut) that a tree file holds whole, not
 *             inside a longer identifier, or, for a qualified name (`A.B`,
 *             `A::B`) whose parts are all identifiers and whose last member
 *             opens on a capital letter (no path, file name or dotted key),
 *             as that member in `"`, `'` or backtick quotes,
 *             while no line of the map names
 *             that file: an entry (a glob as the files it matches), a `met`
 *             or `conflict` line, or a `# <path or glob> | <why>` line, a
 *             path ending in `/` as every file below it. The maps, the files
 *             beside <intent>, <draft>, the phases file of the change (as for
 *             `paths`), its mockup (`prototype.html` beside the phases file)
 *             and a file past 1,000,000 characters are not searched. `FIX:` lines and nothing else:
 *             the mapper rewrites the map. Else
 *             `PASS`, or one `CONFLICT: <path> | <what the code does> | R<n>`
 *             line per `conflict | ...` entry of the code map (the code
 *             contradicts that R), then one `OVER:` line per map more than a
 *             quarter past its limit (rounded down): 90 entries for the code
 *             map, 8 of them marked `read`, 100 files named by its entries
 *             (a glob counted as the tree files it matches, a `none`,
 *             `conflict` or `met` line as none), 30 entries for the tests
 *             map. The line of a limit one R of the code map breaks alone
 *             ends in `; R<n> alone holds|names|marks <count>, which no
 *             split brings under`. An entry is a written line that is no `#`
 *             comment, no `gone` line and whose ids field (the last, ` | read` left out) does
 *             not name a phase (`P<n>`) with no `R<n>`: a later phase's work
 *             is no entry, for `check` and `land` too. Last, under `PASS` too,
 *             one `MET: <path> | <what the
 *             code does> | R<n>` line per `met | ...` entry (the code already
 *             does that R): the user is told, nothing is asked.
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
 *             the writer splits the draft, for `split`.
 *             The ids of an entry are its last field that is nothing but
 *             `R<n>` and `R<n>.<k>` ids, separated by blanks or commas; a
 *             sub-item counts for its R, here and in `split`.
 *     split : makes whole a draft from which the plan writer moved R's into a
 *             later phase of the phases file of the change
 *             (`### P<n> - <title>` headings outside code blocks, the shared
 *             facts above the first). The R and D items still declared
 *             are numbered from 1 in their order, every `R<n>`/`D<n>` above
 *             the tasks following (of a `## Code` line only
 *             those of its ids field, of a code block none). `## Tasks` and all below it, the
 *             `Dropped:` and the `Unmapped:` lines are cut, written for the
 *             R's before the split: the tasks are planned anew. Each code-map entry keeps the R's still
 *             declared, renumbered, and goes when none is left. Then `PASS`,
 *             `NOW: P<n> - <title>` (the first phase heading of the phases
 *             file not ending in ` (built)`) and one `LATER: P<n> - <title>`
 *             line per phase after it, then one `WHOLE: <the text of that OVER: line>` line
 *             per limit the cut maps are still past that one kept R breaks
 *             alone; or, past any other limit, the `OVER:` lines of `maps`,
 *             both files written all the same. Or `FIX:`
 *             lines, nothing written: a bare number behind an id (`R2-4`, `R2 to
 *             4`) may end a range whose ids change, the change has no readable phases file, Requirements holds no R item, an id is
 *             declared twice, the phases file holds no phase after the current
 *             one, the phases file lost or changed what it held when `sizes`
 *             saved it (its shared facts, a phase other than the
 *             current one, a phase behind it only renumbered; one new
 *             unbuilt phase right after the current one, which stays
 *             unbuilt; nothing held with no saved phases file or one with no
 *             unbuilt phase), or `line <n>` of the draft names an id that went
 *             (an R the map still names or below the highest declared, a D
 *             below the highest declared). No saved draft: refused, exit 2.
 *             A second call changes nothing.
 *     check : `PASS`, followed by `LARGE: <n> tasks, past 25` on a plan of
 *             more than 31 tasks; or one line per problem: `OPEN: line <n>:
 *             <text>` for an `OPEN:` line of the draft, `UNMAPPED: <path> |
 *             <R ids>` for an `Unmapped:` line of the draft (a file an R needs
 *             that the code map lacks: the planner sends it to the mapper;
 *             a path a line of the map names, as for `maps`, under whatever
 *             R, is a `FIX: line <n>:` for the writer instead),
 *             `FIX: <T<n> | line <n> | R<n> | map line <n>>: <problem>` for a
 *             broken rule.
 *             A draft is `# <title>`, the sections of `head`, held to its
 *             rules here and by `land` too (the phases file is not), and,
 *             anywhere above `## Tasks` outside a code block, optional `OPEN:` lines, `Dropped:
 *             <map path> | <Out of scope item or no change: <why>>` lines and `Unmapped: <path> |
 *             <R ids>` lines, `## Tasks`, then
 *             `### T<n> - <title>` blocks numbered from 1; the title is the
 *             subject of the task's commit, the template asks for at most 64
 *             characters and no rule holds it to that. A block holds the
 *             fields Delivers, Covers, Files, Blocked-by, TDD, Tests, Seam,
 *             DoD and Verify once each, Hard and UI optionally, Model never, and
 *             nothing else. The rules:
 *               Covers     : `R<n>`/`D<n>` ids of the draft; every R of the
 *                            draft is covered by some task. Every sub-item
 *                            `R<n>.<k>` of the draft is named in a DoD clause
 *                            of a task covering `R<n>`, unless the code map
 *                            names it only in `met` or `none` lines and
 *                            entries a `Dropped:` line names.
 *               Files      : repo-relative paths separated by commas. `+`
 *                            marks a file the task creates (absent from the
 *                            tree), `-` one it deletes; an unmarked or `-`
 *                            path is in the tree or created by an earlier
 *                            task. An entry with `*` or `?` is a glob (`**`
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
 *               TDD        : `required` (a bug fix), `optional` (the coder
 *                            picks the order of tests and code), or `none
 *                            (<reason>)` with no-runtime, refactor, shape or
 *                            repro.
 *               Tests      : none, unit, composite or integration; not none on
 *                            TDD required or optional; integration when a Files path lies
 *                            in a directory named integration (or
 *                            integration-tests and the like) or ending in
 *                            `.IntegrationTests`, or holds `.integration.`.
 *               Seam       : `<public entry> | <test file>` or `none`; not
 *                            none on TDD required, optional or none (repro). One `|`:
 *                            several entries go before it, several test files
 *                            after it, separated by commas, each file with an
 *                            optional ` (<note>)` behind it. Each file is a
 *                            Files entry, in the tree or created by an earlier
 *                            task (a test the task only runs); on TDD
 *                            required or optional at least one is a Files entry, on repro
 *                            at least one is in the tree and a Files entry:
 *                            the task's commit takes the failing test.
 *               UI         : names of the ui-designer skill's references
 *                            separated by commas: accessibility, app-shell,
 *                            cards, color, data-display, forms, icons,
 *                            landing, layout-spacing, mobile, motion,
 *                            motion-patterns, overlays, states, tokens,
 *                            typography.
 *               DoD        : `- ` clauses on the lines below, at least one.
 *               Verify     : one line, not wrapped in backticks.
 *               Code map   : every entry but `none`, `conflict`, `met` and `gone` (its path before the
 *                            first `|`, `+` with its blanks and a ` (<n>
 *                            files)` tail left out) is a file some task's
 *                            Files holds, a glob as every tree file it
 *                            matches. An entry naming a decision record the
 *                            adr agent writes (as in Files), or holding a
 *                            placeholder (as in Files), or whose path a
 *                            `Dropped:` line of the draft names, is skipped.
 *                            An entry that is not one path gets the
 *                            `FIX: map line` line of `maps`, never skipped.
 *                            The script does not judge a `Dropped:` line:
 *                            `land` carries it into the plan, where the plan
 *                            reviewer holds its item to Out of
 *                            scope, or its `no change: <why>` to the code.
 *     land  : the lines of `check` when the draft fails it, nothing written.
 *             Else `LANDED: <plan>` and `changed: all | none | <section>,T<n>,T<n>`:
 *             the sections (a removed one too) and the tasks whose text
 *             differs from the plan <plan> held before, `all` when it held
 *             no task. The plan written is the hand-off line
 *             `Invoke the viber:spec-implementor skill to implement this
 *             plan.`, the title, `Intent: <intent>`, `Plan: <plan>`, `Phases:
 *             <phases file>` when the change has one, `Issue:
 *             <#n or link>` when an <issue> is given, one `ADR: <path>` line per `.md` file of <work>/adr (each path
 *             repo-relative inside the tree; build.ts moves those files to
 *             docs/adr/ at its start), each `Dropped:` line of the draft as
 *             written, the sections of the draft as written, `## Order` with one `- Wave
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
 *             earlier task that a glob of it matches too; a task with Tests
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
 *   exit   : 0 on PASS, LANDED, for sizes, order, adr, drop (also with a `MISSING:` line) and paths; 1 with CONFLICT, OVER, OPEN, UNMAPPED or
 *            FIX lines (of `head` and `maps` too); 2 on bad usage, an <issue> that is none, an <intent> of `paths` not named `intent.md`, an unreadable or unwritable file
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
