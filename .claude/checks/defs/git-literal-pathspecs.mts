/* git-literal-pathspecs - a git argument list with paths behind `--` runs with literal pathspecs. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

const TAKES_PATHS = new Set(["add", "checkout", "clean", "commit", "diff", "diff-files", "diff-index", "grep", "log", "ls-files", "ls-tree", "reset", "restore", "rm", "show", "stash", "status"]);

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

function check(file: CheckedFile): Violation[] {
  const text = codeOf(file.text);
  // The environment of a git wrapper covers every call through it.
  if (/GIT_LITERAL_PATHSPECS\b["']?\s*[:\]=]/.test(text)) return [];
  const found: Violation[] = [];
  for (const { index } of text.matchAll(/\[\s*"/g)) {
    const words = [...span(text, index).matchAll(/"([^"\n]*)"/g)].map((match) => match[1]);
    const isGit = TAKES_PATHS.has(words[0]) || (words[0].startsWith("-") && words[0] !== "--" && words.some((word) => TAKES_PATHS.has(word)));
    if (!isGit || !words.includes("--") || words.includes("--literal-pathspecs")) continue;
    // `const args = [...]` handed on as `["--literal-pathspecs", ...args]`.
    const name = /\b(?:const|let) (\w+)\b[^=;]*=(?:[^;]*)$/.exec(text.slice(0, index))?.[1];
    if (name !== undefined && new RegExp(`"--literal-pathspecs",\\s*\\.\\.\\.${name}\\b`).test(text)) continue;
    found.push({ line: text.slice(0, index).split("\n").length, message: "pass `--literal-pathspecs` before the subcommand, or set GIT_LITERAL_PATHSPECS=1 in the env of the call" });
  }
  return found;
}

export default {
  why: "git reads a path as a glob: `app/[id]/page.tsx` takes `app/i/page.tsx` into the user's commit or diff.",
  files: ["viber/**/adapters/git*.ts", "viber/**/adapters/tree.ts", "viber/scripts/lib/checks.ts", "viber/skills/{rules,memory,e2e}/scripts/lib/*-run.ts"],
  bad: [
    {
      path: "viber/skills/x/scripts/lib/adapters/git.ts",
      text: 'export const stage = (root: string, paths: string[]) =>\n  spawnSync("git", ["add", "-A", "--", ...paths], { cwd: root, env: process.env });\n',
    },
    {
      path: "viber/skills/x/scripts/lib/adapters/git.ts",
      text: 'const holds = (root: string, path: string) => run(root, ["--no-optional-locks", "ls-files", "-z", ...(path === "" ? [] : ["--", path])]);\n',
    },
  ],
  good: [
    {
      path: "viber/skills/x/scripts/lib/adapters/git.ts",
      text: 'const holds = (root: string, path: string) => run(root, ["--literal-pathspecs", "ls-files", "-z", "--", path]);\nconst all = (root: string) => run(root, ["ls-files", "-z"]);\n',
    },
    {
      path: "viber/skills/x/scripts/lib/adapters/git.ts",
      text: 'const args = stat ? ["log", "-n", "10"] : ["diff", "HEAD", "--", ...paths];\nconst done = spawnSync("git", ["--literal-pathspecs", ...args], { cwd: root });\n',
    },
    {
      path: "viber/skills/x/scripts/lib/adapters/git.ts",
      text: 'const env = { ...process.env, GIT_LITERAL_PATHSPECS: "1" };\nconst done = spawnSync("git", ["add", "--", path], { cwd: root, env });\n',
    },
  ],
  known: {},
  check,
} satisfies Check;
