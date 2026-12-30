/* absolute-path-test - an absolute path is told by isAbsolutePath, not by its leading slash. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

const LEADING_SLASH = /\.startsWith\((["'`])\/\1\)|(?:\[0\]|\.at\(0\)|\.charAt\(0\))\s*[!=]==?\s*(["'`])\/\2/;
/** The same line tells a drive letter too. */
const DRIVE = /\[A-Za-z\]:|\[a-z\]:|\[a-zA-Z\]:/;

function check(file: CheckedFile): Violation[] {
  return file.text.split(/\r?\n/).flatMap((line, index) => {
    if (/^\s*(\/\/|\/?\*)/.test(line) || !LEADING_SLASH.test(line) || DRIVE.test(line)) return [];
    return [{ line: index + 1, message: "tell an absolute path with `isAbsolutePath` of viber/scripts/lib/session-record.ts" }];
  });
}

export default {
  why: "on Windows an absolute path starts with a drive letter: read as relative, it is joined to the root and names a file that does not exist.",
  files: ["viber/scripts/**/*.ts", "viber/hooks/scripts/**/*.ts", "viber/skills/*/scripts/**/*.ts"],
  bad: [
    { path: "viber/scripts/lib/x.ts", text: 'const full = path.startsWith("/") ? path : `${root}/${path}`;\n' },
    { path: "viber/scripts/lib/x.ts", text: 'if (path[0] !== "/") path = `${cwd}/${path}`;\n' },
  ],
  good: [
    { path: "viber/scripts/lib/x.ts", text: 'const full = isAbsolutePath(path) ? path : `${root}/${path}`;\nconst inside = path.startsWith(`${dir}/`);\n' },
    { path: "viber/scripts/lib/x.ts", text: 'const absolute = /^[A-Za-z]:/.test(root) ? /^([A-Za-z]:)?[\\\\/]/.test(path) : path.startsWith("/");\n' },
  ],
  // The `Files` entry `C:/x/a.ts` passes as repo-relative.
  known: { "viber/skills/full-planner/scripts/lib/plan-order.ts": 1 },
  check,
} satisfies Check;
