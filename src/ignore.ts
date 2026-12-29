import path from "node:path";
import { readText } from "./scanner";

// True when "// flutterguard-ignore: <rule>" is on the finding's line or above the same statement.
export function isIgnored(d: { rule: string; location?: { file: string; line?: number } }, dir: string): boolean {
  if (!d.location?.line) return false;
  let lines: string[];
  try {
    lines = readText(path.resolve(dir, d.location.file)).split(/\r?\n/);
  } catch {
    return false;
  }
  const marked = (s: string) => /\/\/\s*flutterguard-ignore:\s*(\S+)/.exec(s)?.[1] === d.rule;
  const at = d.location.line - 1;
  if (marked(lines[at] ?? "")) return true;
  for (let i = at - 1; i >= 0; i--) {
    const t = lines[i].trim();
    if (t.startsWith("//")) {
      if (marked(t)) return true;
    } else if (t === "" || /[;{}]$/.test(t)) break;
  }
  return false;
}
