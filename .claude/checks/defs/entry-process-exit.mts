/* entry-process-exit - an entry script sets process.exitCode and runs to its end. */
import type { Check, CheckedFile, Violation } from "../run.test.mts";

function check(file: CheckedFile): Violation[] {
  return file.text.split(/\r?\n/).flatMap((line, index) => {
    if (/^\s*(\/\/|\/?\*)/.test(line) || !/\bprocess\.exit\(/.test(line)) return [];
    return [{ line: index + 1, message: "set `process.exitCode` and let the script run to its end" }];
  });
}

export default {
  why: "`process.exit()` cuts piped output still being written, and the calling skill takes the cut output as whole.",
  files: ["viber/scripts/*.ts", "viber/skills/*/scripts/*.ts"],
  bad: [{ path: "viber/scripts/x.ts", text: "const result = run(process.argv.slice(2));\nconsole.log(result.out);\nprocess.exit(result.exit);\n" }],
  good: [{ path: "viber/scripts/x.ts", text: "// Not process.exit(): it cuts the output.\nconst result = run(process.argv.slice(2));\nconsole.log(result.out);\nprocess.exitCode = result.exit;\n" }],
  known: { "viber/skills/intent/scripts/phase-dir.ts": 3 },
  check,
} satisfies Check;
