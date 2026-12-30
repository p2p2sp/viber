/* git-private-index - chosen paths are committed on a private index, which is removed whatever happens. */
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
  const found: Violation[] = [];
  const say = (index: number, message: string) => found.push({ line: text.slice(0, index).split("\n").length, message });
  for (const { index } of text.matchAll(/\[\s*"/g)) {
    const words = [...span(text, index).matchAll(/"([^"\n]*)"/g)].map((match) => match[1]);
    const isCommit = words[0] === "commit" || (words[0].startsWith("-") && words.includes("commit"));
    if (isCommit && words.includes("--")) say(index, "commit with no pathspec on a private GIT_INDEX_FILE that holds the entries of the paths, as commitNamed of the commit skill's git-write.ts does");
  }
  for (const { index, 1: name } of text.matchAll(/\bGIT_INDEX_FILE:\s*(\w+)/g)) {
    if (name === "undefined") continue;
    const cleaned = [...text.slice(index).matchAll(/\bfinally\s*\{/g)].some((block) => {
      const body = span(text, index + block.index + block[0].length - 1);
      return new RegExp(`\\b(?:rm|rmSync|unlink|unlinkSync)\\(\\s*${name}\\b`).test(body);
    });
    if (!cleaned) say(index, `remove the private index in a \`finally\`: \`fs.rmSync(${name}, { force: true })\``);
  }
  return found;
}

export default {
  why: "`git commit -- <paths>` re-reads the work tree and drops a staged exec bit on Windows; a private index left behind stays in the user's git directory.",
  files: ["viber/**/adapters/git*.ts", "viber/**/adapters/tree.ts", "viber/scripts/lib/checks.ts", "viber/skills/{rules,memory,e2e}/scripts/lib/*-run.ts"],
  bad: [
    { path: "viber/skills/x/scripts/lib/adapters/git-write.ts", text: 'const commit = (root: string, message: string, paths: string[]) => act(root, ["commit", "-m", message, "--", ...paths]);\n' },
    {
      path: "viber/skills/x/scripts/lib/adapters/git.ts",
      text: 'const env = { ...process.env, GIT_INDEX_FILE: index };\nact(root, ["read-tree", "HEAD"], env);\nconst exit = act(root, ["commit", "-m", message], env);\nfs.rmSync(index, { force: true });\n',
    },
  ],
  good: [
    {
      path: "viber/skills/x/scripts/lib/adapters/git-write.ts",
      text: 'const env = { ...process.env, GIT_INDEX_FILE: index };\ntry {\n  act(root, ["read-tree", "HEAD"], env);\n  return act(root, ["commit", "-m", message], env);\n} finally {\n  fs.rmSync(index, { force: true });\n}\n',
    },
  ],
  known: {},
  check,
} satisfies Check;
