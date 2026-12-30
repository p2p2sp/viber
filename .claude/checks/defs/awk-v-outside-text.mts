/* awk-v-outside-text - awk gets a value from outside through the environment, not through -v. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

const VALUE = `(?:"(?:\\\\.|[^"\\\\])*"|'[^']*'|[^\\s'"]+)+`;
/** awk with the options before its program. */
const CALL = new RegExp(`\\b[gmn]?awk((?:\\s+(?:\\\\\\n\\s*)?(?:-F\\s*${VALUE}|-v\\s*\\w+=(?:${VALUE})?|-f\\s*${VALUE}))+)`, "g");
const ASSIGNED = new RegExp(`-v\\s*(\\w+)=(${VALUE})`, "g");

/** Whether every value the script gives the variable before `end` is a literal. */
function isLiteral(text: string, name: string, end: number): boolean {
  const values = [...text.slice(0, end).matchAll(new RegExp(`(?:^|[\\n;&|]|\\bthen\\b|\\belse\\b|\\bdo\\b)[ \\t]*(?:local |export |readonly )?${name}=([^\\n;]*)`, "g"))]
    // The assignment that holds this awk call is not done yet.
    .filter((match) => match.index + match[0].length < end)
    .map((match) => match[1]);
  return values.length > 0 && values.every((value) => !/[$`]/.test(value));
}

function check(file: CheckedFile): Violation[] {
  const text = file.text.split(/\r?\n/).map((line) => (/^\s*#/.test(line) ? "" : line)).join("\n");
  const found: Violation[] = [];
  for (const call of text.matchAll(CALL)) {
    for (const option of call[1].matchAll(ASSIGNED)) {
      const [, name, value] = option;
      // A number of the shell itself holds no backslash.
      if (!/[$`]/.test(value) || /^"?\$(?:[#?]|\(\()/.test(value)) continue;
      const variable = /^"?\$\{?([A-Za-z_]\w*)\}?"?$/.exec(value)?.[1];
      if (variable !== undefined && isLiteral(text, variable, call.index)) continue;
      const at = call.index + call[0].length - call[1].length + option.index;
      found.push({ line: text.slice(0, at).split("\n").length, message: `hand it over as \`${name.toUpperCase()}=... awk\` and read \`ENVIRON["${name.toUpperCase()}"]\`` });
    }
  }
  return found;
}

export default {
  why: "`awk -v` decodes backslashes: a path such as `C:\\new` arrives with a line break in it, and the script reads or prints another path.",
  files: ["viber/scripts/*.sh", "viber/skills/*/scripts/*.sh"],
  bad: [
    { path: "viber/scripts/x.sh", text: 'items=$(printf \'%s\\n\' "$list" | awk -v tpl="$template" \'{ print tpl, $0 }\')\n' },
    { path: "viber/scripts/x.sh", text: 'dir="specs"\n[ -n "$1" ] && dir="$1"\nawk -F\'\\t\' -v dir="$dir" \'{ print dir }\' "$file"\n' },
  ],
  good: [
    { path: "viber/scripts/x.sh", text: '# never awk -v tpl="$template"\nitems=$(printf \'%s\\n\' "$list" | TPL="$template" awk \'{ print ENVIRON["TPL"], $0 }\')\n' },
    { path: "viber/scripts/x.sh", text: 'dir="specs"\ndir="$(awk -v dir="$dir" -v max=3 \'{ print dir }\' "$file")"\n' },
  ],
  known: {},
  check,
} satisfies Check;
