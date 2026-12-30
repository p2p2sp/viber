/* nested-test-context - a spawned `node --test` runs without NODE_TEST_CONTEXT. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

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
  const cleared = /\bdelete [\w.]+\.NODE_TEST_CONTEXT\b|\bNODE_TEST_CONTEXT:\s*(?:undefined|_)/.test(text);
  // Deleted from the process itself, every child is free of it.
  const everywhere = /\bdelete process\.env\.NODE_TEST_CONTEXT\b/.test(text);
  const found: Violation[] = [];
  for (const match of text.matchAll(/(?<![.\w])(?:execFileSync|spawnSync|execSync|execFile|exec|spawn)\(/g)) {
    const call = span(text, match.index + match[0].length - 1);
    if (!/["']--test["']|\bnode --test\b/.test(call)) continue;
    const hasEnv = /\benv\s*[:,}]/.test(call.replaceAll("process.env", ""));
    if (everywhere || (hasEnv && cleared)) continue;
    found.push({ line: text.slice(0, match.index).split("\n").length, message: "pass an `env` copied from process.env with NODE_TEST_CONTEXT deleted" });
  }
  return found;
}

export default {
  why: "with NODE_TEST_CONTEXT inherited from an outer test run, a nested `node --test` executes nothing and exits 0: failing checks pass as green.",
  files: ["tests/**/*.ts", "viber/scripts/lib/checks.ts"],
  bad: [
    { path: "tests/x.test.ts", text: 'const done = spawnSync(process.execPath, ["--test", RUNNER], { cwd: dir, encoding: "utf-8" });\n' },
    { path: "tests/x.test.ts", text: 'const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1" };\nconst done = spawnSync("node", ["--test", RUNNER], { cwd: dir, env });\n' },
  ],
  good: [
    { path: "tests/x.test.ts", text: 'const env = { ...process.env };\ndelete env.NODE_TEST_CONTEXT;\nconst done = spawnSync(process.execPath, ["--test", RUNNER], { cwd: dir, env, encoding: "utf-8" });\n' },
    { path: "tests/x.test.ts", text: 'const plan = task(1, "node --test a.test.ts => passes");\nconst done = spawnSync(process.execPath, [ENTRY], { cwd: dir });\n' },
  ],
  known: {},
  check,
} satisfies Check;
