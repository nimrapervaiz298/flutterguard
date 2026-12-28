// True when the only awaits in the loop body are "await Future.wait(...)" calls (and what runs inside them).
export function onlyAwaitsFutureWait(source: string, line: number): boolean {
  const text = source.split(/\r?\n/).slice(line - 1).filter((l) => !l.trim().startsWith("//")).join("\n");
  if (!/\b(for|while)\b/.test(text.split("\n")[0] ?? "")) return false;
  const close = (s: string, from: number, open: string, end: string) => {
    let depth = 0;
    for (let i = from; i < s.length; i++) {
      if (s[i] === open) depth++;
      else if (s[i] === end && --depth === 0) return i;
    }
    return -1;
  };
  const headerEnd = close(text, text.indexOf("("), "(", ")");
  if (headerEnd < 0) return false;
  const start = headerEnd + 1 + text.slice(headerEnd + 1).search(/\S/);
  if (text[start] !== "{") return false;
  const bodyEnd = close(text, start, "{", "}");
  if (bodyEnd < 0) return false;
  let body = text.slice(start, bodyEnd);
  let found = false;
  for (let m = /\bawait\s+Future\.wait\b/.exec(body); m; m = /\bawait\s+Future\.wait\b/.exec(body)) {
    const shut = close(body, body.indexOf("(", m.index), "(", ")");
    if (shut < 0) return false;
    body = body.slice(0, m.index) + body.slice(shut + 1);
    found = true;
  }
  return found && !/\bawait\b/.test(body);
}
