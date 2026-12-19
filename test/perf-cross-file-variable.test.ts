import test from "node:test";
import assert from "node:assert/strict";
import * as perf from "../src/perf";

const find = (src: string, known?: Map<string, string>): any[] => (perf as any).findPerfInText(src, known);
const wrap = (body: string): string => "Future<void> f(db) async {\n" + body + "\n}\n";
const KNOWN = new Map([["usersRef", "users"], ["postsRef", "posts"]]);

test("a variable defined in another file: range filter with no limit is a query-without-limit hint", () => {
  const f = find(wrap("  var u = usersRef.where('displayName', isGreaterThanOrEqualTo: q).getDocuments();"), KNOWN);
  assert.equal(f.length, 1);
  assert.equal(f[0].rule, "firestore-query-without-limit");
  assert.equal(f[0].collection, "users");
  assert.equal(f[0].line, 2);
});

test("a limit on a known variable is not reported", () => {
  assert.deepEqual(find(wrap("  var u = await usersRef.limit(10).get();"), KNOWN).map((x) => x.rule), []);
});

test("a whole read of a known variable is an unbounded read", () => {
  const f = find(wrap("  final s = await postsRef.get();"), KNOWN);
  assert.deepEqual(f.map((x) => x.rule), ["firestore-unbounded-read"]);
  assert.equal(f[0].collection, "posts");
});

test("a single document of a known variable is not reported", () => {
  assert.deepEqual(find(wrap("  final d = await usersRef.document(id).get();"), KNOWN).map((x) => x.rule), []);
});

test("a variable defined in the same file keeps its own collection, the map is ignored", () => {
  const f = find(wrap("  final usersRef = db.collection('other');\n  final s = await usersRef.get();"), KNOWN);
  assert.equal(f.length, 1);
  assert.equal(f[0].collection, "other");
});

test("collectionVariables maps names defined once in the project", () => {
  const m: Map<string, string> = (perf as any).collectionVariables([
    "final usersRef = Firestore.instance.collection('users');",
    "final postsRef = Firestore.instance.collection('posts');",
  ]);
  assert.equal(m.get("usersRef"), "users");
  assert.equal(m.size, 2);
});

test("collectionVariables drops a name defined for two different collections", () => {
  const m: Map<string, string> = (perf as any).collectionVariables([
    "final ref = db.collection('a');",
    "final ref = db.collection('b');",
    "final ok = db.collection('c');",
  ]);
  assert.equal(m.has("ref"), false);
  assert.equal(m.get("ok"), "c");
});