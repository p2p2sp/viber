/*
 * build-config.ts - reads the settings a build takes from
 * .claude/viber.yml: `build.rules`, whether its close runs the rules
 * writer, `build.checks`, whether checks are written, `build.qa`, whether it
 * runs the QA writer, `build.extensions`, the host agents it runs at its
 * close, and `directories`, where a change lives under docs/.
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

/** `build.rules`: off only when the key reads `false`. No file, no `build:`, no key or any other value: on. */
export const rulesOn = (yaml: string | null): boolean => buildValue(yaml, "rules")?.toLowerCase() !== "false";

/**
 * `build.checks`: off only when the key reads `false`. No file, no `build:`, no key or any other value: on.
 * It governs the writing of checks by builds and by `/viber:rules` `update` and `rewrite`, never their running.
 */
export const checksOn = (yaml: string | null): boolean => buildValue(yaml, "checks")?.toLowerCase() !== "false";

/** `build.qa`: on only when the key reads `true`. No file, no `build:`, no key or any other value: off. */
export const qaOn = (yaml: string | null): boolean => buildValue(yaml, "qa")?.toLowerCase() === "true";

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
 * value on its own line other than `""` or `''` holds none.
 */
export function extensionMap(yaml: string | null): ExtensionMap {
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
      listIndent = key === "extensions" && value === "" ? indent : -1;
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

export interface Directories {
  /** The directory under docs/ holding the changes. */
  specifications: string;
}

/**
 * The names of the `directories:` group, read from inside it only. A value
 * that is empty, `.`, `..` or holds a slash is no directory name: the default
 * stands. spec-paths.sh of the intent skill reads `specifications` by the same rules.
 */
export function directoriesOf(yaml: string | null): Directories {
  const dirs: Directories = { specifications: "specs" };
  let inside = false;
  for (const { indent, key, value } of linesOf(yaml)) {
    if (indent === 0) inside = key === "directories";
    else if (inside && key === "specifications") {
      if (value !== "" && value !== "." && value !== ".." && !/[\\/]/.test(value)) dirs[key] = value;
    }
  }
  return dirs;
}
