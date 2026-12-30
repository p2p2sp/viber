/* gh-paginate-jq - a `gh api --paginate` call filters its pages with `--jq`. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

const MESSAGE = "add `--jq` with a filter that emits one line per record (`.[] | @json`) and read the output line by line";
const FILTERED = /(^|[\s"'])(--jq|-q|--slurp)\b/;
// Longer than any argument list: an enclosing bracket beyond it is no argument list.
const MAX_LIST = 1500;

/** The text from the bracket at `start` to the one closing it. */
function span(text: string, start: number): string {
  let depth = 0;
  let quote = "";
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (quote !== "") {
      if (char === "\\") i++;
      else if (char === quote) quote = "";
    } else if ("\"'`".includes(char)) quote = char;
    else if ("([{".includes(char)) depth++;
    else if (")]}".includes(char) && --depth === 0) return text.slice(start, i + 1);
  }
  return text.slice(start);
}

function inShell(lines: string[]): Violation[] {
  const found: Violation[] = [];
  lines.forEach((line, index) => {
    if (/^\s*#/.test(line) || !/(^|\s)--paginate\b/.test(line)) return;
    let first = index;
    let last = index;
    while (first > 0 && lines[first - 1].endsWith("\\")) first--;
    while (last < lines.length - 1 && lines[last].endsWith("\\")) last++;
    // Arguments collected with `set --` get their filter in a later line.
    const collected = /^\s*set -- /.test(lines[first]);
    if (!FILTERED.test((collected ? lines : lines.slice(first, last + 1)).join("\n"))) found.push({ line: index + 1, message: MESSAGE });
  });
  return found;
}

function inScript(lines: string[]): Violation[] {
  const text = lines.map((line) => (/^\s*(\/\/|\/?\*)/.test(line) ? "" : line)).join("\n");
  const found: Violation[] = [];
  for (const { index } of text.matchAll(/["']--paginate["']/g)) {
    let filtered = false;
    for (let at = index - 1; at >= 0 && index - at < MAX_LIST && !filtered; at--) {
      if (text[at] !== "[" && text[at] !== "(") continue;
      const list = span(text, at);
      filtered = list.length > index - at && list.length < MAX_LIST && FILTERED.test(list);
    }
    if (!filtered) found.push({ line: text.slice(0, index).split("\n").length, message: MESSAGE });
  }
  return found;
}

function check(file: CheckedFile): Violation[] {
  const lines = file.text.split(/\r?\n/);
  return file.path.endsWith(".sh") ? inShell(lines) : inScript(lines);
}

export default {
  why: "gh joins the pages of `--paginate` as they are: the joined text is no valid JSON, so a discussion of more than one page cannot be read.",
  files: ["viber/scripts/pr-*.sh", "viber/scripts/pr-*.ts", "viber/skills/issue-create/scripts/issue-create.sh", "viber/skills/issue-read/scripts/issue-read.ts"],
  bad: [
    { path: "viber/scripts/pr-x.ts", text: 'const files = JSON.parse(api(["--paginate", `${pull}/files?per_page=100`]).out);\n' },
    { path: "viber/scripts/pr-x.sh", text: 'comments=$(gh api --paginate \\\n  "repos/$repo/issues/$n/comments") || fail "no comments"\n' },
  ],
  good: [
    { path: "viber/scripts/pr-x.ts", text: 'const files = api(["--paginate", `${pull}/files?per_page=100`, "--jq", ".[] | @json"]);\n' },
    { path: "viber/scripts/pr-x.sh", text: '# `gh api --paginate` lists every comment.\ncomments=$(gh api --paginate --jq \'.[] | .body | @json\' \\\n  "repos/$repo/issues/$n/comments") || fail "no comments"\n' },
  ],
  known: {},
  check,
} satisfies Check;
