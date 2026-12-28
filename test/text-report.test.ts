import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("text report shows the message and the fix under each finding", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), "Future<void> f() async {\n  await FirebaseFirestore.instance.collection('products').get();\n}\n");
  const out = execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze"], { encoding: "utf8" });
  assert.match(out, /Reads a whole Firestore collection/);
  assert.match(out, /Fix: Add limit\(\)/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("text report says how many findings are not listed", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), "Future<void> f(String uid) async {\n  await FirebaseFirestore.instance.collection('users').doc(uid).collection('cart').get();\n}\n");
  const out = execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze"], { encoding: "utf8" });
  assert.match(out, /1 low\/info finding\(s\) not listed; use --json/);
  fs.rmSync(dir, { recursive: true, force: true });
});
