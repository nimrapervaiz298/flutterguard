import test from "node:test";
import assert from "node:assert/strict";
import { fromPerf } from "../src/report";

test("first-doc-write-unfiltered is its own rule, a hint, and not described as a loop", () => {
  const d = fromPerf({ rule: "first-doc-write-unfiltered", severity: "warning", line: 170, message: "x" } as any, "/p/lib/a.dart", "/p");
  assert.equal(d.rule, "perf/first-doc-write-unfiltered");
  assert.equal(d.confidence, "low");
  assert.ok(!/loop/i.test(d.message));
});