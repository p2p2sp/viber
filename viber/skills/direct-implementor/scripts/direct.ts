/*
 * direct.ts - closes a build of the direct flow: asks for the code review of
 * its change or skips it, restores the checks it changed, hands the commit skill the change and names what the build left
 * uncommitted. The entry holds no logic: lib/direct-run.ts does all of it.
 *
 * It exists because what a build left in the work tree is a fact of git, not
 * of the coders' returns: which files are the user's own, which the build's
 * agents changed, whether the commit was made.
 *
 * Contract:
 *   argv   : <session-id> start <record-id> [MOCKUP] [<understanding>]
 *            <session-id> review [<FILES>]
 *            <session-id> done [<FILES> [BLOCKED] [LOST] [checks=<paths>]
 *                 ["OUTDATED | <check id> | <reason>"...] [<issue>...]]
 *            <session-id> committed
 *            every argument double-quoted by the caller.
 *            <session-id> : the session's id, letters, digits, `.`, `_`, `-`.
 *            start        : before the first dispatch. No resume: it replaces
 *                           the state an earlier build of the session kept.
 *            <record-id>  : the session's own id (`${CLAUDE_SESSION_ID}`), the
 *                           same letters: it keys the record of the files the
 *                           session and its agents wrote (../../../scripts/lib/session-record.ts),
 *                           which the PostToolUse hook on Edit, Write and
 *                           NotebookEdit appends to. `start` begins it anew,
 *                           every `END` closes it.
 *            MOCKUP       : the literal word: the stages build against a mockup.
 *            <understanding> : the intent.md the interview wrote,
 *                           absolute or relative to the root: left out of
 *                           `before`, a path of the run from there on, so
 *                           `done` hands it to the commit skill.
 *            review       : every stage returned `DONE`, before the final test
 *                           run; never after a stage `BLOCKED` twice. <FILES>
 *                           as below, of the returns so far. A build that never
 *                           made this call ends with no line on a review.
 *            done         : the build ended: every stage and the final test
 *                           run returned `DONE`, or a dispatch returned
 *                           `BLOCKED` twice. What it left is committed either
 *                           way.
 *            BLOCKED      : the literal word, after <FILES> (empty when no path
 *                           is reported): a dispatch returned `BLOCKED` twice,
 *                           so the build did not finish. The change is committed
 *                           all the same, and `END` has no hint.
 *            LOST         : the literal word, after <FILES> (empty when no path
 *                           is reported): the code review was started and
 *                           returned no numbers: `END` says it gave no
 *                           result, or that it did not finish when its file
 *                           holds `important` findings, which the final coder
 *                           was handed.
 *            checks=<paths> : one argument, after <FILES> (empty when no path
 *                           is reported): the files under .claude/checks/ the
 *                           plan (what the conversation settled) names, by
 *                           full path, separated by commas, read as <FILES>
 *                           is. A directory or a glob names none. Left out
 *                           when the plan names none.
 *            OUTDATED | <check id> | <reason> : one argument a report, after
 *                           <FILES> (empty when no path is reported): each
 *                           `OUTDATED` line of the build, a coder return's or
 *                           the session's own for a stage it built itself, a
 *                           check the ordered change breaks on purpose. The
 *                           coder of this flow has no `report:` file, so the line
 *                           comes in its return and the caller hands it over,
 *                           never judged. A check named twice counts once, with
 *                           its first reason. The check stays as it is, no agent
 *                           rules on it, the change is committed as without a
 *                           report, and `END` names it. Left out with no report.
 *            <issue>      : each issue the built change is to resolve, in the
 *                           order of the conversation: `#<n>` or a link
 *                           `https://github.com/<owner>/<repo>/issues/<n>`;
 *                           any other argument is ignored. Never one mentioned
 *                           only as context.
 *            <FILES>      : the `FILES:` values of every coder return of the
 *                           build and the files the session changed building a
 *                           stage itself, paths separated by commas; `\` is turned to
 *                           `/`, a leading `./` is cut, an absolute path below
 *                           the root is made repo-relative (a drive in any
 *                           case, a Git Bash `/<letter>/` path too), a path
 *                           under .temp/ is dropped. A path naming a directory
 *                           covers every path below it.
 *            committed    : the commit skill returned, whatever it said.
 *   cwd    : any directory inside the host project. Outside a git repository
 *            with a commit `start` still succeeds, `review` takes the files
 *            recorded or named by <FILES> as the change, to be reviewed whole,
 *            and every other later call prints
 *            `END`, the build time, the line on the review, on `done` the outdated checks, and `No git
 *            repository with a commit: nothing is committed.`.
 *   reads  : git status and HEAD, <dir>/state.json, the record,
 *            <dir>/code-review.md.
 *   writes : <dir> is <root>/.temp/viber/<session-id>/direct/, never committed.
 *            <dir>/state.json : `before` (the repo-relative paths that differed
 *                      from HEAD at `start`: the user's own files), the
 *                      reported paths, `record` (<record-id>), the recorded
 *                      paths at `done`, the optional `understanding`, the optional `mockup` (`start` was handed MOCKUP), `checks` (a note per check restored),
 *                      the optional `outdated` (`{ check, reason }` per check
 *                      reported as outdated; a second `done` adds to it),
 *                      the optional `review` (`asked` or `skipped`) and
 *                      `reviewLost` (`done` was handed `LOST`),
 *                      the paths handed to the commit skill, HEAD at that
 *                      moment and `started` (the time of `start`).
 *            <dir>/prompts/stage.md, final.md : the prompts of the stage coders
 *                      and of the final coder (scripts/lib/prompts.ts).
 *            <dir>/code-review.md : the result of the code review, written by
 *                      that skill in the format of simple-review.ts of the
 *                      simple-implementor skill; `review` removes the one an
 *                      earlier build of the session left.
 *            <root>/.temp/viber/records/<record-id> : the record, written
 *                      empty by `start`, removed by every call printing `END`.
 *            .claude/checks/ : `done` restores every file there that differs
 *                      from HEAD and that the record holds or <FILES> names, a
 *                      new one removed, before it reads the change to commit.
 *                      Left as they are: any other, a file of `before` and one `checks=` names. One git
 *                      cannot restore stays in the tree and is never handed to
 *                      the commit skill.
 *            git    : nothing: the commit skill commits.
 *   stdout : `start`: the line `STARTED`, then `prompts: <dir>/prompts/stage.md`
 *            and `logs: <dir>/logs`, under which each stage coder logs its test
 *            runs to a directory of its own (`T<n>`, the caller's to name).
 *            `review`: the line `SKIPPED` when every changed file is
 *            documentation or data (`.md`, `.txt`, `.json`, `.yml`, `.yaml`,
 *            `.toml`, `.csv`, `.svg` or an image) or none changed, else:
 *              SKILL: code-review
 *              <one line: the arguments of the skill, verbatim>
 *            and after either, a blank line between, `DISPATCH:
 *            viber:simple-coder` with the first lines of the final coder's prompt:
 *            `prompts:`, `goal:`, `findings:` (not after `SKIPPED`), `before:`
 *            (<dir>/state.json) and `logs:` (<dir>/logs/final): the order of the final step, the session's
 *            own when it built every stage itself; dispatching, the caller adds `changed:`, `decisions:`,
 *            `outdated:` and, with `findings:` on a build started with MOCKUP
 *            (its prompts then hold the rules of the mockup), `mockup:`.
 *            The line of the review: the level `low`, the changed files, the path of the
 *            result file, its format, and the return asked for: the number of
 *            findings and how many are important. A changed file is one that
 *            differs from HEAD and the record holds or <FILES> names, new files
 *            included, the understanding left out. One of `before` the build
 *            changed too is among them, named as holding the user's own earlier
 *            change, which is not reviewed.
 *            `done` with a path to commit:
 *              SKILL: viber:commit
 *              <one line: the arguments of the skill, verbatim>
 *            its line: the run's paths, separated by spaces: every path that
 *            differs from HEAD, is none of `before`, and the record holds,
 *            <FILES> names or is the understanding, and is no check git could
 *            not restore. A path
 *            holding a blank, a comma or an apostrophe is left out: the commit
 *            skill cannot read it in a list. Every other path stays in the
 *            tree, untouched.
 *            Any other call but `start`: `END` followed by plain lines the caller shows the
 *            user, each path as it is, in this order:
 *              `Build time: [<h> h ][<m> min ]<s> s.`, from `start` to this
 *              call;
 *              after a call `review` one of `Review findings: <n>, important:
 *              <n>. Review file: <path>` (zero findings too), `The code review
 *              was skipped: the build changed nothing but documentation or
 *              data.`, `The code review did not finish. Important findings
 *              its file already held, handed to the final coder: <n>. Review
 *              file: <path>` (`done` was handed `LOST` and the file holds
 *              some) and `The code review gave no result, so no finding was
 *              fixed.` (`done` was handed `LOST`, or the file is missing or
 *              holds neither a finding nor `No findings.`; an empty one counts
 *              as no findings);
 *              `Changes of a coder to checks restored to HEAD: <paths>.` and
 *              `Changes of a coder to checks git could not restore: <paths>.`,
 *              each only with a path;
 *              for each check reported as outdated `The check <id> is outdated
 *              and was left as it is (<reason>). To settle it, run:
 *              /viber:rules check "The check <id> is outdated, correct or
 *              remove it: <reason>"` (each `"` of the reason in the command
 *              written as `'`);
 *              one of `The change is committed: <short sha>.` (`committed`,
 *              HEAD moved since `done`), `The change is not committed.`
 *              (`committed`, HEAD did not move), `Nothing to commit.` (`done`
 *              with no path, `committed` after such a `done`);
 *              `Left uncommitted: <paths>`: the run's paths (recorded or
 *              reported), none of `before`, that still differ from HEAD;
 *              `Left uncommitted, changed before the run too: <paths>`: the
 *              recorded or reported paths of `before`, never committed: git
 *              cannot tell the user's change from the agent's;
 *              `Left uncommitted, project documents only the user commits:
 *              <paths>`: each root PROJECT.*.md none of `before`, whoever
 *              wrote it: never committed or restored;
 *              `Left uncommitted, written by no agent of this run: <paths>`:
 *              the paths that differ from HEAD, none of `before`, that the
 *              record does not hold and no return named;
 *              the hint, the last two lines, only when `done` was not handed
 *              `BLOCKED`, the project's `branching:` group is set and the
 *              current branch matches one of its types (the rule of
 *              `/viber:pr-create`): `The branch <name> is ready for a pull
 *              request. Run:`, then `/viber:pr-create` with each issue of
 *              `done`, separated by spaces, or alone when it had none. `done`
 *              prints it itself when there is nothing to commit; the call
 *              `committed` otherwise. Uncommitted files, a path of no agent
 *              included, hold it back never.
 *            A path of `before` neither recorded nor reported and a path under
 *            .temp/ are never named. Paths are separated by `, `.
 *   stderr : one line naming the cause when the exit is 2, the usage on a call
 *            that matches no form.
 *   exit   : 0 with lines on stdout; 2 on bad usage, a bad session id or
 *            record id, a call before `start`, or a state or a record that
 *            cannot be read or written (stdout empty).
 */

import { projectTree } from "../../full-planner/scripts/lib/adapters/tree.ts";
import { nodeFs } from "../../full-implementor/scripts/lib/adapters/fs.ts";
import { gitCommand } from "../../full-implementor/scripts/lib/adapters/git.ts";
import { runDirect } from "./lib/direct-run.ts";

const result = runDirect(process.argv.slice(2), process.cwd(), { fs: nodeFs, git: gitCommand, tree: projectTree });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
