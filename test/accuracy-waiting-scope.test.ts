import test from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../src/accuracy";
import type { ProjectEntry, ProjectInput } from "../src/accuracy";
import type { DiagLike, LabelEntry, LabelFile } from "../src/bench";

const entry = (name: string): ProjectEntry => ({ name, dir: name, labels: `${name}.json`, tuned: false });
const d = (id: string, rule: string, line: number): DiagLike => ({ id, rule, location: { file: "lib/a.dart", line } });
const lab = (id: string, rule: string, line: number, verdict: LabelEntry["verdict"]): LabelEntry => ({
  id, rule, file: "lib/a.dart", line, verdict, note: "",
});
const input = (name: string, diagnostics: DiagLike[], labels: LabelEntry[]): ProjectInput => ({
  entry: entry(name),
  diagnostics,
  labels: { project: name, labels } as LabelFile,
});

test("waiting counts only projects where the rule already has a decided label", () => {
  const ev = evaluate(
    [
      input("A", [d("a1", "bloat/x", 1), d("a2", "bloat/x", 2)], [lab("a1", "bloat/x", 1, "true")]),
      input("B", [d("b1", "bloat/x", 1), d("b2", "bloat/x", 2), d("b3", "bloat/x", 3)], []),
    ],
    [],
  );
  assert.equal(ev.unlabeled.length, 1);
  assert.equal(ev.unlabeled[0].project, "A");
});

test("a project with no label for the rule is not waiting, but the rule still counts as measured", () => {
  const ev = evaluate(
    [
      input("A", [d("a1", "bloat/x", 1)], [lab("a1", "bloat/x", 1, "false")]),
      input("B", [d("b1", "bloat/x", 1)], []),
    ],
    [],
  );
  assert.equal(ev.unlabeled.length, 0);
  assert.ok(!ev.unmeasured.includes("bloat/x"));
});