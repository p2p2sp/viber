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
 *   argv   : paths <spec> | maps <code map> <tests map> [<spec>] | sizes <code map> <spec> |
 *            split <spec> <code map> <tests map> | check <draft> <spec>
 *            <code map> | land <draft> <spec> <code map> <plan> [<issue>] |
 *            order <plan> | adr <adr dir> | drop <adr dir> <file>... <issue> is `#<n>`, `<n>` or a GitHub issue link.
 *            A relative path resolves against the cwd, or, when no file is
 *            there, against the work tree root if one is there; a backslash
 *            read as "/".
 *   cwd    : any directory inside the host project: the tree is the work tree
 *            git reports for it, the cwd itself outside a repository.
 *   reads  : the files named in argv (for `adr` and `drop` the `.md` files of <adr dir>), the tree's file list (tracked and
 *            untracked, ignored left out), for `maps` on a code map with a
 *            `gone` line the text of the tree's files, and for `check` and
 *            `land` the names in <work>/adr, for `sizes` and `split` the
 *            phases file the spec's `Phases: <path>` line names (a relative
 *            path under the work tree root), for `split`
 *            <work>/split-before.md and <work>/split-before-phases.md,
 *            <work> being <root>/.temp/viber/<change>-<P dir> for a spec in a
 *            phase directory (`<change>/P<n>[-<k>]/spec.md`), else
 *            <root>/.temp/viber/<the spec's directory name>.
 *   writes : `land` only <plan>, its directories created; `sizes`
 *            <work>/split-before.md, a copy of <spec>, and
 *            <work>/split-before-phases.md, a copy of its phases file
 *            (removed when the spec names none or it is unreadable); `split`
 *            <spec> and <code map>, in place, never the phases file; `paths` removes
 *            <work>/adr and <work>/plan-draft.md; `drop` removes the named
 *            files of <adr dir>.
 *   stdout :
 *     paths : `draft:`, `code-map:`, `tests-map:`, `review:`, each an absolute
 *             path under <work>/, then `phases: <path>`: the phases file the
 *             spec's `Phases:` line names, or, with no such line, `phases.md`
 *             of the change (beside the spec's phase directory), where a
 *             split writes it; relative to the work tree root, as the spec's
 *             committed line names it. On a spec holding a `- D<n>: ` item also
 *             `adr: <work>/adr`, the directory the adr agent stages its
 *             decision records in, and `stamp: <yyyyMMddHHmmss>`, the local
 *             time that names them. Creates nothing; removes <work>/adr, the
 *             records an earlier run of the spec staged, and the draft, void
 *             once the spec is planned anew, reworded or split.
 *     maps  : with <spec>, one `FIX: R<n>.<k> has no map line` line per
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
 *             beside <spec>, the phases file of <spec> (as for `paths`) and a
 *             file past 1,000,000 characters are not searched. `FIX:` lines and nothing else:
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
 *             split of the spec brings under`. An entry is a written line that is no `#`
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
 *             <spec> and its phases file as they are, before the writer
 *             splits it, for `split`.
 *             The ids of an entry are its last field that is nothing but
 *             `R<n>` and `R<n>.<k>` ids, separated by blanks or commas; a
 *             sub-item counts for its R, here and in `split`.
 *     split : makes whole a spec from which the spec writer moved R's into a
 *             later phase of the phases file its `Phases: <path>` line names
 *             (`### P<n> - <title>` headings outside code blocks, the shared
 *             facts above the first). The R and D items still declared
 *             are numbered from 1 in their order, every `R<n>`/`D<n>` of the
 *             spec but its `Phases:` line following (of a `## Code` line only
 *             those of its ids field); each code-map entry keeps the R's still
 *             declared, renumbered, and goes when none is left. Then `PASS`,
 *             `NOW: P<n> - <title>` (the first phase heading of the phases
 *             file not ending in ` (built)`) and one `LATER: P<n> - <title>`
 *             line per phase after it, then one `WHOLE: <the text of that OVER: line>` line
 *             per limit the cut maps are still past that one kept R breaks
 *             alone; or, past any other limit, the `OVER:` lines of `maps`,
 *             both files written all the same. Or `FIX:`
 *             lines, nothing written: the spec holds no `Phases:` line, its
 *             phases file is unreadable, Requirements holds no R item, an id is
 *             declared twice, the phases file holds no phase after the current
 *             one, the phases file lost or changed what it held when `sizes`
 *             saved it (its shared facts, a phase other than the
 *             current one, a phase behind it only renumbered; one new
 *             unbuilt phase right after the current one, which stays
 *             unbuilt; nothing held with no saved phases file or one with no
 *             unbuilt phase), or `line <n>` of the spec names an id that went
 *             (an R the map still names or below the highest declared, a D
 *             below the highest declared). No saved spec: refused, exit 2.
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
 *             A draft is `# <title>`, optional `OPEN:` lines, `Dropped:
 *             <map path> | <Out of scope item or no change: <why>>` lines and `Unmapped: <path> |
 *             <R ids>` lines, `## Tasks`, then
 *             `### T<n> - <title>` blocks numbered from 1; the title is the
 *             subject of the task's commit, the template asks for at most 64
 *             characters and no rule holds it to that. A block holds the
 *             fields Delivers, Covers, Files, Blocked-by, TDD, Tests, Seam,
 *             DoD and Verify once each, Hard and UI optionally, Model never, and
 *             nothing else. The rules:
 *               Covers     : `R<n>`/`D<n>` ids of the spec; every R of the
 *                            spec is covered by some task. Every sub-item
 *                            `R<n>.<k>` of the spec is named in a DoD clause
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
 *                            reviewer holds its item to the spec's Out of
 *                            scope, or its `no change: <why>` to the code.
 *     land  : the lines of `check` when the draft fails it, nothing written.
 *             Else `LANDED: <plan>` and `changed: all | none | T<n>,T<n>`:
 *             the tasks whose text differs from the plan <plan> held before,
 *             `all` when it held none. The plan written is the hand-off line
 *             `Invoke the viber:spec-implementor skill to implement this
 *             plan.`, the title, `Spec: <path>`, `Plan: <plan>`, `Issue:
 *             <#n or link>` when an <issue> is given, one `ADR: <path>` line per `.md` file of <work>/adr (each path
 *             repo-relative inside the tree; build.ts moves those files to
 *             docs/adr/ at its start), each `Dropped:` line of the draft as
 *             written, `## Order` with one `- Wave
 *             <k>: T<n>, T<n>` line per wave, then `## Tasks` with each block
 *             as written plus a `Model:` line above `DoD:`.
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
 *            FIX lines (of `maps` too); 2 on bad usage, an <issue> that is none, an unreadable or unwritable file, a
 *            spec with no R item or a plan with no task (stdout empty).
 */

import { systemClock } from "./lib/adapters/clock.ts";
import { nodeFs } from "./lib/adapters/fs.ts";
import { projectTree } from "./lib/adapters/tree.ts";
import { runPlan } from "./lib/plan-run.ts";

const result = runPlan(process.argv.slice(2), process.cwd(), { fs: nodeFs, tree: projectTree, clock: systemClock });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
