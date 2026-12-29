/*
 * issue-images.ts - the issue-read core that touches no command: which issue
 * an argument names, which links of the rendered HTML are images to download,
 * what type a file is, and the markdown with its links replaced. The contract
 * lives in the header of ../issue-read.ts.
 */

/** What became of one requested image. */
export type Outcome = { path: string } | { failed: string } | { skipped: string };

export interface IssueRef {
  /** Empty for a bare number. */
  host: string;
  /** `<owner>/<repo>`, or the placeholders gh fills from the repository of the cwd. */
  slug: string;
  number: string;
}

const UUID = "[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}";
const UPLOAD = `https://(?:github\\.com/user-attachments/assets/|(?:private-)?user-images\\.githubusercontent\\.com/\\d+/\\d+-)(${UUID})(?:\\.\\w+)?(?:\\?[^\\s"'<>)\\]]*)?`;
const REQUESTED = new RegExp(`^https://(?:github\\.com/user-attachments/assets/|private-user-images\\.githubusercontent\\.com/\\d+/\\d+-)(${UUID})(?![\\w-])`);

/** The issue the argument names, `pull` for the link of a pull request, null for anything else. */
export function parseIssueRef(arg: string): IssueRef | "pull" | null {
  if (/^#?\d+$/.test(arg)) return { host: "", slug: "{owner}/{repo}", number: arg.replace("#", "") };
  const match = /^https:\/\/([A-Za-z0-9][A-Za-z0-9.:-]*)\/([\w.-]+)\/([\w.-]+)\/(issues|pull)\/(\d+)(\/.*)?$/.exec(arg.replace(/[?#].*$/s, ""));
  if (!match) return null;
  const [, host, owner, repo, kind, number, rest] = match;
  if ([owner, repo].some((name) => /^\.\.?$/.test(name))) return null;
  if (kind === "pull") return "pull";
  return rest === undefined || rest === "/" ? { host, slug: `${owner}/${repo}`, number } : null;
}

/** The uploads to request, uuid to link, and the links left alone with their reason, read from rendered HTML. */
export function findImages(html: string): { images: Map<string, string>; others: Map<string, string> } {
  const images = new Map<string, string>();
  const others = new Map<string, string>();
  const videos = new Set<string>();
  for (const [, tag, inside] of html.matchAll(/<(img|a|video|source)\b((?:"[^"]*"|[^">])*)>/g)) {
    const attrs = new Map([...inside.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value.replaceAll("&amp;", "&")]));
    const srcset = attrs.get("srcset")?.trim().split(/\s/)[0];
    const url = attrs.get("src") ?? attrs.get("href") ?? srcset ?? "";
    const uuid = REQUESTED.exec(url)?.[1].toLowerCase();
    if (tag === "video" || (tag === "source" && srcset === undefined)) {
      if (uuid) videos.add(uuid);
      else if (url !== "") others.set(url, "video");
    } else if (uuid) {
      // A signed link works in a private repository too, the public one may not.
      if (!images.has(uuid) || (url.includes("jwt=") && !images.get(uuid)!.includes("jwt="))) images.set(uuid, url);
    } else if (tag === "a") {
      if (/^https:\/\/[^/]+\/(?:[^/]+\/[^/]+\/files|user-attachments\/files)\/\d+\//.test(url)) others.set(url, "attached file");
    } else if (url !== "" && !(attrs.get("class") ?? "").split(" ").includes("emoji")) {
      // GitHub serves a foreign image through its proxy and keeps the written link beside it.
      others.set(attrs.get("data-canonical-src") ?? url, "image on another host, not requested");
    }
  }
  for (const uuid of videos) {
    images.delete(uuid);
    others.set(`https://github.com/user-attachments/assets/${uuid}`, "video");
  }
  return { images, others };
}

/** The extension of an image by its first bytes, null for any type that is not saved. */
export function imageType(bytes: Buffer): "png" | "jpg" | "gif" | "webp" | null {
  const head = bytes.toString("latin1", 0, 12);
  if (head.startsWith("\x89PNG\r\n\x1a\n")) return "png";
  if (head.startsWith("\xff\xd8\xff")) return "jpg";
  if (/^GIF8[79]a/.test(head)) return "gif";
  if (/^RIFF[^]{4}WEBP/.test(head)) return "webp";
  return null;
}

/** The markdown with the link of each saved image made its local path, and the reason put behind each failed one. */
export function localize(text: string, outcomes: Map<string, Outcome>): string {
  let out = "";
  let at = 0;
  for (const match of text.matchAll(new RegExp(UPLOAD, "g"))) {
    // A reason placed behind the previous link may already have passed this one.
    if (match.index < at) continue;
    const outcome = outcomes.get(match[1].toLowerCase());
    if (outcome === undefined || "skipped" in outcome) continue;
    const end = match.index + match[0].length;
    out += text.slice(at, match.index);
    if ("path" in outcome) {
      out += outcome.path;
      at = end;
      continue;
    }
    // Behind the whole image, never inside its parentheses or its tag.
    const before = text[match.index - 1] ?? "";
    const close = before === "(" ? text.indexOf(")", end) : /["'<=]/.test(before) ? text.indexOf(">", end) : -1;
    at = close === -1 ? end : close + 1;
    out += `${text.slice(match.index, at)} (image not downloaded: ${outcome.failed})`;
  }
  return out + text.slice(at);
}

/** The text with the value of every signed link's token taken out. */
export const hideTokens = (text: string): string => text.replace(/([?&;]jwt=)[^\s"'<>)&\]]+/g, "$1REDACTED");
