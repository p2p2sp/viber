/* hook-exit-zero - a hook ends with exit 0 on every path. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

function inShell(lines: string[]): Violation[] {
  const found: Violation[] = [];
  lines.forEach((line, index) => {
    const say = (message: string) => found.push({ line: index + 1, message });
    if (index === 0 && /^#!.*\s-[a-z]*e/.test(line)) say("drop `-e` from the first line: the hook swallows a failed command");
    if (/^\s*#/.test(line)) return;
    if (/(^|[;&|{]|\bthen\b)\s*set\s+(-[a-zA-Z]*e|-[a-zA-Z]*o\s+errexit)/.test(line)) say("drop `set -e`, keep `set -u`: the hook swallows a failed command");
    if (/(^|[;&|{(]|\bthen\b|\belse\b|\bdo\b)\s*exit\s+(?!0+(?![\w]))\S/.test(line)) say("end with `exit 0`: print nothing and let the call pass");
  });
  const last = lines.findLastIndex((line) => line.trim() !== "" && !/^\s*#/.test(line));
  if (last < 0 || !/^exit 0\s*(#.*)?$/.test(lines[last])) found.push({ line: Math.max(last, 0) + 1, message: "make `exit 0` the last line of the hook" });
  return found;
}

function inScript(lines: string[]): Violation[] {
  return lines.flatMap((line, index) => {
    if (/^\s*(\/\/|\/?\*)/.test(line)) return [];
    const fails = /\bprocess\.exit\(\s*(?!0?\s*\))/.test(line) || /\bprocess\.exitCode\s*=(?!=)\s*(?!0\s*(;|$))/.test(line);
    return fails ? [{ line: index + 1, message: "leave the exit code at 0: catch the error, print nothing and let the call pass" }] : [];
  });
}

function check(file: CheckedFile): Violation[] {
  const lines = file.text.split(/\r?\n/);
  if (file.path.endsWith(".sh")) return inShell(lines);
  return file.path.endsWith(".ts") ? inScript(lines) : [];
}

export default {
  why: "a hook that exits with another code blocks the user's tool call or session.",
  files: ["viber/hooks/scripts/**"],
  bad: [
    { path: "viber/hooks/scripts/x.sh", text: '#!/usr/bin/env bash\nset -eu\nnode "${0%/*}/x.ts"\nexit 0\n' },
    { path: "viber/hooks/scripts/x.sh", text: "#!/usr/bin/env bash\nset -u\ncommand -v node >/dev/null 2>&1 || exit 1\nexit 0\n" },
    { path: "viber/hooks/scripts/x.sh", text: '#!/usr/bin/env bash\nset -u\nnode "${0%/*}/x.ts" 2>/dev/null\n' },
    { path: "viber/hooks/scripts/x.ts", text: "try {\n  main();\n} catch {\n  process.exitCode = 1;\n}\n" },
  ],
  good: [
    {
      path: "viber/hooks/scripts/x.sh",
      text: '#!/usr/bin/env bash\nset -u\n# no `set -e`: fail open\nif ! command -v node >/dev/null 2>&1; then\n  cat >/dev/null 2>&1\n  exit 0\nfi\nnode "${0%/*}/x.ts" 2>/dev/null || true\nexit 0\n',
    },
    { path: "viber/hooks/scripts/x.ts", text: 'try {\n  main();\n} catch {\n  // Fail open.\n}\nprocess.exit = () => {\n  throw new Error("a check called process.exit");\n};\n' },
  ],
  known: {},
  check,
} satisfies Check;
