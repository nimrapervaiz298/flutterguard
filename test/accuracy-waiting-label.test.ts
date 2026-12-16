import test from "node:test";
import assert from "node:assert/strict";
import { toMarkdown } from "../src/accuracy";
import type { Evaluation } from "../src/accuracy";

const empty = (): Evaluation => ({
  rules: [],
  lostTrue: [],
  resolvedFalse: 0,
  moved: [],
  lineShifted: [],
  unlabeled: [],
  unmeasured: [],
  known: { total: 0, detected: 0, missed: [], gaps: [] },
});

test("the waiting line says it counts medium and higher only", () => {
  const md = toMarkdown(empty(), []);
  assert.match(md, /Findings still waiting for a label \(medium\+ only\): 0/);
});

test("the waiting line shows the real count", () => {
  const ev = empty();
  ev.unlabeled = [{ project: "p", rule: "bloat/x", file: "f", line: 1 }];
  assert.match(toMarkdown(ev, []), /\(medium\+ only\): 1/);
});