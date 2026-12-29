/*
 * understanding.ts - keeps the understanding.md of a phase and its comment in
 * each issue the change resolves in step. The entry holds no logic:
 * lib/understanding-run.ts does all of it.
 *
 * It exists because the comment must be edited, never posted twice, and
 * because a later decision may fall in plan mode, where no Edit is allowed.
 *
 * Contract:
 *   argv   : post <file> <issue>...
 *            add <file> <text> [<issue>...]
 *            <file>  : an `understanding.md` inside the project, absolute or
 *                      relative to the root.
 *            <text>  : one decision; blanks and line breaks become one space.
 *                      A bare `@name` is put in backticks, so the comment
 *                      notifies nobody.
 *            <issue> : `#<n>`, `<n>` or https://<host>/<owner>/<repo>/issues/<n>.
 *                      A pull request is refused. One named twice counts once.
 *   cwd    : any directory inside the host project; a bare number is resolved
 *            by gh against its repository.
 *   writes : `add`: the line `- <text>` at the end of <file>, under a `---`
 *            line written before the first one. A line the file holds already
 *            is not added again.
 *            <root>/.temp/viber/<change>-<P dir>/understanding-comment.md: the
 *            body handed to gh, removed after the call.
 *   gh     : per issue `gh issue view --json comments,url`. A comment of the
 *            user gh is logged in as that opens on the marker
 *            `<!-- viber:understanding <file, repo-relative> -->` is edited
 *            (`gh api -X PATCH`, its host, repository and id read from its
 *            url), else a new one is posted. Its body: the marker, then the
 *            file verbatim. A comment of anyone else is never touched. Nothing
 *            is retried.
 *   stdout : per issue `POSTED=<url>` or `UPDATED=<url>`; nothing for an `add`
 *            with no issue.
 *   stderr : `ERROR understanding.sh: <reason>`, one line per issue that
 *            failed; the usage on a call that matches no form.
 *   exit   : 0 ok; 1 gh failed for an issue, the file and the other issues are
 *            done; 2 bad usage, a bad issue, an unreadable or unwritable file
 *            (nothing sent).
 */

import { projectTree } from "../../planner/scripts/lib/adapters/tree.ts";
import { nodeFs } from "../../spec-implementor/scripts/lib/adapters/fs.ts";
import { ghCommand } from "../../spec-implementor/scripts/lib/adapters/gh.ts";
import { runUnderstanding } from "./lib/understanding-run.ts";

const result = runUnderstanding(process.argv.slice(2), process.cwd(), { fs: nodeFs, gh: ghCommand, tree: projectTree });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
