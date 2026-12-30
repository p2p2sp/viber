/*
 * build-proof.ts - what a test file and the log of a run say about one test,
 * named by its own title. Pure: text in, yes or no out. In doubt the answer is
 * no: a task whose proof cannot be read is reviewed.
 */

/** Lines with which the common runners report one failed test; the group holds its title, with the suites or the path before it. */
const FAILED = [
  /^\s*[✖×✕✗●]\s+(.+)$/, // node, vitest, jest
  /^\s*not ok \d+\s+(?:- )?(.+)$/, // TAP
  /^\s*--- FAIL: (.+)$/, // go
  /^\s*\(fail\)\s+(.+)$/, // bun
  /^\s*FAIL\s+(.+)$/, // vitest
  /^FAILED (\S+::.+?)(?: - .*)?$/, // pytest, summary
  /^\s*Failed\s+(.+)$/, // dotnet
  /^\[xUnit\.net [\d:.]+\]\s+(.+?)\s+\[FAIL\]$/, // xUnit, the same in every language of dotnet
  /^(?:test )?(.+?)\s+\.\.\.\s+FAILED\b/, // cargo, deno
  /^(.+?)\s+FAILED(?:\s+\[\s*\d+%\])?$/, // pytest -v, gradle
];

/** The same for a passed test. */
const PASSED = [
  /^\s*[✔✓√]\s+(.+)$/,
  /^\s*ok \d+\s+(?:- )?(.+)$/,
  /^\s*--- PASS: (.+)$/,
  /^\s*\(pass\)\s+(.+)$/,
  /^\s*Passed\s+(.+)$/,
  /^(?:test )?(.+?)\s+\.\.\.\s+ok\b/,
  /^(.+?)\s+PASSED(?:\s+\[\s*\d+%\])?$/,
];

const IDENTIFIER = /^[\p{L}_$][\p{L}\p{N}_$]*$/u;
const COLOURS = /\u001b\[[0-9;]*m/g;
const DURATION = /\s+(?:\(\d[\d.]*\s*m?s\)|\[[<\s]*\d[\d.]*\s*m?s\]|\d[\d.]*\s*m?s)$/;
/** The arguments right after a function name: `adds(x: 1)`, `test_adds[one]`. */
const ARGUMENTS = /(?<=[\p{L}\p{N}_$])[([].*$/u;

/** True when a reported title is the test's own, whole, alone or after its suites or path. */
function isTitle(reported: string, name: string): boolean {
  const whole = reported.trim();
  const forms = [whole, whole.replace(DURATION, "")];
  const separators = [" > ", " › "];
  if (IDENTIFIER.test(name)) {
    forms.push(...forms.map((form) => form.replace(ARGUMENTS, "")));
    separators.push("::", ".", "/");
  }
  return forms.some((form) => form === name || separators.some((separator) => form.endsWith(`${separator}${name}`)));
}

/** True when the log reports the test as failed and nowhere, not for a namesake either, as passed. */
export function failedIn(log: string, name: string): boolean {
  const lines = log.replace(COLOURS, "").split(/\r?\n/);
  const reports = (forms: RegExp[]): boolean => lines.some((line) => forms.some((form) => isTitle(form.exec(line)?.[1] ?? "", name)));
  return reports(FAILED) && !reports(PASSED);
}

/** True when a test file holds the title as a whole string, or as a function of that name. */
export function standsIn(testFile: string, name: string): boolean {
  const literal = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const text = testFile.replace(/\\(["'`])/g, "$1");
  if (new RegExp(`(["'\`])${literal}\\1`, "u").test(text)) return true;
  return IDENTIFIER.test(name) && new RegExp(`(?<![\\p{L}\\p{N}_$])${literal}\\s*\\(`, "u").test(text);
}
