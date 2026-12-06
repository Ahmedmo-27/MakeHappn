import assert from "node:assert/strict";
import test from "node:test";
import { readableTaskTitle } from "./task-ui";

test("readableTaskTitle replaces stage keys with plain words and leaves other titles alone", () => {
  assert.equal(readableTaskTitle("Documentation · 07_design_development_refinement"), "Documentation · Design development refinement");
  assert.equal(readableTaskTitle("Documentation · 01_lead_inquiry"), "Documentation · Lead inquiry");
  assert.equal(readableTaskTitle("Produce fabrication drawings"), "Produce fabrication drawings");
  assert.equal(readableTaskTitle("Order 12 chairs"), "Order 12 chairs");
});
