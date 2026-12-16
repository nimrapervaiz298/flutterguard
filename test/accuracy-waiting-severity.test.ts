import test from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../src/accuracy";
import type { ProjectEntry, ProjectInput } from "../src/accuracy";
import type { DiagLike, LabelEntry, LabelFile } from "../src/bench";

const RULE = "bloat/x";
const entry = (name: string): ProjectEntry => ({ name, dir: name, labels: `${name}.json`, tuned: false });
const d = (id: string, line: number, severity?: string): DiagLike =>
  ({ id, rule: RULE, severity, location: { file: "lib/a.dart", line } }) as any;
const lab = (id: string, line: number, verdict: LabelEntry["verdict"]): LabelEntry => ({
  id, rule: RULE, file: "lib/a.dart", line, verdict, note: "",
});
const input = (diagnostics: DiagLike[], labels: LabelEntry[]): ProjectInput => ({
  entry: entry("A"),
  diagnostics,
  labels: { project: "A", labels } as LabelFile,
});

// every case has one decided label (a0) so the rule counts as labelled in project A
const anchor = d("a0", 1, "medium");
const anchorLabel = lab("a0", 1, "true");

test("unlabeled medium and high findings are waiting", () => {
  const ev = evaluate([input([anchor, d("m", 2, "medium"), d("h", 3, "high")], [anchorLabel])], []);
  assert.equal(ev.unlabeled.length, 2);
});

test("unlabeled low and info findings are not waiting", () => {
  const ev = evaluate([input([anchor, d("l", 2, "low"), d("i", 3, "info")], [anchorLabel])], []);
  assert.equal(ev.unlabeled.length, 0);
});

test("a labelled low finding still counts in the precision tally", () => {
  const ev = evaluate([input([anchor, d("l", 2, "low")], [anchorLabel, lab("l", 2, "false")])], []);
  assert.equal(ev.unlabeled.length, 0);
  const r = ev.rules.find((x) => x.rule === RULE)!;
  assert.equal(r.all.tp, 1);
  assert.equal(r.all.fp, 1);
});

test("a finding with no severity field is still waiting (old inputs keep working)", () => {
  const ev = evaluate([input([anchor, d("n", 2, undefined)], [anchorLabel])], []);
  assert.equal(ev.unlabeled.length, 1);
});