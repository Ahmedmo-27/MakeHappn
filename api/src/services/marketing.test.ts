import assert from "node:assert/strict";
import test from "node:test";
import mongoose, { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { marketingNeedsAttention, marketingReviewDue, type MarketingContentInput } from "@/lib/domain";
import type { SessionUser } from "@/lib/permissions";
import { MarketingContent, MarketingWorkspace } from "@/models/Marketing";
import { Project } from "@/models/Project";
import {
  createIndependentMarketing,
  getMarketingWorkspace,
  marketingOverview,
  reviewMarketingContent,
  saveMarketingContent,
  saveMarketingPlan,
  startMarketingProject,
} from "@/services/marketing";

test("marketing review deadline skips Friday and Saturday and flags only pending reviews", () => {
  const due = marketingReviewDue("2026-11-26T10:00:00.000Z");
  assert.equal(due.toISOString(), "2026-11-29T10:00:00.000Z");
  assert.equal(marketingReviewDue("2026-11-27T10:00:00.000Z").toISOString(), due.toISOString());
  assert.equal(marketingReviewDue("2026-11-29T10:00:00.000Z").toISOString(), "2026-11-30T10:00:00.000Z");
  assert.equal(marketingNeedsAttention({ status: "pending_review", reviewDueAt: due }, due), false);
  const late = new Date(due.getTime() + 1);
  assert.equal(marketingNeedsAttention({ status: "pending_review", reviewDueAt: due }, late), true);
  assert.equal(marketingNeedsAttention({ status: "approved", reviewDueAt: due }, late), false);
});

test("marketing intake, plans, content review and publishing persist with scoped permissions", async () => {
  await connectDB();
  const actorId = new Types.ObjectId();
  const outsiderId = new Types.ObjectId();
  const leadId = new Types.ObjectId();
  const projectId = new Types.ObjectId();
  const closedProjectId = new Types.ObjectId();
  const user: SessionUser = {
    id: String(actorId), name: "Marketing test editor", email: `${actorId}@example.invalid`,
    role: "member", teamId: null, functionalRoles: ["content_documentation"],
  };
  const owner: SessionUser = { ...user, role: "owner", functionalRoles: [], name: "Marketing test owner" };
  const outsider: SessionUser = { ...user, id: String(outsiderId), functionalRoles: [] };
  const lead: SessionUser = { ...outsider, id: String(leadId) };
  const workspaceIds: string[] = [];
  const input: MarketingContentInput = {
    title: "Project story", caption: "A creative studio experience.",
    assetUrl: "https://example.com/creative", platform: "Instagram",
    plannedFor: "2026-12-10", intent: "submit",
  };
  try {
    await Project.create([
      { _id: projectId, code: `MKT-TEST-${projectId}`, name: "Marketing intake fixture", clientId: new Types.ObjectId(), projectLeadId: leadId, products: ["brand_design"], status: "in_progress" },
      { _id: closedProjectId, code: `MKT-TEST-${closedProjectId}`, name: "Closed fixture", clientId: new Types.ObjectId(), projectLeadId: leadId, products: ["brand_design"], status: "closed" },
    ]);
    assert((await marketingOverview(user)).intake.some((item) => item.id === String(projectId)));
    assert(!(await marketingOverview(user)).intake.some((item) => item.id === String(closedProjectId)));
    assert(!(await marketingOverview(outsider)).intake.some((item) => item.id === String(projectId)));
    await assert.rejects(startMarketingProject(String(projectId), outsider), /Project not found/);
    await assert.rejects(startMarketingProject(String(closedProjectId), user), /closed/);
    const workspace = await startMarketingProject(String(projectId), user);
    workspaceIds.push(workspace.id);
    assert.equal((await startMarketingProject(String(projectId), user)).id, workspace.id, "Intake is idempotent");
    assert(!(await marketingOverview(user)).intake.some((item) => item.id === String(projectId)));
    await assert.rejects(getMarketingWorkspace(workspace.id, outsider), /not found/);
    assert.equal((await getMarketingWorkspace(workspace.id, lead)).canEdit, true);
    await assert.rejects(saveMarketingContent(workspace.id, user, input), /communication plan/);
    const plan = { format: "campaign", platform: "Instagram", communicationPlan: "Showcase the project through a short campaign." } as const;
    await saveMarketingPlan(workspace.id, user, plan);
    await assert.rejects(saveMarketingContent(workspace.id, user, { ...input, assetUrl: "javascript:alert(1)" }), /HTTP/);
    await assert.rejects(saveMarketingContent(workspace.id, user, { ...input, plannedFor: "2026-02-30" }), /valid publishing date/);
    await assert.rejects(saveMarketingContent(workspace.id, user, { ...input, caption: "" }), /Caption.*required/);
    const created = await saveMarketingContent(workspace.id, user, input);
    let detail = await getMarketingWorkspace(workspace.id, user);
    assert.equal(detail.content[0].status, "pending_review");
    assert.equal(detail.content[0].assetUrl, input.assetUrl);
    assert.equal(detail.content[0].reviewDueAt, marketingReviewDue(detail.content[0].submittedAt!).toISOString());
    await MarketingContent.updateOne({ _id: created.id }, { $set: { reviewDueAt: new Date("2020-01-01T10:00:00Z") } });
    assert((await marketingOverview(owner)).reviews.find((item) => item.id === created.id)?.needsAttention);
    await assert.rejects(saveMarketingContent(workspace.id, user, input, created.id), /under review/);
    await assert.rejects(reviewMarketingContent(workspace.id, created.id, user, "approved", ""), /leadership/);
    await assert.rejects(reviewMarketingContent(workspace.id, created.id, owner, "changes_requested", ""), /required/);
    await reviewMarketingContent(workspace.id, created.id, owner, "changes_requested", "Add more detail.");
    detail = await getMarketingWorkspace(workspace.id, user);
    assert.equal(detail.content[0].reviewNote, "Add more detail.");
    await saveMarketingContent(workspace.id, user, { ...input, caption: "Updated caption" }, created.id);
    await reviewMarketingContent(workspace.id, created.id, owner, "approved", "Ready.");
    await saveMarketingContent(workspace.id, user, { ...input, intent: "draft" }, created.id);
    await assert.rejects(reviewMarketingContent(workspace.id, created.id, user, "published", ""), /Only approved/);
    await saveMarketingContent(workspace.id, user, input, created.id);
    await reviewMarketingContent(workspace.id, created.id, owner, "approved", "Final approval");
    await reviewMarketingContent(workspace.id, created.id, user, "published", "");
    detail = await getMarketingWorkspace(workspace.id, user);
    assert.equal(detail.content[0].status, "published");
    assert(detail.content[0].events.some((event) => event.note === "Add more detail."));
    assert(!detail.content[0].needsAttention);
    await assert.rejects(saveMarketingContent(workspace.id, user, input, created.id), /Published content/);
    const independent = await createIndependentMarketing("Independent fixture", outsider);
    workspaceIds.push(independent.id);
    assert.equal((await getMarketingWorkspace(independent.id, outsider)).workspace.project, null);
    await assert.rejects(getMarketingWorkspace(independent.id, lead), /not found/);
    await saveMarketingPlan(independent.id, outsider, plan);
    await assert.rejects(reviewMarketingContent(independent.id, created.id, owner, "approved", ""), /Content not found/);
  } finally {
    await MarketingContent.deleteMany({ workspaceId: { $in: workspaceIds } });
    await MarketingWorkspace.deleteMany({ $or: [{ _id: { $in: workspaceIds } }, { projectId: { $in: [projectId, closedProjectId] } }] });
    await Project.deleteMany({ _id: { $in: [projectId, closedProjectId] } });
    await mongoose.disconnect();
  }
});
