export interface ClientSecretHit {
  line: number;
  kind: "bearer" | "signing";
  text: string;
}

// "Bearer $secretKey" or "Bearer ${...secret...}"
const BEARER = /Bearer\s+\$(\{[^}]*secret[^}]*\}|\w*secret\w*)/i;
const HASH_CALL = /\b(sha(1|224|256|384|512)|md5)\s*\.\s*convert\s*\(|\bHmac\s*\(/;
const SECRET_NAME = /(salt|secret)_?key/i;

export function findClientSecretUse(source: string): ClientSecretHit[] {
  const hits: ClientSecretHit[] = [];
  source.split(/\r?\n/).forEach((raw, i) => {
    const text = raw.trim();
    if (text.startsWith("//")) return;
    if (BEARER.test(text)) hits.push({ line: i + 1, kind: "bearer", text });
    else if (HASH_CALL.test(text) && SECRET_NAME.test(text)) hits.push({ line: i + 1, kind: "signing", text });
  });
  return hits;
}