import test from "node:test";
import assert from "node:assert/strict";
import { compare, evaluate } from "../src/accuracy";
import type { ProjectEntry, ProjectInput } from "../src/accuracy";
import type { DiagLike, LabelEntry, LabelFile } from "../src/bench";

const entry = (name: string): ProjectEntry => ({ name, dir: name, labels: `${name}.json`, tuned: false });
const d = (id: string, rule: string, file: string, line: number): DiagLike => ({ id, rule, location: { file, line } });
const lab = (id: string, rule: string, file: string, line: number, verdict: LabelEntry["verdict"]): LabelEntry => ({
  id, rule, file, line, verdict, note: "",
});
const input = (diagnostics: DiagLike[], labels: LabelEntry[]): ProjectInput => ({
  entry: entry("p"),
  diagnostics,
  labels: { project: "p", labels } as LabelFile,
});

test("a label whose id now sits on another file is reported as moved, not counted, and fails compare", () => {
  const ev: any = evaluate([input([d("1", "perf/x", "lib/b.dart", 5)], [lab("1", "perf/x", "lib/a.dart", 5, "true")])], []);
  assert.equal(ev.moved.length, 1);
  assert.match(ev.moved[0], /lib\/a\.dart/);
  assert.equal(ev.rules.find((r: any) => r.rule === "perf/x")?.all.tp ?? 0, 0);
  assert.ok(compare(ev, null).regressions.some((s) => /different finding/i.test(s)));
});

test("a label whose id now sits on another rule is reported as moved", () => {
  const ev: any = evaluate([input([d("1", "perf/y", "lib/a.dart", 5)], [lab("1", "perf/x", "lib/a.dart", 5, "false")])], []);
  assert.equal(ev.moved.length, 1);
});

test("a label that only differs in line is a warning: still counted, not a regression", () => {
  const ev: any = evaluate([input([d("1", "perf/x", "lib/a.dart", 9)], [lab("1", "perf/x", "lib/a.dart", 5, "true")])], []);
  assert.equal(ev.moved.length, 0);
  assert.equal(ev.lineShifted.length, 1);
  assert.equal(ev.rules.find((r: any) => r.rule === "perf/x")?.all.tp, 1);
  assert.equal(compare(ev, null).regressions.length, 0);
});