import type { Command } from "commander";
import path from "node:path";

export type PerfFinding = {
  rule: "firestore-unbounded-read" | "firestore-query-without-limit" | "sequential-await-in-loop" | "foreach-async-not-awaited" | "first-doc-write-unfiltered" | "unawaited-write";
  severity: "warning" | "info";
  line: number;
  message: string;
  collection?: string;
  anchorText?: string; // normalized text of the finding line, used for the stable id
  earlyExit?: string[]; // return / break found in the loop body (sequential-await-in-loop only), data only
};

/**
 * Tests, scripts and dev tools are skipped: sequential await is normal there.
 * Only the path inside the project is looked at, so a project that lives in a
 * folder called "test" or "tools" is still checked.
 */
export function shouldCheckPerf(file: string, root?: string): boolean {
  const rel = root ? path.relative(root, file) : file;
  if (path.extname(rel) !== ".dart") return false;
  if (/\.(g|freezed)\.dart$/.test(rel)) return false;
  if (/_test\.dart$/i.test(rel)) return false;
  if (/(^|[\\/])(test|tests|integration_test|test_driver|tool|tools|scripts|bin)[\\/]/i.test(rel)) return false;
  return true;
}

// Blank out comments and string contents. Length and newlines are kept,
// so line numbers and offsets stay correct.
function mask(text: string): string {
  let t = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  t = t.replace(/(?<!:)\/\/[^\n]*/g, (m) => " ".repeat(m.length));
  t = t.replace(/(["'])(?:\\.|(?!\1)[^\n\\])*\1/g, (m) => m[0] + " ".repeat(m.length - 2) + m[0]);
  return t;
}

function lineOf(text: string, idx: number): number {
  return text.slice(0, idx).split("\n").length;
}

function matchClose(text: string, openIdx: number, open: string, close: string): number {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// End of a single-statement loop body: the first ";" that is outside any brackets.
function statementEnd(text: string, from: number): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) return i; // ran past the enclosing block
      depth--;
    } else if (c === ";" && depth === 0) return i;
  }
  return -1;
}

// End of an expression-bodied closure ("async => ..."): the first "," or ";" at depth 0, or the closing bracket.
function expressionEnd(text: string, from: number): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) return i;
      depth--;
    } else if ((c === "," || c === ";") && depth === 0) return i;
  }
  return text.length;
}

// An await inside a nested async closure does not run as part of the loop, so that code is blanked out.
function blankNestedAsync(body: string): string {
  const chars = body.split("");
  const re = /\basync\s*\*?\s*(\{|=>)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    let start: number;
    let end: number;
    if (m[1] === "{") {
      start = m.index + m[0].length - 1;
      end = matchClose(body, start, "{", "}");
    } else {
      start = m.index + m[0].length;
      end = expressionEnd(body, start);
    }
    if (end === -1) end = body.length - 1;
    for (let k = start; k <= end && k < chars.length; k++) {
      if (chars[k] !== "\n") chars[k] = " ";
    }
  }
  return chars.join("");
}

// These cap the size of the result (a single document, a limit, or an aggregate).
const CAPS_RESULT = /\.(doc|document|limit|limitToLast|count)\s*\(/;
// where() filters, but does not cap the number of documents that come back.
const FILTERS = /\.where\s*\(/;
// Operators other than isEqualTo. A query that only uses isEqualTo returns few documents in practice.
const NON_EQUALITY = /\b(isNotEqualTo|isLessThan|isLessThanOrEqualTo|isGreaterThan|isGreaterThanOrEqualTo|whereNotIn|isNull)\b/;
// arrayContains and whereIn pick out a small slice. A query that has one of them is not reported. isEqualTo does not count here: a range filter next to it can still return many documents.
const SELECTIVE = /\b(arrayContains|arrayContainsAny|whereIn)\b/;

// Rules 1 and 2: reading a whole collection, or a filtered query with no limit.
function firestoreReads(masked: string, original: string): PerfFinding[] {
  const out: PerfFinding[] = [];
  const re = /\.collection\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked)) !== null) {
    const end = masked.indexOf(";", m.index);
    let seg = masked.slice(m.index, end === -1 ? undefined : end);
    // a realtime listener: only the part up to .snapshots( belongs to this query
    const snapAt = seg.search(/\.snapshots\s*\(/);
    const getAt = seg.search(/\.(?:get|getDocuments)\s*\(\s*\)/);
    if (snapAt !== -1 && (getAt === -1 || snapAt < getAt)) seg = seg.slice(0, snapAt);
    // a later .collection( in the same statement is handled by its own match
    if (seg.slice(1).search(/\.collection\s*\(/) !== -1) continue;
    if (snapAt === -1 && getAt === -1) continue;
    if (CAPS_RESULT.test(seg)) continue;
    // masking keeps offsets, so the real collection name is read from the original text
    const name = original.slice(m.index).match(/^\.collection\s*\(\s*['"]([^'"]+)['"]/)?.[1];
    // users/<uid>/<small per-user list>: bounded by design (tuned after reviewer feedback)
    if (name && /^(addresses|favou?rites|wishlist)$/i.test(name) && /\.collection\s*\(\s*['"]users['"]\s*\)\s*\.(?:doc|document)\s*\((?=(?:[^()]|\([^()]*\))*(?:\buid\b|currentUser))(?:[^()]|\([^()]*\))*\)\s*$/.test(original.slice(Math.max(0, m.index - 300), m.index))) continue;
    if (FILTERS.test(seg)) {
      if (!NON_EQUALITY.test(seg) || SELECTIVE.test(seg)) continue; // only isEqualTo filters: small result, not reported
      out.push({
        rule: "firestore-query-without-limit",
        severity: "info",
        line: lineOf(masked, m.index),
        message: "This query has where() but no limit(). where() filters documents but does not cap how many come back.",
        collection: name,
      });
    } else {
      out.push({
        rule: "firestore-unbounded-read",
        severity: "warning",
        line: lineOf(masked, m.index),
        message: "Reads a whole Firestore collection with no limit() or where(). Cost and load time grow with the collection size.",
        collection: name,
      });
    }
  }
  return out;
}

// True when the nearest query above the loop has a fixed small bound: limit(<number>) or documentId equality.
function loopSourceIsBounded(masked: string, loopIdx: number): boolean {
  const before = masked.slice(Math.max(0, loopIdx - 800), loopIdx);
  const at = before.lastIndexOf(".collection");
  if (at === -1) return false;
  const seg = before.slice(at);
  return /\.limit\s*\(\s*\d+\s*\)/.test(seg) || /documentId[\s\S]{0,40}isEqualTo/.test(seg);
}

// Rule 3: await inside a for loop
function loopAwaits(masked: string): PerfFinding[] {
  const out: PerfFinding[] = [];
  const seen = new Set<number>();
  const re = /\bfor\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked)) !== null) {
    if (/await\s*$/.test(masked.slice(Math.max(0, m.index - 8), m.index))) continue; // "await for" streams
    // "for" right after [ , or ( is a collection-for inside a list/set/map, not a statement loop
    const prev = masked.slice(0, m.index).trimEnd().slice(-1);
    if (prev === "[" || prev === "," || prev === "(") continue;
    const open = m.index + m[0].length - 1;
    const close = matchClose(masked, open, "(", ")");
    if (close === -1) continue;
    let i = close + 1;
    while (i < masked.length && /\s/.test(masked[i])) i++;
    const bodyEnd = masked[i] === "{" ? matchClose(masked, i, "{", "}") : statementEnd(masked, i);
    if (bodyEnd === -1) continue;
    if (loopSourceIsBounded(masked, m.index)) continue;
    // loop stepped by a chunk size (i += 400) that commits a batch: Firestore batch limit (tuned after seeing labels)
    const header = masked.slice(open, close + 1);
    const rawBody = masked.slice(i, bodyEnd);
    if (/\+=\s*(\d+|[A-Za-z_]\w*)/.test(header) && /\.commit\s*\(/.test(rawBody)) continue;
    // every await is a local notification plugin call (tuned after seeing labels)
    const awaits = [...rawBody.matchAll(/\bawait\s+([\w.]+)/g)].map((x) => x[1]);
    if (awaits.length > 0 && awaits.every((a) => /^_?plugin\.(zonedSchedule|cancel|show|createNotificationChannel)$/.test(a))) continue;
    const body = blankNestedAsync(masked.slice(i, bodyEnd));
    const exits = ["return", "break"].filter((k) => new RegExp("\\b" + k + "\\b").test(body));
    const rel = body.search(/\bawait\b/);
    if (rel === -1) continue;
    const key = i + rel;
    if (seen.has(key)) continue; // nested loops: report each await once
    seen.add(key);
    out.push({
      rule: "sequential-await-in-loop",
      severity: "info",
      line: lineOf(masked, m.index),
      message: "await inside a loop runs iterations one after another. If iterations are independent, consider Future.wait().",
      earlyExit: exits.length ? exits : undefined,
    });
  }
  return out;
}

// Rule 4: forEach with an async closure. forEach ignores the Future the closure returns,
// so the code after it runs before the work inside is finished, even with "await" in front.
function forEachAsync(masked: string): PerfFinding[] {
  const out: PerfFinding[] = [];
  const re = /\.forEach\s*\(\s*(?:\([^()]*\)|\w+)\s*async\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked)) !== null) {
    out.push({
      rule: "foreach-async-not-awaited",
      severity: "warning",
      line: lineOf(masked, m.index),
      message: "forEach does not wait for an async closure. The code after it runs before the work inside is done.",
    });
  }
  return out;
}
// A write on docs.first / docs[0] after a read with no where() and no limit(): the first document
// is arbitrary, not the one the code means. Written from one example (collections cart_provider.dart),
// precision unmeasured.
function firstDocWrite(masked: string): PerfFinding[] {
  const out: PerfFinding[] = [];
  const re = /\.docs\s*(?:\.first|\[\s*0\s*\])\s*\.reference\s*\.(?:update|delete|set)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked)) !== null) {
    const before = masked.slice(Math.max(0, m.index - 800), m.index);
    const at = before.lastIndexOf(".collection");
    if (at === -1) continue;
    const seg = before.slice(at);
    if (/\.where\s*\(/.test(seg) || /\.limit\s*\(/.test(seg)) continue;
    out.push({
      rule: "first-doc-write-unfiltered",
      severity: "warning",
      line: lineOf(masked, m.index),
      message: "Writes to docs.first of a read that has no where() or limit(). The first document may not be the one meant.",
    });
  }
  return out;
}
// A write on a collection/doc chain whose Future is dropped: no await, return, assignment, "=>", unawaited() or .then/.catchError.
// Written from FlutterSocial, fluttergram and 6 samples, precision unmeasured.
function unawaitedWrites(masked: string): PerfFinding[] {
  const out: PerfFinding[] = [];
  const re = /\.(?:setData|updateData|set|update|delete|add)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked)) !== null) {
    let s = m.index;
    while (s > 0 && !";{}".includes(masked[s - 1])) s--;
    const head = masked.slice(s, m.index);
    if (!/\.(?:collection|doc|document)\s*\(/.test(head)) continue;
    const trimmed = head.trim();
    if (/^(?:await|return|unawaited|final|var|const)\b/.test(trimmed) || /^[\w.\[\]]+\s*=[^=]/.test(trimmed) || /^[\w<>,?\s.\[\]]+\s\w+\s*=[^=]/.test(trimmed) || /\bawait\b/.test(trimmed) || trimmed.includes("=>")) continue;
    const open = m.index + m[0].length - 1;
    const close = matchClose(masked, open, "(", ")");
    if (close === -1) continue;
    if (/^\s*\.\s*(?:then|catchError|whenComplete|timeout)\b/.test(masked.slice(close + 1))) continue;
    if (!/^\s*;/.test(masked.slice(close + 1))) continue;
    out.push({
      rule: "unawaited-write",
      severity: "info",
      line: lineOf(masked, s + (head.length - head.trimStart().length)),
      message: "A Firestore write whose Future is not awaited or handled. A failed write is not noticed.",
    });
  }
  return out;
}
// A collection kept in a variable in the same file (final ref = db.collection('x');) and then read whole through that variable.
// Cross-file variables are not followed. Written from FlutterSocial, fluttergram and productapp gaps, precision unmeasured.
function variableReads(masked: string, original: string): PerfFinding[] {
  const out: PerfFinding[] = [];
  const defs = new Map<string, { name?: string; count: number }>();
  const defRe = /\b(?:final|var|const)\s+(?:[\w<>?]+\s+)?(\w+)\s*=\s*(?!await\b)[^;=]*?\.collection\s*\((?:[^()]|\([^()]*\))*\)\s*;/g;
  let d: RegExpExecArray | null;
  while ((d = defRe.exec(masked)) !== null) {
    const nameAt = original.slice(d.index, d.index + d[0].length).match(/\.collection\s*\(\s*['"]([^'"]+)['"]/)?.[1];
    const cur = defs.get(d[1]);
    defs.set(d[1], { name: nameAt, count: (cur?.count ?? 0) + 1 });
  }
  for (const [v, info] of defs) {
    if (info.count !== 1) continue;
    const useRe = new RegExp("\\b" + v + "\\s*\\.\\s*(get|getDocuments|snapshots)\\s*\\(", "g");
    let u: RegExpExecArray | null;
    while ((u = useRe.exec(masked)) !== null) {
      out.push({
        rule: "firestore-unbounded-read",
        severity: "warning",
        line: lineOf(masked, u.index),
        message: "Reads a whole Firestore collection with no limit() or where(). Cost and load time grow with the collection size.",
        collection: info.name,
      });
    }
  }
  return out;
}
// Collections kept in a variable at the top of a file or in a static field (final usersRef = ...collection('users');).
// A name that is defined for two different collections is dropped. Cross-file lookup, written from FlutterSocial,
// fluttergram and productapp gaps, precision unmeasured.
const COLLECTION_DEF = /\b(?:final|var|const)\s+(?:[\w<>?]+\s+)?(\w+)\s*=\s*(?!await\b)[^;=]*?\.collection\s*\((?:[^()]|\([^()]*\))*\)\s*;/g;
export function collectionVariables(texts: string[]): Map<string, string> {
  const seen = new Map<string, string | null>();
  for (const t of texts) {
    const masked = mask(t);
    const re = new RegExp(COLLECTION_DEF.source, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(masked)) !== null) {
      const lineStart = masked.lastIndexOf("\n", m.index) + 1;
      const prefix = masked.slice(lineStart, m.index);
      if (prefix !== "" && !/^\s*static\s+(?:late\s+)?$/.test(prefix)) continue;
      const name = t.slice(m.index, m.index + m[0].length).match(/\.collection\s*\(\s*['"]([^'"]+)['"]/)?.[1] ?? null;
      const prev = seen.get(m[1]);
      if (prev === undefined) seen.set(m[1], name);
      else if (prev !== name) seen.set(m[1], null);
    }
  }
  const out = new Map<string, string>();
  for (const [k, v] of seen) if (v) out.set(k, v);
  return out;
}
export function projectCollectionVariables(files: string[], readText: (f: string) => string, dir: string): Map<string, string> {
  return collectionVariables(files.filter((f) => shouldCheckPerf(f, dir)).map((f) => readText(f)));
}
// Replaces a known variable with its collection, so the normal read checks apply. Same length of lines, no newline added.
function applyKnown(text: string, known?: Map<string, string>): string {
  if (!known || known.size === 0) return text;
  const masked = mask(text);
  const edits: { at: number; len: number; repl: string }[] = [];
  for (const [name, coll] of known) {
    if (new RegExp("\\b" + name + "\\s*=[^=]").test(masked)) continue; // assigned in this file: not guessed
    const re = new RegExp("(?<![\\w.$])" + name + "(?=\\s*\\.)", "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(masked)) !== null) edits.push({ at: m.index, len: name.length, repl: "X.collection('" + coll + "')" });
  }
  edits.sort((a, b) => b.at - a.at);
  let out = text;
  for (const e of edits) out = out.slice(0, e.at) + e.repl + out.slice(e.at + e.len);
  return out;
}
export function findPerfInText(origText: string, known?: Map<string, string>): PerfFinding[] {
  const text = applyKnown(origText, known);
  const masked = mask(text);
  const lines = origText.split(/\r?\n/);
  const found = [...firestoreReads(masked, text), ...loopAwaits(masked), ...forEachAsync(masked), ...firstDocWrite(masked), ...unawaitedWrites(masked), ...variableReads(masked, text)].sort((a, b) => a.line - b.line);
  for (const f of found) f.anchorText = (lines[f.line - 1] ?? "").replace(/\s+/g, " ").trim();
  return found;
}

export function registerPerf(
  program: Command,
  walk: (dir: string) => string[],
  readText: (file: string) => string,
): void {
  program
    .command("perf <dir>")
    .option("--json", "print findings as JSON")
    .action((dir: string, opts: { json?: boolean }) => {
      const all: { file: string; f: PerfFinding }[] = [];
      const known = projectCollectionVariables(walk(dir), readText, dir);
      for (const file of walk(dir)) {
        if (!shouldCheckPerf(file, dir)) continue;
        for (const f of findPerfInText(readText(file), known)) all.push({ file, f });
      }

      if (opts.json) {
        console.log(JSON.stringify(
          all.map(({ file, f }) => ({ file: path.relative(dir, file).replace(/\\/g, "/"), ...f })),
          null,
          2,
        ));
        return;
      }

      const rel = (p: string) => path.relative(dir, p);
      const reads = all.filter((x) => x.f.rule === "firestore-unbounded-read");
      const queries = all.filter((x) => x.f.rule === "firestore-query-without-limit");
      const loops = all.filter((x) => x.f.rule === "sequential-await-in-loop");
      console.log(
        `${all.length} performance finding(s): ${reads.length} full-collection read(s), ` +
          `${queries.length} query without limit, ${loops.length} await-in-loop`,
      );

      const group = (items: typeof all): Map<string, { file: string; line: number }[]> => {
        const byCol = new Map<string, { file: string; line: number }[]>();
        for (const { file, f } of items) {
          const key = f.collection ?? "(unknown collection)";
          const list = byCol.get(key) ?? [];
          list.push({ file, line: f.line });
          byCol.set(key, list);
        }
        return byCol;
      };

      const readGroups = group(reads);
      if (readGroups.size) {
        console.log("\nFull-collection reads (cost and load time grow with collection size):");
        for (const [col, spots] of readGroups) {
          console.log(`  '${col}' is read in full in ${spots.length} place(s):`);
          spots.forEach((s) => console.log(`    ${rel(s.file)}:${s.line}`));
          if (spots.length > 1) {
            console.log("    Tip: read it once and cache it (or filter/limit on the server side).");
          }
        }
      }
      const queryGroups = group(queries);
      if (queryGroups.size) {
        console.log("\nQueries with where() but no limit() (fine if few documents can match):");
        for (const [col, spots] of queryGroups) {
          console.log(`  '${col}' in ${spots.length} place(s):`);
          spots.forEach((s) => console.log(`    ${rel(s.file)}:${s.line}`));
        }
      }
      if (loops.length) {
        console.log("\nawait inside loops (independent iterations could run with Future.wait):");
        loops.slice(0, 20).forEach(({ file, f }) => console.log(`  ${rel(file)}:${f.line}`));
        if (loops.length > 20) console.log(`  ...and ${loops.length - 20} more`);
      }
    });
}