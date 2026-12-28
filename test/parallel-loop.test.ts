import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildReport } from "../src/report";

const count = (body: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  const src = "Future<void> f(List ids) async {\n  for (var i = 0; i < ids.length; i += 3) {\n" + body + "\n  }\n}\n";
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), src);
  const deps = { findSecrets: () => [], findBloat: () => [], runAnalyze: () => { throw new Error("not used"); }, tierOf: () => "style" };
  const n = buildReport(dir, deps, { analyze: false }).diagnostics.filter((d) => d.rule === "perf/sequential-await-in-loop").length;
  fs.rmSync(dir, { recursive: true, force: true });
  return n;
};

test("a loop that only awaits Future.wait is not reported", () => {
  assert.equal(count("    await Future.wait(ids.skip(i).take(3).map((id) => load(id)));"), 0);
});

test("a second await in the same loop keeps the finding", () => {
  assert.equal(count("    await Future.wait(ids.skip(i).take(3).map((id) => load(id)));\n    await save(i);"), 1);
});

test("awaits inside the Future.wait closure do not count", () => {
  assert.equal(count("    await Future.wait(ids.map((id) async {\n      final x = await load(id);\n      await save(x);\n    }));"), 0);
});
