// A read under .doc(<user>).collection(...) is usually one user's own small list.
export function isUserSubcollectionRead(source: string, line: number): boolean {
  const lines = source.split(/\r?\n/);
  let a = line - 1;
  while (a > 0 && !/[;{}]\s*$/.test(lines[a - 1])) a--;
  let b = line - 1;
  while (b < lines.length - 1 && !/[;{]\s*$/.test(lines[b])) b++;
  const stmt = lines.slice(a, b + 1).map((s) => s.trim()).join("");
  return /\.(doc|document)\(.*\)\.collection\(/.test(stmt) && /uid|userid|currentuser|user\??\.id|email/i.test(stmt);
}
