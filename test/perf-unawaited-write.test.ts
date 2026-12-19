import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const wrap = (body: string): string => "void f(db) {\n" + body + "\n}\n";
const rules = (src: string): string[] => (findPerfInText(src) as any[]).map((x) => x.rule);

test("a bare write on a collection/doc chain is reported with its line", () => {
  const f: any[] = findPerfInText(wrap("  db.collection('ideas').doc(id).update({'status': s});"));
  assert.equal(f.length, 1);
  assert.equal(f[0].rule, "unawaited-write");
  assert.equal(f[0].line, 2);
});

test("old API chain starting from a global ref is reported", () => {
  const src = wrap("  followersRef\n      .document(pid)\n      .collection('userFollowers')\n      .document(uid)\n      .setData({});");
  assert.deepEqual(rules(src), ["unawaited-write"]);
});

test("a write inside a callback block is reported", () => {
  const src = "void f(db) {\n  w(onSelected: (s) {\n    db.collection('a').doc(i).update({'x': s});\n  });\n}\n";
  assert.deepEqual(rules(src), ["unawaited-write"]);
});

test("await is not reported", () => {
  assert.deepEqual(rules(wrap("  await db.collection('a').doc(i).set({});")), []);
});

test("return is not reported", () => {
  assert.deepEqual(rules(wrap("  return db.collection('a').add({});")), []);
});

test("an expression-bodied function that returns the Future is not reported", () => {
  const src = "Future<void> u(db) =>\n    db.collection('a').doc('b').update({});\n";
  assert.deepEqual(rules(src), []);
});

test("an assigned Future is not reported", () => {
  assert.deepEqual(rules(wrap("  final r = db.collection('a').add({});")), []);
});

test(".then and .catchError handlers are not reported", () => {
  assert.deepEqual(rules(wrap("  db.collection('a').doc(i).set({}).then((_) {});")), []);
  assert.deepEqual(rules(wrap("  db.collection('a').doc(i).set({}).catchError((e) {});")), []);
});

test("unawaited(...) is not reported", () => {
  assert.deepEqual(rules(wrap("  unawaited(db.collection('a').doc(i).set({}));")), []);
});

test("batch.set on a plain reference is not reported", () => {
  assert.deepEqual(rules(wrap("  batch.set(ref, {});")), []);
});

test("a commented-out write is not reported", () => {
  assert.deepEqual(rules(wrap("  // db.collection('a').doc(i).set({});")), []);
});

test("a read on the same chain is not reported as a write", () => {
  assert.deepEqual(rules(wrap("  var s = db.collection('a').doc(i).get();")).filter((r) => r === "unawaited-write"), []);
});