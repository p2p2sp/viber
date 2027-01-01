/*
 * memory-prose.ts - the prose the memory skill keeps: the entries of the rules
 * in .claude/rules/viber/ and of the CLAUDE.md files below the root. Pure:
 * texts in, texts out.
 *
 * An entry is what one reader takes as one instruction: a bullet (`- `, `* `,
 * `1. `) with the lines and the code blocks indented under it, or the lines of a
 * paragraph, outside the frontmatter, the headings and every other code block of
 * its file. A new one is a bullet of one sentence. The root CLAUDE.md, CLAUDE.local.md, a rule outside
 * viber/ and the rule file `check-<id>.md` an earlier version kept per check
 * hold none.
 */

import { CODE_RE } from "../../../../scripts/lib/findings-log.ts";
import { blocksOf } from "../../../../scripts/lib/phase-dir.ts";
import { expand, isCheckRule, VIBER_DIR } from "../../../../scripts/lib/rule-globs.ts";
import { isMemoryFile } from "./memory-file.ts";

/** The entries a repository may hold, rules and CLAUDE.md files together. */
export const LIMIT = 20;
/** The bytes of the sentence of an entry. */
const SENTENCE_BYTES = 200;

/** True for a CLAUDE file of `.claude/`: the harness reads `.claude/CLAUDE.md` as the memory of the whole project, like the root CLAUDE.md, so none of them holds entries or is written. */
export const isProjectMemory = (path: string): boolean => /^\.claude\/CLAUDE[^/]*\.md$/.test(path);

/** True for a rule of viber/ that is no rule file of a check. */
export const isRule = (path: string): boolean => path.startsWith(VIBER_DIR) && !path.slice(VIBER_DIR.length).includes("/") && path.endsWith(".md") && !isCheckRule(path);

/** True for a file that holds entries: a rule of viber/, a CLAUDE.md below the root, a CLAUDE.<topic>.md anywhere. */
export const isProseFile = (path: string): boolean => isRule(path) || (isMemoryFile(path) && !isProjectMemory(path)) || /^CLAUDE\.(?!local\.md$).+\.md$/.test(path);

/** An entry of a file: its lines `from` to `to` (inclusive, from 0) and its text on one line, the bullet left out. */
export interface ProseEntry {
  from: number;
  to: number;
  text: string;
}

/** Per line whether it lies in the frontmatter, its `---` lines included. */
function frontmatter(lines: string[]): boolean[] {
  const close = lines[0]?.trim() === "---" ? lines.findIndex((line, index) => index > 0 && line.trim() === "---") : -1;
  return lines.map((_, index) => index <= close);
}

export function entriesIn(text: string): ProseEntry[] {
  const lines = text.split(/\r?\n/);
  const [front, { inside, open: unclosed }] = [frontmatter(lines), blocksOf(lines)];
  const entries: ProseEntry[] = [];
  let open: { from: number; to: number; parts: string[]; bullet: boolean } | null = null;
  const close = (): void => {
    if (open !== null) entries.push({ from: open.from, to: open.to, text: open.parts.join(" ") });
    open = null;
  };
  // A code block never closed runs to the end of the file: it belongs to no bullet.
  const indented = (index: number): boolean => unclosed === null && !front[index] && inside[index] && /^\s+\S/.test(lines[index]);
  /** True inside a code block of the open bullet. */
  let held = false;
  for (const [index, line] of lines.entries()) {
    held = inside[index] && open?.bullet === true && (held || indented(index));
    if (held && open !== null) {
      open.to = index;
      if (line.trim() !== "") open.parts.push(line.trim());
      continue;
    }
    // Blank lines between a bullet and its code block do not part them.
    if (!inside[index] && line.trim() === "" && open?.bullet === true && indented(lines.findIndex((each, at) => at > index && each.trim() !== ""))) continue;
    const plain = !front[index] && !inside[index] && line.trim() !== "" && !/^#{1,6} /.test(line);
    const bullet = plain ? /^(?:[-*]|\d+[.)]) +(.*)$/.exec(line) : null;
    if (!plain) close();
    else if (bullet !== null) {
      close();
      open = { from: index, to: index, parts: [bullet[1].trim()], bullet: true };
    } else if (open !== null && (/^\s/.test(line) || !open.bullet)) {
      open.to = index;
      open.parts.push(line.trim());
    } else {
      close();
      open = { from: index, to: index, parts: [line.trim()], bullet: false };
    }
  }
  close();
  return entries;
}

/** What the sentence check reads of the repository. */
export interface Repo {
  /** The files git tracks. */
  files: string[];
  /** True when the word stands in a tracked file that is no markdown. */
  hasWord(word: string): boolean;
}

/**
 * Why the sentence cannot be an entry; none for one that can. It is one line of at most SENTENCE_BYTES bytes with no
 * code, and names nothing of the repository: no path, no file, and no word shaped like an identifier (`snake_case`,
 * `camelCase`) that stands in its code. A system, a library or a tool from outside may be named.
 */
export function sentenceFaults(sentence: string, repo: Repo): string[] {
  const faults: string[] = [];
  if (sentence.trim() === "" || /[\r\n]/.test(sentence)) return ["it is not one line"];
  const bytes = Buffer.byteLength(sentence);
  if (bytes > SENTENCE_BYTES) faults.push(`it has ${bytes} bytes, at most ${SENTENCE_BYTES} are allowed`);
  if (CODE_RE.test(sentence) || sentence.includes("|")) faults.push("code characters: a backtick, a curly brace, a semicolon, =>, () or |");
  const names = new Set(repo.files.filter((path) => path.slice(path.lastIndexOf("/") + 1).includes(".")).map((path) => path.slice(path.lastIndexOf("/") + 1)));
  const words = sentence.split(/\s+/).map((word) => word.replace(/^[("'[]+|[)"'\],.:!?]+$/g, ""));
  for (const word of new Set(words)) {
    if (word === "") continue;
    const path = word.replaceAll("\\", "/").replace(/^\.\//, "");
    if (path.includes("/") && repo.files.some((file) => file === path || file.startsWith(path.endsWith("/") ? path : `${path}/`))) faults.push(`it names the path ${word}`);
    else if (names.has(word)) faults.push(`it names the file ${word}`);
  }
  const shaped = [...new Set(sentence.match(/[A-Za-z_$][\w$]*/g) ?? [])].filter((word) => /[A-Za-z]_\w|^[a-z]+\d*[A-Z]/.test(word));
  for (const word of shaped) if (repo.hasWord(word)) faults.push(`it names ${word}, which stands in the code`);
  return faults;
}

const eolOf = (text: string): string => (text.includes("\r\n") ? "\r\n" : "\n");

/** The text of a file with the sentence as its last entry; `text` null makes the file: a rule with `globs` as its `paths:`, else a CLAUDE.md. */
export function withEntry(text: string | null, sentence: string, globs: string[] | null): string {
  if (text === null) return `${globs === null ? "" : `---\npaths:\n${globs.map((glob) => `  - "${glob}"\n`).join("")}---\n\n`}- ${sentence}\n`;
  const eol = eolOf(text);
  const body = text.replace(/\s+$/, "");
  return `${body}${body === "" ? "" : eol}- ${sentence}${eol}`;
}

/**
 * The text with each entry starting on a line of `edits` replaced by the sentences given, as bullets, none removing it.
 * Null when nothing but a frontmatter, headings and blank lines is left: the file holds nothing to read.
 */
export function withEdits(text: string, edits: Map<number, string[]>): string | null {
  const eol = eolOf(text);
  const lines = text.split(/\r?\n/);
  const ranges = entriesIn(text);
  const out: string[] = [];
  let at = 0;
  for (const entry of ranges) {
    const to = edits.get(entry.from);
    out.push(...lines.slice(at, to === undefined ? entry.to + 1 : entry.from), ...(to ?? []).map((sentence) => `- ${sentence}`));
    at = entry.to + 1;
    // An entry taken out between two blank lines leaves one of them.
    if (to?.length === 0 && at < lines.length - 1 && (out.at(-1) ?? "").trim() === "" && lines[at].trim() === "") at += 1;
  }
  out.push(...lines.slice(at));
  const made = out.join(eol);
  const left = made.split(/\r?\n/);
  const front = frontmatter(left);
  return left.some((line, index) => !front[index] && line.trim() !== "" && !/^#{1,6} /.test(line)) ? made : null;
}

/** The place of a new entry of a rule: the rule of viber/ holding exactly these globs, else a new file named after the class. `rules` maps each rule to its globs. */
export function ruleFileFor(name: string, globs: string[], rules: Map<string, string[]>): string {
  const wanted = globs.flatMap(expand).sort().join("\n");
  for (const [path, held] of rules) if ([...held].sort().join("\n") === wanted) return path;
  // A name opening on `check-` would read as the rule file an earlier version kept per check.
  const stem = `${VIBER_DIR}${name.startsWith("check-") ? "rule-" : ""}${name}`;
  let file = `${stem}.md`;
  for (let n = 2; rules.has(file); n++) file = `${stem}-${n}.md`;
  return file;
}
