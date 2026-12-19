import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const rules = (body: string): string[] =>
  (findPerfInText("Future<void> f(db) async {\n" + body + "\n}\n") as any[]).map((x) => x.rule);

test("a typed variable assigned from an awaited write is not reported", () => {
  assert.deepEqual(rules("  DocumentReference ref = await db.collection('a').add({});"), []);
});

test("an await later in the statement is not reported", () => {
  assert.deepEqual(rules("  var x = (await db.collection('a').add({})).id;"), []);
});

test("a typed variable assigned from a dropped write is not reported either (the Future is kept)", () => {
  assert.deepEqual(rules("  Future<void> r = db.collection('a').doc(i).set({});"), []);
});