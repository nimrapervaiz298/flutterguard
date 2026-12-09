import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const seq = (src: string): any[] => findPerfInText(src).filter((f) => f.rule === "sequential-await-in-loop");

test("redirect chain: finding stays, marked with break", () => {
  const src =
    "Future<void> f(c, link) async {\n  var url = link;\n  for (var i = 0; i < 6; i++) {\n    final r = await c.get(url);\n    if (!r.isRedirect) break;\n    url = url.resolve(r.location);\n  }\n}\n";
  const f = seq(src);
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].earlyExit, ["break"]);
});

test("retry until unique: finding stays, marked with return", () => {
  const src =
    "Future<String> f(db) async {\n  for (var a = 0; a < 5; a++) {\n    final ok = await db.try(a);\n    if (ok) return 'x';\n  }\n  throw StateError('no');\n}\n";
  const f = seq(src);
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].earlyExit, ["return"]);
});

test("model fallback: finding stays, marked with return (the catch continue is not a marker)", () => {
  const src =
    "Future<String> f(models) async {\n  for (var i = 0; i < models.length; i++) {\n    try {\n      return await call(models[i]);\n    } catch (e) {\n      continue;\n    }\n  }\n  throw StateError('no');\n}\n";
  const f = seq(src);
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].earlyExit, ["return"]);
});

test("independent loop without early exit is not marked", () => {
  const src =
    "Future<void> f(db, ids) async {\n  for (final id in ids) {\n    await db.collection('items').doc(id).get();\n  }\n}\n";
  const f = seq(src);
  assert.equal(f.length, 1);
  assert.equal(f[0].earlyExit, undefined);
});

test("filter-only continue is not marked as an early exit", () => {
  const src =
    "Future<void> f(db, ids) async {\n  for (final id in ids) {\n    if (id == await owner()) continue;\n    await db.collection('items').doc(id).get();\n  }\n}\n";
  const f = seq(src);
  assert.equal(f.length, 1);
  assert.equal(f[0].earlyExit, undefined);
});

test("break next to a filter continue is still marked, with break only", () => {
  const src =
    "Future<void> f(c, ids) async {\n  for (final id in ids) {\n    if (id == '') continue;\n    final r = await c.get(id);\n    if (r.done) break;\n  }\n}\n";
  const f = seq(src);
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].earlyExit, ["break"]);
});