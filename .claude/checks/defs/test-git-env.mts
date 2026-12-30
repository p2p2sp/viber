/* test-git-env - a test spawns git with the repository variables of an outer git unset. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

const NAMES = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"];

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

/** The value of the `env` option of a call as written; empty with none. */
function envOf(call: string): string {
  const option = /[{,]\s*env\s*(:\s*|[,}])/.exec(call);
  if (option === null) return "";
  if (!option[1].startsWith(":")) return "env";
  const at = option.index + option[0].length;
  return call[at] === "{" ? span(call, at) : (/^[\w.]+/.exec(call.slice(at))?.[0] ?? "");
}

/** Whether the variable is unset in the value, or in a constant of the file the value names. */
function unsets(text: string, value: string, name: string): boolean {
  const cleared = new RegExp(`\\b${name}:\\s*undefined\\b`);
  if (cleared.test(value) || new RegExp(`\\bdelete process\\.env\\.${name}\\b`).test(text)) return true;
  // A name after `...` counts, a member (`a.b`) does not.
  const constants = value.replaceAll("process.env", "").match(/(?<!\w|\w\.)[A-Za-z_]\w*/g) ?? [];
  return constants.some((constant) => {
    if (new RegExp(`import \\{[^}]*\\b${constant}\\b[^}]*\\} from "[^"]*temp-repo\\.ts"`).test(text)) return true;
    if (new RegExp(`\\bdelete ${constant}\\.${name}\\b`).test(text)) return true;
    const made = new RegExp(`\\b(?:const|let) ${constant}\\b[^=;]*=\\s*\\{`).exec(text);
    return made !== null && cleared.test(span(text, made.index + made[0].length - 1));
  });
}

function check(file: CheckedFile): Violation[] {
  const text = codeOf(file.text);
  const found: Violation[] = [];
  for (const match of text.matchAll(/(?<![.\w])(?:(?:execFileSync|spawnSync|execFile|spawn)\((?=\s*["']git["'])|(?:execSync|exec)\((?=\s*["'`]git ))/g)) {
    const value = envOf(span(text, match.index + match[0].length - 1));
    const left = NAMES.filter((name) => !unsets(text, value, name));
    if (left.length > 0) found.push({ line: text.slice(0, match.index).split("\n").length, message: `go through tests/temp-repo.ts, or pass an \`env\` with ${left.join(", ")} set to undefined` });
  }
  return found;
}

export default {
  why: "run from a git hook, the test inherits the repository of the hook: its commits and config land in the developer's repository.",
  files: ["tests/**/*.ts"],
  bad: [
    { path: "tests/x.test.ts", text: 'const git = (dir: string, ...args: string[]) => spawnSync("git", args, { cwd: dir, encoding: "utf-8" }).stdout;\n' },
    { path: "tests/x.test.ts", text: 'const ENV = { ...process.env, GIT_CONFIG_NOSYSTEM: "1" };\nspawnSync("git", ["remote", "add", "origin", remote], { cwd: dir, env: ENV });\n' },
  ],
  good: [
    { path: "tests/x.test.ts", text: 'const env = { ...process.env, GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_INDEX_FILE: undefined };\nspawnSync("git", ["config", key, value], { cwd: dir, env });\n' },
    {
      path: "tests/x.test.ts",
      text: 'const ENV = {\n  ...process.env,\n  GIT_DIR: undefined,\n  GIT_WORK_TREE: undefined,\n  GIT_INDEX_FILE: undefined,\n};\nspawnSync("git", ["add", "-A"], { cwd: dir, env: { ...ENV, GIT_OPTIONAL_LOCKS: "0" } });\n',
    },
  ],
  known: {
    "tests/skills/commit/scripts/commit.test.ts": 1,
    "tests/skills/rules/scripts/lib/rules-run.test.ts": 1,
    "tests/skills/setup/scripts/checks-install.test.ts": 1,
    "tests/skills/full-implementor/scripts/lib/adapters/git.test.ts": 3,
  },
  check,
} satisfies Check;
