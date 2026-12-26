import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildReport } from "../src/report.js";

test("report includes client-side secret use", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "pay.dart"), 'final h = {"Authorization": "Bearer $secretKey"};\n');
  const deps = {
    findSecrets: () => [],
    findBloat: () => [],
    runAnalyze: () => { throw new Error("not used"); },
    tierOf: () => "style",
  };
  const found = buildReport(dir, deps, { analyze: false }).diagnostics.filter((d) => d.rule === "secrets/client-side-secret");
  assert.equal(found.length, 1);
  assert.equal(found[0].severity, "medium");
  assert.equal(found[0].location?.line, 1);
  fs.rmSync(dir, { recursive: true, force: true });
});