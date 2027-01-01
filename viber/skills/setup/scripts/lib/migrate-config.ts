/*
 * migrate-config.ts - brings a .claude/viber.yml of an earlier schema to the one
 * of the setup template, the only code that knows where a setting stood before,
 * and removes the file of the findings registry, a copy kept.
 */
import { linesOf } from "../../../full-implementor/scripts/lib/build-config.ts";
import type { Fs } from "./ports.ts";

const isBlank = (line: string): boolean => line.trim() === "";

/** The number of the column-0 `schema:` line, read as session-start.sh does; 0 with none. */
function schemaOf(text: string): number {
  const value = /^schema:([^#\r\n]*)/m.exec(text)?.[1].replace(/\s/g, "") ?? "";
  return /^\d+$/.test(value) ? Number(value) : 0;
}

/** Where a top-level group stands in the file: the line of its key and the indent of its direct children, -1 with none. */
interface Group {
  at: number;
  indent: number;
  /** The value of its direct child `specifications`; null with none. */
  specifications: string | null;
  /** The lines of its direct children `rules`. */
  rules: number[];
}

function groupOf(text: string, name: string): Group | null {
  let group: Group | null = null;
  let inside = false;
  for (const { at, indent, key, value } of linesOf(text)) {
    if (indent === 0) {
      inside = key === name;
      if (inside) group ??= { at, indent: -1, specifications: null, rules: [] };
    } else if (inside && group !== null) {
      if (group.indent < 0) group.indent = indent;
      if (indent === group.indent && key === "specifications") group.specifications = value;
      if (indent === group.indent && key === "rules") group.rules.push(at);
    }
  }
  return group;
}

/** The lines without the group whose key stands at `at`: its indented lines and the comment right above it go too, and no second blank line is left. */
function withoutGroup(lines: string[], at: number): string[] {
  let end = at;
  for (let i = at + 1; i < lines.length && (isBlank(lines[i]) || /^[ \t]/.test(lines[i])); i++) if (!isBlank(lines[i])) end = i;
  let start = at;
  while (start > 0 && lines[start - 1].startsWith("#")) start--;
  const [head, rest] = [lines.slice(0, start), lines.slice(end + 1)];
  if (rest.length === 0 || isBlank(rest[0])) while (head.length > 0 && isBlank(head[head.length - 1])) head.pop();
  return [...head, ...rest];
}

/** The text without each `rules` key of `build:` and the comment lines right above it. */
function withoutRules(text: string): string {
  // Each line keeps its own end, so a removed last line leaves no lone `\r` behind.
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const gone = new Set<number>();
  for (const at of groupOf(text, "build")?.rules ?? []) {
    gone.add(at);
    for (let i = at - 1; i >= 0 && lines[i].trimStart().startsWith("#"); i--) gone.add(i);
  }
  return lines.filter((_, at) => !gone.has(at)).join("");
}

/**
 * The text of viber.yml at the schema of the template, null with nothing to migrate or a file of a newer schema. The value of
 * `directories.specifications` (schema 1 to 3) goes to `build.specifications`, unless that key is there or the value is no
 * directory name; the `directories:` group goes; every other line stays as it is. Schema 5 added `build.verification`, off
 * while missing, schema 6 `build.parallel`, 3 while missing, schema 7 `build.gates`, none while missing. Schema 8 dropped
 * `build.rules`, which goes with the comment right above it, and added `build.memory`, on while missing and never set from the
 * value of `build.rules`: a file of schema 4 to 7 without `build.rules` gains the number alone.
 */
export function migrated(source: string, template: string): string | null {
  const [from, to] = [schemaOf(source), schemaOf(template)];
  const text = from < 8 ? withoutRules(source) : source;
  const old = groupOf(text, "directories");
  if (from > to || (from === to && old === null)) return null;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  // Split at `\n` alone: each line keeps its `\r`, and a line put in stands inside the one above it, so no index moves.
  let lines = text.split("\n");
  const build = groupOf(text, "build");
  const value = old?.specifications ?? "";
  const moves = value !== "" && value !== "." && value !== ".." && !/[\\/]/.test(value) && (build?.specifications ?? null) === null;
  if (moves && build !== null) {
    const added = `${" ".repeat(build.indent < 0 ? 2 : build.indent)}specifications: ${value}`;
    lines[build.at] = `${lines[build.at].replace(/\r$/, "")}${eol}${added}${lines[build.at].endsWith("\r") ? "\r" : ""}`;
  }
  const schema = lines.findIndex((line) => line.startsWith("schema:"));
  if (schema >= 0) lines[schema] = lines[schema].replace(/^schema:[^#\r]*?(\s*(?:#[^\r]*)?\r?)$/, `schema: ${to}$1`);
  if (old !== null) lines = withoutGroup(lines, old.at);
  let out = lines.join("\n");
  if (schema < 0) out = `schema: ${to}${eol}${out}`;
  if (moves && build === null) out = `${out === "" || out.endsWith("\n") ? out : `${out}${eol}`}build:${eol}  specifications: ${value}${eol}`;
  return out;
}

/** The lines of a call and whether it failed. */
export interface Migration {
  lines: string[];
  failed: boolean;
}

const KEPT = ".temp/viber/setup";

/** Copies these bytes of a user's file to `<name>.bak`; false when it cannot. */
function backUp(fs: Fs, root: string, name: string, bytes: Uint8Array): boolean {
  return fs.makeDir(`${root}/${KEPT}`) && fs.writeBytes(`${root}/${KEPT}/${name}.bak`, bytes);
}

/** <root>/.claude/viber.yml brought to the schema: a copy first, then through a temporary file. */
function migrateViberYml(fs: Fs, root: string, template: string, write: boolean): Migration {
  const path = `${root}/.claude/viber.yml`;
  const [text, bytes, wanted] = [fs.readText(path), fs.readBytes(path), fs.readText(template)];
  const next = text === null || wanted === null ? null : migrated(text, wanted);
  if (next === null || bytes === null) return { lines: [], failed: false };
  if (!write) return { lines: ["viber.yml: migrate"], failed: false };
  if (!backUp(fs, root, "viber.yml", bytes)) return { lines: ["viber.yml: backup failed - left untouched"], failed: true };
  if (!fs.writeBytes(`${path}.tmp`, new TextEncoder().encode(next)) || !fs.replace(`${path}.tmp`, path)) {
    fs.remove(`${path}.tmp`);
    return { lines: [`viber.yml: write failed (cannot write ${path})`], failed: true };
  }
  return { lines: [`viber.yml: migrated to schema ${schemaOf(next)} (previous file saved to ${KEPT}/viber.yml.bak)`], failed: false };
}

/** The findings registry of an earlier version, which nothing reads any more: copied, then removed. */
function removeRegistry(fs: Fs, root: string, write: boolean): Migration {
  const path = `${root}/.claude/checks/findings.md`;
  if (fs.kind(path) !== "file") return { lines: [], failed: false };
  if (!write) return { lines: ["findings.md: migrate"], failed: false };
  const bytes = fs.readBytes(path);
  if (bytes === null || !backUp(fs, root, "findings.md", bytes)) return { lines: ["findings.md: backup failed - left untouched"], failed: true };
  if (!fs.remove(path)) return { lines: [`findings.md: remove failed (cannot remove ${path})`], failed: true };
  return { lines: [`findings.md: removed (previous file saved to ${KEPT}/findings.md.bak)`], failed: false };
}

/** The call `check` (`write` false) and the migration: viber.yml and the findings registry, a failure of one never stopping the other. */
export function migrateConfig(fs: Fs, root: string, template: string, write: boolean): Migration {
  const done = [migrateViberYml(fs, root, template, write), removeRegistry(fs, root, write)];
  const lines = done.flatMap((part) => part.lines);
  if (write && lines.length === 0) lines.push("viber.yml: nothing to migrate (left untouched)");
  return { lines, failed: done.some((part) => part.failed) };
}
