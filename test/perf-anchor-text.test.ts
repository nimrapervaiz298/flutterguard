import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

test("each perf finding carries the normalized text of its own line", () => {
  const src =
    "Future<void> a(db, ids) async {\n" +
    "  for (final   x in ids) {\n" +
    "    await db.collection('items').doc(x).get();\n" +
    "  }\n" +
    "}\n";
  const f: any[] = findPerfInText(src);
  assert.equal(f.length, 1);
  assert.equal(f[0].anchorText, "for (final x in ids) {");
});