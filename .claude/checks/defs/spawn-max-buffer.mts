/* spawn-max-buffer - a captured git list, diff or log, or gh answer, has a maxBuffer. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

/** An argument list whose output grows with the repository; `rev-parse`, `symbolic-ref` and the like print one line. */
const GROWING = /\[\s*(?:"-[^"\n]*",\s*)*"(?:blame|diff|diff-files|diff-index|diff-tree|for-each-ref|grep|log|ls-files|ls-tree|show|status)"/;
const GH = /\[\s*"(?:api|issue|pr|search)"/;
const GROWING_COMMAND = /^\(\s*["'`](?:gh |git (?:-\S+ )*(?:blame|diff|grep|log|ls-files|ls-tree|show|status)\b)/;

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

/** Whether the call captures standard output or error; the default of `stdio` does. */
function captures(call: string): boolean {
  const list = /\bstdio:\s*\[([^\]]*)\]/.exec(call);
  if (list !== null) return list[1].split(",").slice(1).some((entry) => entry.includes("pipe"));
  return !/\bstdio:\s*["'](?:ignore|inherit)["']/.test(call);
}

/** Whether the output of the call grows, as far as the file shows it: arguments held in a variable are those of any list of the file. */
function grows(call: string, text: string): boolean {
  if (GROWING_COMMAND.test(call)) return true;
  const command = /^\(\s*(?:"([^"\n]*)"|(\w+))\s*,\s*(\[)?/.exec(call);
  if (command === null) return false;
  const [, literal, , inline] = command;
  if (literal === "gh") return true;
  if (literal !== undefined && literal !== "git") return false;
  const lists = inline === undefined ? text : span(call, command[0].length - 1);
  return GROWING.test(lists) || (literal === undefined && GH.test(lists));
}

function check(file: CheckedFile): Violation[] {
  const text = codeOf(file.text);
  const found: Violation[] = [];
  for (const match of text.matchAll(/(?<![.\w])(?:execFileSync|spawnSync|execSync|execFile|exec)\(/g)) {
    const call = span(text, match.index + match[0].length - 1);
    // Options held in a constant are written elsewhere in the file.
    const limited = /\bmaxBuffer\b/.test(call) || (!/\{/.test(call) && /\bmaxBuffer\b/.test(text));
    if (limited || !captures(call) || !grows(call, text)) continue;
    found.push({ line: text.slice(0, match.index).split("\n").length, message: "add `maxBuffer: 256 * 1024 * 1024` to the options" });
  }
  return found;
}

export default {
  why: "past the default 1 MB the call fails, and its callers read the failure as no files or no answer.",
  files: ["viber/scripts/**/*.ts", "viber/skills/*/scripts/**/*.ts"],
  bad: [
    { path: "viber/scripts/lib/x.ts", text: 'const out = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf-8" });\n' },
    {
      path: "viber/scripts/lib/x.ts",
      text: 'function git(cwd: string, args: string[]) {\n  return spawnSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] });\n}\nconst dirty = git(root, ["--no-optional-locks", "status", "--porcelain", "-z"]);\n',
    },
    { path: "viber/scripts/x.ts", text: 'const done = spawnSync("gh", args, { encoding: "utf-8" });\n' },
  ],
  good: [
    { path: "viber/scripts/lib/x.ts", text: 'const out = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf-8", maxBuffer: 256 * 1024 * 1024 });\n' },
    {
      path: "viber/scripts/lib/x.ts",
      text: 'function git(cwd: string, args: string[]) {\n  return spawnSync("git", args, { cwd, encoding: "utf-8" });\n}\nconst root = git(cwd, ["rev-parse", "--show-toplevel"]);\nconst word = /^a/.exec(line);\n',
    },
    { path: "viber/scripts/lib/x.ts", text: 'const done = spawnSync("git", ["diff", "HEAD"], { cwd: root, stdio: ["ignore", 2, 2] });\n' },
  ],
  known: {},
  check,
} satisfies Check;
