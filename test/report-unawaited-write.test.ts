import test from "node:test";
import assert from "node:assert/strict";
import { fromPerf } from "../src/report";
import { findPerfInText } from "../src/perf";

const f = (line: number, anchorText: string) =>
  ({ rule: "unawaited-write", severity: "info", line, message: "x", anchorText }) as any;

test("unawaited-write becomes perf/unawaited-write, a low-confidence reliability hint", () => {
  const d = fromPerf(f(10, "db.collection('a').doc(i).update({});"), "/p/lib/a.dart", "/p");
  assert.equal(d.rule, "perf/unawaited-write");
  assert.equal(d.category, "reliability");
  assert.equal(d.severity, "low");
  assert.equal(d.confidence, "low");
});

test("unawaited-write id keeps when the line moves, changes with the line text", () => {
  const a = fromPerf(f(10, "db.collection('a').doc(i).update({});"), "/p/lib/a.dart", "/p");
  const a2 = fromPerf(f(99, "db.collection('a').doc(i).update({});"), "/p/lib/a.dart", "/p");
  const b = fromPerf(f(10, "db.collection('b').doc(i).update({});"), "/p/lib/a.dart", "/p");
  assert.equal(a.id, a2.id);
  assert.notEqual(a.id, b.id);
});

test("findPerfInText sets anchorText on an unawaited write", () => {
  const src = "void f(db) {\n  db.collection('a').doc(i).update({});\n}\n";
  const found: any[] = findPerfInText(src);
  assert.equal(found.length, 1);
  assert.equal(found[0].anchorText, "db.collection('a').doc(i).update({});");
});