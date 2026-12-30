/* hook-drain-stdin - a hook's shell script reads or drains its payload before it exits. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

const EXIT = /(?:^|[;&|{]|\bthen\b|\belse\b)\s*exit\b/;
const READERS = [
  // `cat` with no file: `cat >/dev/null`, `$(cat)`, `cat | ...`.
  /\bcat\s*(?:\d?>|\||\)|;|$)/,
  // `node <script>` not fed by a pipe takes the hook's own standard input.
  /(?:^|;|&&|\|\||\$\(|\bthen\b|\bdo\b)\s*node\s+["'$\w./-]/,
  /(?:^|;|&&|\|\||\bwhile\b)\s*(?:IFS=\S*\s+)?read\b/,
  /(?:^|;|&&|\|\||\$\()\s*jq\b/,
];
const reads = (text: string): boolean => READERS.some((reader) => reader.test(text));

function check(file: CheckedFile): Violation[] {
  const found: Violation[] = [];
  let always = false; // read on every path up to here
  let block = false; // read in the open indented block
  let inFunction = false;
  file.text.split(/\r?\n/).forEach((line, index) => {
    if (/^\s*(#|$)/.test(line)) return;
    // Where a function is called from is not visible here.
    if (/^\w+\s*\(\)\s*\{/.test(line)) inFunction = !/\}\s*$/.test(line);
    else if (inFunction) inFunction = !/^\}/.test(line);
    else {
      const outer = !/^\s/.test(line);
      if (outer) block = false;
      const exit = EXIT.exec(line);
      const before = exit === null ? line : line.slice(0, exit.index);
      if (exit !== null && !always && !block && !reads(before)) found.push({ line: index + 1, message: "drain the payload before this exit: `cat >/dev/null 2>&1`" });
      // A one-line `a || { cat >/dev/null; exit 0; }` reads on its own branch alone.
      if (reads(line) && !(outer && exit !== null)) {
        if (outer) always = true;
        else block = true;
      }
    }
  });
  return found;
}

export default {
  why: "a hook that exits with its payload unread closes the pipe under the harness, which then hits EPIPE on the write.",
  files: ["viber/hooks/scripts/*.sh"],
  bad: [
    { path: "viber/hooks/scripts/x.sh", text: 'set -u\nif ! command -v node >/dev/null 2>&1; then\n  exit 0\nfi\nnode "${0%/*}/x.ts" 2>/dev/null || true\nexit 0\n' },
    { path: "viber/hooks/scripts/x.sh", text: 'set -u\ncommand -v node >/dev/null 2>&1 || exit 0\nnode "${0%/*}/x.ts" 2>/dev/null || true\nexit 0\n' },
    { path: "viber/hooks/scripts/x.sh", text: 'set -u\nversion="$(cat "$root/version" 2>/dev/null)"\nprintf \'%s\\n\' "$version"\nexit 0\n' },
  ],
  good: [
    { path: "viber/hooks/scripts/x.sh", text: 'set -u\nif ! command -v node >/dev/null 2>&1; then\n  cat >/dev/null 2>&1\n  exit 0\nfi\nnode "${0%/*}/x.ts" 2>/dev/null || true\nexit 0\n' },
    { path: "viber/hooks/scripts/x.sh", text: 'set -u\ncommand -v node >/dev/null 2>&1 || { cat >/dev/null 2>&1; exit 0; }\nnode "${0%/*}/x.ts" 2>/dev/null || true\nexit 0\n' },
    { path: "viber/hooks/scripts/x.sh", text: 'set -u\ncat >/dev/null 2>&1\nif [ -z "$manifest" ]; then\n  exit 0\nfi\nprintf \'%s\\n\' "$manifest"\nexit 0\n' },
  ],
  known: {},
  check,
} satisfies Check;
