/* git-paths-nul - a git call whose output lists paths asks for them with `-z`. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

const DIFFS = new Set(["diff", "diff-files", "diff-index", "diff-tree", "log", "show"]);
const COMMANDS = new Set([...DIFFS, "ls-files", "ls-tree", "status"]);

/** The text with its whole-line comments emptied, the line count kept. */
const codeOf = (text: string): string => text.split(/\r?\n/).map((line) => (/^\s*(\/\/|\/?\*)/.test(line) ? "" : line)).join("\n");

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

/** Whether the output is a list of paths a script parses. `--error-unmatch` is asked for its exit code; `status --short` is shown as it is. */
function listsPaths(command: string, words: string[]): boolean {
  if (command === "ls-files") return !words.includes("--error-unmatch");
  if (command === "ls-tree") return true;
  if (command === "status") return words.some((word) => word.startsWith("--porcelain"));
  return DIFFS.has(command) && words.some((word) => ["--name-only", "--name-status", "--raw", "--numstat"].includes(word));
}

function check(file: CheckedFile): Violation[] {
  const text = codeOf(file.text);
  const found: Violation[] = [];
  for (const { index } of text.matchAll(/\[\s*"/g)) {
    const words = [...span(text, index).matchAll(/"([^"\n]*)"/g)].map((match) => match[1]);
    const command = words[0].startsWith("-") ? words.find((word) => COMMANDS.has(word)) : words[0];
    if (command === undefined || !listsPaths(command, words) || words.some((word) => /^-[a-zA-Z]*z$/.test(word))) continue;
    found.push({ line: text.slice(0, index).split("\n").length, message: `pass \`-z\` to \`git ${command}\` and split its output on "\\0"` });
  }
  return found;
}

export default {
  why: "without `-z` git quotes a path that holds a non-ASCII character, a quote or a backslash: the script then reads a file that does not exist and the change is lost.",
  files: ["viber/**/adapters/git*.ts", "viber/**/adapters/tree.ts", "viber/scripts/lib/checks.ts", "viber/skills/{rules,memory,e2e}/scripts/lib/*-run.ts"],
  bad: [
    { path: "viber/skills/x/scripts/lib/x-run.ts", text: 'const tracked = git(root, ["ls-files"]).out.split("\\n");\n' },
    { path: "viber/skills/x/scripts/lib/adapters/git.ts", text: 'const done = git(root, ["--literal-pathspecs", "diff", "--name-status", base, "HEAD"]);\n' },
    { path: "viber/skills/x/scripts/lib/adapters/git.ts", text: 'const done = git(root, [\n  "status",\n  "--porcelain=v1",\n  "--untracked-files=all",\n]);\n' },
  ],
  good: [
    { path: "viber/skills/x/scripts/lib/x-run.ts", text: 'const tracked = git(root, ["ls-files", "-z"]).out.split("\\0");\n' },
    { path: "viber/skills/x/scripts/lib/x-run.ts", text: 'const untracked = git(root, ["ls-files", "--error-unmatch", "--", path]).exit !== 0;\n' },
    { path: "viber/skills/x/scripts/lib/adapters/git.ts", text: 'const patch = git(root, ["diff", "--no-color", "HEAD", "--", path]);\nconst shown = git(root, ["status", "--short"]);\n' },
  ],
  known: {},
  check,
} satisfies Check;
