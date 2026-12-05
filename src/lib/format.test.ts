import assert from "node:assert/strict";
import test from "node:test";
import { dueLabel, initialsOf } from "./format";

test("dueLabel turns deadlines into plain urgency wording", () => {
  const now = new Date("2026-12-02T15:30:00+02:00");
  assert.deepEqual(dueLabel("2026-11-30", now), { text: "Overdue 2d", tone: "danger" });
  assert.deepEqual(dueLabel("2026-12-02", now), { text: "Due today", tone: "warn" });
  assert.deepEqual(dueLabel("2026-12-03", now), { text: "Due tomorrow", tone: "warn" });
  assert.deepEqual(dueLabel("2026-12-05", now), { text: "Due in 3 days", tone: "warn" });
  assert.deepEqual(dueLabel("2026-12-08", now), { text: "Due in 6 days", tone: "info" });
  assert.deepEqual(dueLabel("2026-12-20", now), { text: "20 Dec 2026", tone: "muted" });
  assert.deepEqual(dueLabel(null, now), { text: "No deadline", tone: "muted" });
});

test("initialsOf handles single names, extra spaces and missing names", () => {
  assert.equal(initialsOf("Sara Dawoud"), "SD");
  assert.equal(initialsOf("  Mariam  "), "M");
  assert.equal(initialsOf("Mai Ali Hassan"), "MH");
  assert.equal(initialsOf(null), "?");
});
