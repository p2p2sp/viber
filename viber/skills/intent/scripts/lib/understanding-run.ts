/*
 * understanding-run.ts - one call of understanding.ts: adds a decision to the
 * understanding and posts or edits its comment in each issue. The contract
 * lives in the header of ../understanding.ts.
 */

import { parseIssueRef } from "../../../issue-read/scripts/lib/issue-images.ts";
import type { Tree } from "../../../planner/scripts/lib/ports.ts";
import { repoPath } from "../../../simple-implementor/scripts/lib/simple-commit.ts";
import type { Fs, Gh } from "../../../spec-implementor/scripts/lib/ports.ts";

const USAGE = ["usage: understanding.sh post <file> <issue>...", "       understanding.sh add <file> <text> [<issue>...]"].join("\n");

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

interface Ports {
  fs: Fs;
  gh: Gh;
  tree: Tree;
}

interface Comment {
  body: string;
  url: string;
  viewerDidAuthor: boolean;
}

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();
const error = (reason: string): string => `ERROR understanding.sh: ${oneLine(reason)}\n`;
const refuse = (reason: string): Result => ({ stdout: "", stderr: error(reason), exit: 2 });

/** The text with each `@name` outside a code span put in one. */
const quiet = (text: string): string =>
  text.replace(/`[^`]*`|(^|[^\w`])(@[A-Za-z0-9][\w-]*(?:\/[\w-]+)*)/g, (whole, lead?: string, name?: string) => (name === undefined ? whole : `${lead}\`${name}\``));

/** The understanding with the decision as its last line; unchanged when a line holds it already. */
function withDecision(text: string, decision: string): string {
  const line = `- ${decision}`;
  const lines = text.replaceAll("\r", "").trimEnd().split("\n");
  if (lines.includes(line)) return text;
  // The separator is there once only `- ` lines follow the last one.
  const rule = lines.lastIndexOf("---");
  const added = rule >= 0 && lines.slice(rule + 1).every((each) => each === "" || each.startsWith("- "));
  return `${lines.join("\n")}\n${added ? "" : "\n---\n\n"}${line}\n`;
}

/** One call of understanding.ts. Never throws. */
export function runUnderstanding(argv: string[], rawCwd: string, { fs, gh, tree }: Ports): Result {
  const [word, file, ...rest] = argv;
  if (!(word === "post" || word === "add") || file === undefined || rest.length === 0) return { stdout: "", stderr: `${USAGE}\n`, exit: 2 };
  const decision = word === "add" ? quiet(oneLine(rest[0])) : "";
  if (word === "add" && decision === "") return { stdout: "", stderr: `${USAGE}\n`, exit: 2 };

  const issues = new Set<string>();
  for (const arg of word === "add" ? rest.slice(1) : rest) {
    const ref = parseIssueRef(arg.trim());
    if (ref === null) return refuse(`not an issue reference: ${arg}`);
    if (ref === "pull") return refuse(`${arg} is a pull request, not an issue`);
    issues.add(ref.host === "" ? ref.number : `https://${ref.host}/${ref.slug}/issues/${ref.number}`);
  }

  const root = tree.root(rawCwd.replaceAll("\\", "/").replace(/\/$/, ""));
  const path = repoPath(root, file);
  let text = path === null || !/(^|\/)understanding\.md$/.test(path) ? null : fs.readText(`${root}/${path}`);
  if (path === null || text === null) return refuse(`cannot read the understanding ${file}`);
  if (word === "add") {
    const next = withDecision(text, decision);
    if (next !== text && !fs.writeText(`${root}/${path}`, next)) return refuse(`cannot write ${file}`);
    text = next;
  }
  if (issues.size === 0) return { stdout: "", stderr: "", exit: 0 };

  const marker = `<!-- viber:understanding ${path} -->`;
  const dir = `${root}/.temp/viber/${path.split("/").slice(-3, -1).join("-")}`;
  const body = `${dir}/understanding-comment.md`;
  if (!fs.writeText(body, `${marker}\n${text}`)) return refuse(`cannot write ${body}`);
  let stdout = "";
  let stderr = "";
  for (const issue of issues) {
    const sent = send(gh, root, issue, marker, body);
    if ("failed" in sent) stderr += error(`issue ${issue}: ${sent.failed}`);
    else stdout += `${sent.done}\n`;
  }
  fs.remove(body);
  fs.removeEmptyDir(dir);
  return { stdout, stderr, exit: stderr === "" ? 0 : 1 };
}

/** Edits the user's own comment that opens on the marker, else posts a new one. */
function send(gh: Gh, root: string, issue: string, marker: string, body: string): { done: string } | { failed: string } {
  const seen = gh.run(root, ["issue", "view", issue, "--json", "comments,url"]);
  if (seen.exit === 127) return { failed: "gh is not installed" };
  if (seen.exit !== 0) return { failed: `gh could not read its comments: ${seen.err}` };
  let read: { comments: Comment[]; url: string };
  try {
    read = JSON.parse(seen.out);
  } catch {
    return { failed: "gh returned unreadable comments" };
  }
  // gh reads a pull request through `issue view` too.
  if (/\/pull\/\d+$/.test(read.url)) return { failed: "it is a pull request, not an issue" };
  const own = read.comments.find((comment) => comment.viewerDidAuthor && comment.body.startsWith(marker));
  if (own === undefined) {
    const posted = gh.run(root, ["issue", "comment", issue, "--body-file", body]);
    return posted.exit === 0 ? { done: `POSTED=${posted.out.trim()}` } : { failed: `gh could not post the comment: ${posted.err}` };
  }
  const at = /^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/issues\/\d+#issuecomment-(\d+)$/.exec(own.url);
  if (at === null) return { failed: `cannot read the comment's address ${own.url}` };
  const edited = gh.run(root, ["api", "--hostname", at[1], "-X", "PATCH", `repos/${at[2]}/issues/comments/${at[3]}`, "-F", `body=@${body}`]);
  return edited.exit === 0 ? { done: `UPDATED=${own.url}` } : { failed: `gh could not edit the comment: ${edited.err}` };
}
