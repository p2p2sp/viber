/* heading-in-code-block - a function that matches the headings of a plan, phases or outcome file skips code blocks through blocksOf. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

/** A regex literal or a startsWith on a `## ` or `### P<n>` heading. */
const HEADING = /\/\^## |\/\^### \(?P|\bPHASE_HEADING_RE\.(?:test|exec)\(|\.startsWith\((["'`])##(?: |# ?P|# ?\1|#?\1)/;
const GUARD = /\bblocksOf\(|\binside\b|\bfenced\b/;

/** The text of each declaration at column 0, with the index of its first line. */
function declarations(lines: string[]): { start: number; lines: string[] }[] {
  const starts = lines.flatMap((line, index) => (/^(export |async |function |const |let |class )/.test(line) ? [index] : []));
  return starts.map((start, index) => ({ start, lines: lines.slice(start, starts[index + 1] ?? lines.length) }));
}

function check(file: CheckedFile): Violation[] {
  const lines = file.text.split(/\r?\n/).map((line) => (/^\s*(\/\/|\/?\*)/.test(line) ? "" : line));
  const found: Violation[] = [];
  const all = declarations(lines);
  // The names that match a heading for others: `const PHASE_RE = /^### P.../` and a helper that tests one line.
  const names = new Map<string, "regex" | "helper">();
  const matches = (line: string): boolean => HEADING.test(line) || [...names].some(([name, kind]) => new RegExp(kind === "regex" ? `\\b${name}\\.(?:test|exec)\\(|\\((?:${name})\\b` : `\\b${name}\\(`).test(line));
  const users = all.filter(({ lines: [first] }) => {
    const name = /^(?:export )?const (\w+)/.exec(first)?.[1];
    if (name === undefined || !matches(first)) return true;
    if (/^(?:export )?const \w+(?:: RegExp)? = \//.test(first)) names.set(name, "regex");
    else if (/= \(line: string\)/.test(first)) names.set(name, "helper");
    else return true;
    return false;
  });
  for (const { start, lines: body } of users) {
    if (body.some((line) => GUARD.test(line))) continue;
    body.forEach((line, index) => {
      if (matches(line)) found.push({ line: start + index + 1, message: "skip the lines inside a code block: `const { inside } = blocksOf(lines)` of viber/scripts/lib/phase-dir.ts" });
    });
  }
  return found;
}

export default {
  why: "a heading quoted in a code block would open a section of the plan or mark the wrong phase built.",
  files: ["viber/scripts/lib/phase-dir.ts", "viber/skills/full-planner/scripts/lib/*.ts", "viber/skills/full-implementor/scripts/lib/build-{run,state}.ts", "viber/skills/simple-implementor/scripts/lib/simple-run.ts"],
  bad: [
    {
      path: "viber/skills/full-planner/scripts/lib/x.ts",
      text: 'export function names(text: string): string[] {\n  return text.split("\\n").flatMap((line) => /^## +(.*\\S)\\s*$/.exec(line)?.[1] ?? []);\n}\n',
    },
    {
      path: "viber/skills/full-planner/scripts/lib/x.ts",
      text: 'const PHASE_RE = /^### P\\d+ - \\S/;\nconst unbuilt = (line: string): boolean => PHASE_RE.test(line) && !line.endsWith(" (built)");\n\nexport function next(text: string): string {\n  return text.split("\\n").find((line) => unbuilt(line)) ?? "";\n}\n',
    },
    {
      path: "viber/skills/full-planner/scripts/lib/x.ts",
      text: 'export function end(lines: string[], start: number): number {\n  return lines.findIndex((line, i) => i > start && line.startsWith("## "));\n}\n',
    },
    {
      path: "viber/skills/full-planner/scripts/lib/x.ts",
      text: 'export function count(lines: string[]): number {\n  return lines.filter((line) => PHASE_HEADING_RE.test(line)).length;\n}\n',
    },
  ],
  good: [
    {
      path: "viber/skills/full-planner/scripts/lib/x.ts",
      text: 'export function count(lines: string[]): number {\n  const { inside } = blocksOf(lines);\n  return lines.filter((line, i) => !inside[i] && PHASE_HEADING_RE.test(line)).length;\n}\n',
    },
    {
      path: "viber/skills/full-planner/scripts/lib/x.ts",
      text: 'const PHASE_RE = /^### P\\d+ - \\S/;\nconst unbuilt = (line: string): boolean => PHASE_RE.test(line) && !line.endsWith(" (built)");\n\nexport function next(text: string): string {\n  const lines = text.split("\\n");\n  const { inside } = blocksOf(lines);\n  return lines.find((line, i) => !inside[i] && unbuilt(line)) ?? "";\n}\n',
    },
    { path: "viber/skills/full-planner/scripts/lib/x.ts", text: 'export function render(names: string[]): string[] {\n  return names.flatMap((name) => ["", `## ${name}`, "", "## Tasks"]);\n}\n' },
  ],
  known: {},
  check,
} satisfies Check;
