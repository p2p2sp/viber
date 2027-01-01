/*
 * build-config.ts - reads the settings a build takes from
 * .claude/viber.yml: `build.memory`, whether it writes the findings log,
 * `build.checks`, whether it corrects or removes an
 * outdated check, `build.qa`, whether it runs the QA writer,
 * `build.parallel`, how many coders it runs at once,
 * `build.extensions`, the host agents it runs at its close,
 * `build.specifications`, where a change lives under docs/,
 * `build.verification`, the kinds of verification tests a plan may hold, and
 * `build.gates`, the commands that check the whole repository.
 */

/** The path of the config file in the project at `root`. */
export const configPath = (root: string): string => `${root}/.claude/viber.yml`;

interface Line {
  /** The line, counted from 0. */
  at: number;
  indent: number;
  /** The whole line, trimmed. */
  text: string;
  /** The text up to the colon, trimmed: empty with no colon. */
  key: string;
  /** The text after the colon, trimmed and without the surrounding `"` or `'`: empty with no colon. */
  value: string;
}

/** The lines holding a setting: a trailing comment cut, empty and comment lines skipped. */
export function* linesOf(yaml: string | null): Generator<Line> {
  const raws = (yaml ?? "").split(/\r?\n/);
  for (let at = 0; at < raws.length; at++) {
    const line = raws[at].replace(/\s+#.*$/, "");
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    const colon = line.indexOf(":");
    const key = colon < 0 ? "" : line.slice(indent, colon).trim();
    const value = colon < 0 ? "" : line.slice(colon + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
    yield { at, indent, text: line.trim(), key, value };
  }
}

/** The value of the key `name`, a direct child of `build:`, as written: null with no file, no `build:` or no key. */
function buildValue(yaml: string | null, name: string): string | null {
  let inBuild = false;
  // The indent of the direct children of `build:`, set by the first one read.
  let childIndent = -1;
  let value: string | null = null;
  for (const { indent, key, value: text } of linesOf(yaml)) {
    if (indent === 0) {
      inBuild = key === "build";
      childIndent = -1;
    } else if (inBuild) {
      if (childIndent < 0) childIndent = indent;
      if (indent === childIndent && key === name) value = text;
    }
  }
  return value;
}

/**
 * `build.checks`: off only when the key reads `false`. No file, no `build:`, no key or any other value: on.
 * Off, a build only lists an outdated check. It governs neither `/viber:memory` nor the running of checks.
 */
export const checksOn = (yaml: string | null): boolean => buildValue(yaml, "checks")?.toLowerCase() !== "false";

/** `build.memory`: off only when the key reads `false`, then a build sends no memory writer and writes no findings log. No file, no `build:`, no key or any other value: on. */
export const memoryOn = (yaml: string | null): boolean => buildValue(yaml, "memory")?.toLowerCase() !== "false";

/** `build.qa`: on only when the key reads `true`. No file, no `build:`, no key or any other value: off. */
export const qaOn = (yaml: string | null): boolean => buildValue(yaml, "qa")?.toLowerCase() === "true";

// Past it the returns of the agents pile up in the one context that routes them.
const DEFAULT_PARALLEL = 3;

/** `build.parallel`: the number of coders at work from which a full build starts no new task, a whole number from 1 up. No file, no `build:`, no key or any other value: 3. */
export function parallelOf(yaml: string | null): number {
  const value = buildValue(yaml, "parallel") ?? "";
  return /^[1-9]\d*$/.test(value) ? Number(value) : DEFAULT_PARALLEL;
}

export interface Extensions {
  /** The steps in run order: the names of one step run together. */
  steps: string[][];
  /** The entries whose name is no agent name. */
  bad: string[];
}

/** The name an extension entry and its agent file carry. */
export const AGENT_NAME = /^[a-z0-9][a-z0-9-]*$/;

export interface ExtensionMap {
  /** The entries in file order: `name` without the closing `!`, `alone` true for one that carries it. */
  entries: Array<{ name: string; alone: boolean }>;
  /** The line of the `extensions:` key, counted from 0: -1 with none. */
  key: number;
  /** The last line of the map, the key's own while it holds no entry. */
  last: number;
  /** The indent of an entry. */
  indent: number;
  /** How an entry is written: `- <name>`, or `<name>:` in a file that holds its last one so. */
  list: boolean;
}

/** The name an entry's line carries, its `!` included: `- <name>`, quoted or not, or `<name>:`. */
const entryName = (text: string): string => {
  const item = /^-\s*(.*)$/.exec(text)?.[1];
  return (item === undefined ? text : item.replace(/^(["'])(.*)\1$/, "$2")).replace(/\s*:.*$/, "");
};

/**
 * The entries under `extensions:` of `build:`, the one reader of them: a list
 * item `- <name>`, at the indent of the key too, or a key `<name>:`, as files
 * of before the list hold them. A `!` at the end of the name is its only
 * option; a line deeper than the entries says nothing. An `extensions:` with a
 * value on its own line other than `""` or `''` holds none. `list` names
 * another key of `build:` read by the same rules.
 */
export function extensionMap(yaml: string | null, list = "extensions"): ExtensionMap {
  const map: ExtensionMap = { entries: [], key: -1, last: -1, indent: -1, list: true };
  let inBuild = false;
  // The indent of `extensions:` while inside it, of its entries once the first is read.
  let listIndent = -1;
  let entryIndent = -1;
  for (const { at, indent, text, key, value } of linesOf(yaml)) {
    if (indent === 0) {
      inBuild = key === "build";
      listIndent = -1;
    } else if (!inBuild) continue;
    else if (listIndent >= 0 && (indent > listIndent || (indent === listIndent && text.startsWith("-")))) {
      if (entryIndent < 0) entryIndent = indent;
      const name = indent === entryIndent ? entryName(text) : "";
      if (name !== "") {
        map.entries.push({ name: name.replace(/!$/, ""), alone: name.endsWith("!") });
        map.list = text.startsWith("-");
      }
      map.last = at;
      map.indent = entryIndent;
    } else {
      listIndent = key === list && value === "" ? indent : -1;
      entryIndent = -1;
      if (listIndent >= 0) Object.assign(map, { key: at, last: at, indent: indent + 2 });
    }
  }
  return map;
}

/**
 * The entries run together, in one step, but one marked `!`: a step of its
 * own, after every entry above it and before every one below. No file, no
 * `build:` or no entry: no step.
 */
export function extensionSteps(yaml: string | null): Extensions {
  const steps: string[][] = [];
  const bad: string[] = [];
  let joins = false;
  for (const { name, alone } of extensionMap(yaml).entries) {
    if (!AGENT_NAME.test(name)) {
      bad.push(name);
      continue;
    }
    if (joins && !alone) steps[steps.length - 1].push(name);
    else steps.push([name]);
    joins = !alone;
  }
  return { steps, bad };
}

/** The first step from the one numbered `ext` on that has an agent to run, its number and those agents, none once no step is left, and the notes on the names passed over: no agent name, or no agent file by `exists`. */
export function nextExtensions(yaml: string | null, ext: number, exists: (name: string) => boolean): { ext: number; names: string[]; notes: string[] } {
  const { steps, bad } = extensionSteps(yaml);
  const notes = ext === 0 && bad.length > 0 ? [`- extensions | no agent name, not run | ${bad.join(", ")}`] : [];
  for (; ext < steps.length; ext++) {
    const names = steps[ext].filter(exists);
    const missing = steps[ext].filter((name) => !names.includes(name));
    if (missing.length > 0) notes.push(`- extensions | no .claude/agents file, not run | ${missing.join(", ")}`);
    if (names.length > 0) return { ext, names, notes };
  }
  return { ext, names: [], notes };
}

/**
 * `build.specifications`: the directory under docs/ holding the changes. No
 * file, no `build:`, no key, or a value that is empty, `.`, `..` or holds a
 * slash, so no directory name: `specs`. spec-paths.sh of the intent skill
 * reads the key by the same rules.
 */
export function specificationsOf(yaml: string | null): string {
  const value = buildValue(yaml, "specifications") ?? "";
  return value === "" || value === "." || value === ".." || /[\\/]/.test(value) ? "specs" : value;
}

/** The kinds of verification tests, run by the nightly job alone. */
const VERIFICATION_KINDS = ["property", "fuzz", "contract", "smoke", "e2e"] as const;
export type VerificationKind = (typeof VERIFICATION_KINDS)[number];

/**
 * `build.verification`: the kinds it lists, a list as `extensions:` is, each
 * once, in the order of the file. No file, no `build:`, no key or no entry:
 * none. Any other name, one closed by `!` too, is skipped.
 */
export function verificationKinds(yaml: string | null): VerificationKind[] {
  const names = extensionMap(yaml, "verification").entries.filter(({ alone }) => !alone).map(({ name }) => name);
  return [...new Set(names)].filter((name): name is VerificationKind => (VERIFICATION_KINDS as readonly string[]).includes(name));
}

/**
 * `build.gates`: the commands that check the whole repository whatever file changed, list items under `gates:` as `extensions:`
 * holds its own, each whole as written (a command holds colons and blanks), without its surrounding quotes, once, in the order of
 * the file. No file, no `build:`, no key or no item: none. No task of a plan runs one, the final test run of a build runs each.
 */
export function gatesOf(yaml: string | null): string[] {
  const gates: string[] = [];
  let inBuild = false;
  // The indent of `gates:` while inside it.
  let listIndent = -1;
  for (const { indent, text, key, value } of linesOf(yaml)) {
    if (indent === 0) {
      inBuild = key === "build";
      listIndent = -1;
    } else if (!inBuild) continue;
    else if (listIndent >= 0 && text.startsWith("-") && indent >= listIndent) {
      const gate = text.slice(1).trim().replace(/^(["'])(.*)\1$/, "$2").trim();
      if (gate !== "" && !gates.includes(gate)) gates.push(gate);
    } else if (listIndent < 0 || indent <= listIndent) listIndent = key === "gates" && value === "" ? indent : -1;
  }
  return gates;
}

/** The `gates:` line of a dispatch whose agent runs the gates or plans around them: the config file listing them. None with no gate, so no agent learns of one. */
export function gatesLine(root: string, yaml: string | null): string[] {
  return gatesOf(yaml).length === 0 ? [] : [`gates: ${configPath(root)}`];
}

/** The runner of the verification tests, repo-relative: installed by `/viber:verification`, with none no plan holds such a test. */
export const VERIFICATION_RUNNER = ".claude/verification/run.test.mts";
