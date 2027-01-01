/*
 * memory.ts - the deterministic steps of the memory skill: what of the
 * findings log is judged, what each agent is briefed with, whether a proposal
 * may be shown, and every lasting write, each only after the user's answer.
 * The entry holds no logic: lib/memory-run.ts routes the call.
 *
 * The log is .claude/memory/log/ (scripts/lib/memory-log.ts): the entries the
 * builds wrote and the decisions of this skill. A class is the name of a
 * problem; a change is what its builds are named after, its phases and
 * attempts counting once. An entry of prose is one instruction in a rule of
 * .claude/rules/viber/ or in a CLAUDE.md below the root (lib/memory-prose.ts):
 * at most 20 in the repository, a new one a sentence of at most 200 bytes with
 * no code, no path, no file name and no word shaped like an identifier that
 * stands in the repository's code. The root CLAUDE.md, .claude/CLAUDE.md,
 * CLAUDE.local.md, a rule outside viber/ and a file the user called his own
 * are never judged, changed or counted, nor is one behind a symbolic link. A
 * file that differed from HEAD when the run began, or that git ignores, is never written, nor one the user changed between two calls
 * of a run: what would change it is not proposed, or is left and named in the
 * report, and comes back in the next run; the log itself is always written.
 * The decisions of another session made meanwhile are kept: a run writes only
 * those it made itself. No call stages or commits: the result stays in the
 * work tree.
 * <work> is .temp/viber/<id>/memory/ at the repository root.
 *
 * Contract:
 *   argv   : start <id> [init | clean | check]
 *              Begins a run in the mode named, the review with no word, and
 *              clears <work>. <id>: letters, digits, `.`, `_`, `-`.
 *            next <id>
 *              Goes on once every agent of the last `AGENT:` lines returned,
 *              whatever it returned.
 *            answer <id> <n>=<answer>...
 *              The user's answers to the questions of the last `ASK` block, by
 *              number; a question not named is `later`. One call, all at once.
 *   stdout : one of, each call
 *              AGENT: <agent> | <prompt line> | <prompt line>...
 *                one line per agent to dispatch, its prompt those lines. The
 *                script wrote the brief and, for an agent with prompts
 *                (scripts/lib/prompts.ts), the file its `prompts:` line names.
 *              ASK, then lines up to the end of the output
 *                `## <n> | <what>` opens question n; `options:` gives its
 *                answers, `recommended:` the one advised. Of the review, a
 *                line `entries: <k> of 20` comes first, with the entries
 *                `E<k>: <file> | <text>` a new one may replace once the limit
 *                is reached, none of them once it is passed.
 *              REPORT, then the report, also written to <work>/report.md. A
 *                further `next` prints it again.
 *              REFUSED: <why>   (exit 3) nothing was written.
 *
 *   The review (no word). On `start`, before any agent:
 *     - a decision whose check, entry or file is gone is dropped;
 *     - the entries a decision settled leave the log: all of a class closed
 *       for good, those dated up to the day a check, an entry or a linter rule
 *       settled it. An open defect (an open or handed `critical`, `test`,
 *       `minor`, `pre-existing` or `nit`) never leaves that way;
 *     - a `nit` older than 180 days of a class seen in one change leaves it,
 *       unless it was handed to a package.
 *     Then, each with its brief `<work>/<mode>-brief.md` (`mode:`, `root:`,
 *     `note:` first) and one viber:memory-analyst:
 *     - bugs: the open defects no unbuilt phase of their change lists (a line
 *       `- <kind> | ... | from <P dir>` there of its kind and path: the next
 *       build fixes them first), those handed
 *       to a package first, then the gravest, at most 30:
 *         bug: <n> | <kind> | <path> | <sentence> | <outcome or ->
 *       answered `FIXED | <n> | <what shows it>` (the entry leaves the log) or
 *       `OPEN | <n> | <path>:<line> | <what is still wrong>`; answered both
 *       ways it counts as not answered.
 *     - classes: those seen in 3 changes, holding an entry marked critical,
 *       or back after a linter rule was proposed, the gravest first, at most
 *       10, none a decision settled:
 *         checks: on | off              the runner of the checks is installed
 *         class: <n> | <name> | <k> changes
 *         entry: <n> | <kind> | <state> | <path> | <sentence> | <outcome or ->[ | critical]
 *         check refused: <n> | <reason>     the check-writer refused it before
 *         linter proposed: <n> | <rule>
 *       answered by one of
 *         CHECK | <n> | <what the check has to catch>
 *         LINTER | <n> | <rule> | <what it catches>
 *         RULE | <n> | knowledge|convention | <glob>, <glob>... | <sentence>
 *         NOTE | <n> | knowledge|convention | <directory> | <sentence>
 *         REJECT | <n> | <reason>
 *       and, beside a RULE or NOTE, `EVIDENCE | <n> | <path> | <quote>`.
 *       A RULE or NOTE stands only when its sentence has the form of an
 *       entry, no entry says it yet, its globs each match a tracked file or
 *       its directory holds tracked files and is not the root, its quote
 *       stands word for word in that file, a `convention` follows a refused
 *       check, and a class below 3 changes is `knowledge`. A CHECK never
 *       follows a refused check, a CHECK or LINTER needs 3 changes or a
 *       linter rule proposed before, and no place is a file of the user, the
 *       root or `.claude`. Of two verdicts on a class the one written last
 *       holds. Lines off these
 *       rules, or with an empty field, go back once (`back: <file>`, a line
 *       `<n> | <why>` each); still off, they are dropped and the report names
 *       them.
 *     - entries: every entry of prose in a file that did not differ from
 *       HEAD, when the repository holds at most 20, else those of the files an
 *       instruction below names; and each instruction a build found
 *       contradicted:
 *         entry: <n> | <file> | <text>
 *         instruction: <n> | <file> | <what the build reported> | <outcome or ->
 *       answered `STALE | <n> | <reason>`, `COVERED | <n> | <check id>` (an
 *       entry an existing check enforces) or `HOLDS | <n>`. A held
 *       instruction leaves the log; a stale one is told to the user, who
 *       corrects it.
 *     - names: the classes no decision holds, those of instructions alone
 *       left out, when there are two or more:
 *         name: <class> | <a sentence of it>
 *       answered `SAME | <class kept> | <class merged>`: at the end of the
 *       run the entries of the second take the name of the first, unless a
 *       decision holds either by then.
 *     On `next`, each RULE or NOTE that stands, at most 5, goes to one
 *     viber:memory-refuter, which is told the sentence, where it applies and
 *     its basis, never why it was proposed: `REFUTED | ...` in its note drops
 *     it, no `HOLDS` leaves it for the next run. Then the questions:
 *       bug package        the bugs found open of one area (lib: packageOf),
 *                          at most 10. yes: written to
 *                          .temp/viber/memory/bugs-<stamp>.md, its entries
 *                          `handed`, the report ends on the /viber:intent
 *                          command. no: they leave the log.
 *       check              only with the runner installed. yes: an order to
 *                          the check-writer. no: the class is closed.
 *       linter rule        yes: the class counts as settled, the user enables
 *                          the rule. no: closed. Checks and linter rules: at
 *                          most 5 together.
 *       entry              at most 5. yes: written as proposed, a rule
 *                          `<class>.md` (`rule-<class>.md` for a class whose
 *                          name opens on `check-`) with the globs as `paths:` (the rule
 *                          holding exactly those globs takes it instead) or
 *                          the CLAUDE.md of the directory. With 20 entries
 *                          there it is written only on `replace:<k>`, in
 *                          place of the entry E<k>; with more than 20 not
 *                          at all, and nothing is removed for it. no: closed.
 *       close a class      the analyst found nothing to record. yes: closed.
 *       check that did not help   a class back after its check. correct,
 *                          remove: orders to the check-writer.
 *       entry that did not help   a class back after its entry. check: an
 *                          order to the check-writer, the entry removed once
 *                          a check covers all of it. remove: the entry removed.
 *                          Of an entry in a file of the user or behind a
 *                          symbolic link only check: the entry stays.
 *       entry the code contradicts, entry a check enforces, rule of no file
 *                          (its `paths:` match no file git does not ignore).
 *                          yes: removed.
 *     `later`, and no answer, write nothing: the proposal comes back. A class
 *     closed is never proposed again and its entries leave the log.
 *     With orders, `answer` prints the `AGENT:` line of one
 *     viber:check-writer (lib/memory-checks.ts: the checks are copied first,
 *     a red run sends it back once, a second one puts every check back). A
 *     check that stands settles its class (`check`), a refusal marks it
 *     `uncheckable`, which lets the analyst propose a rule of it next time.
 *
 *   clean. Every entry of prose in a file that did not differ from HEAD is
 *     judged, at most 40 a viber:memory-analyst, a file never split:
 *       sentence: <n> | <file> | <text>
 *     answered `DROP | <n> | <reason>`, `KEEP | <n> | <sentence>` (several
 *     lines split an entry; the sentence has the form of a new entry, one off
 *     it goes back once) or `CHECK | <n> | <what the check has to catch>`.
 *     Of two verdicts on a sentence the one written last holds. The ASK block
 *     opens on `entries kept by what is listed: <k> of 20`; one question per
 *     file lists its entries, numbered. apply: dropped entries go, kept ones
 *     are rewritten, those of a CLAUDE.<topic>.md move to the CLAUDE.md of
 *     its directory unless that file may not be written, a file left with
 *     nothing but a frontmatter and headings is deleted, and each CHECK
 *     becomes an order to the check-writer, its entry removed once a check
 *     covers all of it. drop:<i>,<i>: apply, and the entries of these numbers
 *     are dropped too. own: the file is the user's from now on. One more
 *     question takes at once every rule file .claude/rules/viber/check-<id>.md
 *     whose check is there; one whose check is gone is judged as a rule. The
 *     registry .claude/checks/findings.md is removed on `start`.
 *
 *   init. The root CLAUDE.md is missing: the analyst writes its text to
 *     <work>/root.md (`out:`), by references/claude-md-root.md, and `next`
 *     makes the file. It is there, or .claude/CLAUDE.md is: it is never changed; the analyst
 *     (`existing:`) notes `LINE | <a line to paste>` per command it lacks and
 *     the report prints them.
 *
 *   check. Without the runner of the checks: REFUSED. Else one
 *     viber:check-writer, whose prompt the skill completes with `request:`,
 *     judged as the orders of a review are.
 *
 *   cwd    : any directory inside the host project, a git repository.
 *   exit   : 0 done; 3 refused; 2 with one `error: memory.sh: ...` line on
 *            stderr on a bad call (an unknown word, a bad id, `next` while
 *            questions are open, an answer to no open question, with an
 *            unknown number or value), outside a
 *            repository, with no or a damaged state for `next` and `answer`,
 *            or on a failed file operation. A bad `answer` changes nothing.
 */

import { run } from "./lib/memory-run.ts";

process.exitCode = run(process.argv.slice(2), process.cwd());
