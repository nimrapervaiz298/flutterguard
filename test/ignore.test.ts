import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildReport } from "../src/report";

const read = (name: string) => "  await FirebaseFirestore.instance\n      .collection('" + name + "')\n      .get();\n";
const count = (body: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), "Future<void> f() async {\n" + body + "}\n");
  const deps = { findSecrets: () => [], findBloat: () => [], runAnalyze: () => { throw new Error("not used"); }, tierOf: () => "style" };
  const n = buildReport(dir, deps, { analyze: false }).diagnostics.filter((d) => d.rule === "perf/firestore-unbounded-read").length;
  fs.rmSync(dir, { recursive: true, force: true });
  return n;
};
const mark = "  // flutterguard-ignore: perf/firestore-unbounded-read\n";

test("a comment above the statement hides that rule", () => {
  assert.equal(count(mark + read("products")), 0);
});

test("a comment for another rule hides nothing", () => {
  assert.equal(count("  // flutterguard-ignore: perf/unawaited-write\n" + read("products")), 1);
});

test("the comment does not reach the next statement", () => {
  assert.equal(count(mark + read("products") + read("orders")), 1);
});

test("the text report says how many findings were ignored", async () => {
  const { execFileSync } = await import("node:child_process");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), "Future<void> f() async {\n" + mark + read("products") + "}\n");
  const out = execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze"], { encoding: "utf8" });
  assert.match(out, /Ignored by flutterguard-ignore comments: 1/);
  fs.rmSync(dir, { recursive: true, force: true });
});
