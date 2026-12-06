import assert from "node:assert/strict";
import test from "node:test";
import mongoose, { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import type { SessionUser } from "@/lib/permissions";
import { Activity } from "@/models/Activity";
import { Comment } from "@/models/Comment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { User } from "@/models/User";
import { studioTasks } from "@/services/studio-ops";
import { createProjectTask } from "@/services/tasks";
import {
  acknowledgeTaskBrief,
  commentOnWorkspace,
  getTaskWorkspace,
  saveTaskBrief,
  submitTaskWork,
  updateWorkspaceStatus,
} from "@/services/task-workspace";

test("project task workspace persists recap details and enforces task-team access", async () => {
  await connectDB();
  const leadId = new Types.ObjectId();
  const memberId = new Types.ObjectId();
  const projectId = new Types.ObjectId();
  const hiddenProjectId = new Types.ObjectId();
  const taskId = new Types.ObjectId();
  const hiddenTaskId = new Types.ObjectId();
  const createdTaskIds: Types.ObjectId[] = [];
  const lead: SessionUser = { id: String(leadId), name: "Workspace test lead", email: `${leadId}@example.invalid`, role: "member", teamId: null };
  const member: SessionUser = { id: String(memberId), name: "Workspace test member", email: `${memberId}@example.invalid`, role: "member", teamId: null };
  const outsider: SessionUser = { ...member, id: String(new Types.ObjectId()) };
  const brief = {
    description: "Design a project moodboard.",
    expectedDeliverables: "One moodboard and a colour palette.",
    referenceLinks: [{ label: "Guidelines", url: "https://example.com/guidelines" }],
    leadTimeDays: 3,
    reviewerId: lead.id,
  };
  try {
    await User.create([
      { _id: leadId, name: lead.name, email: lead.email, passwordHash: "test-fixture-not-a-password", role: "member" },
      { _id: memberId, name: member.name, email: member.email, passwordHash: "test-fixture-not-a-password", role: "member", title: "Designer" },
    ]);
    await Project.create([
      { _id: projectId, code: `TASK-TEST-${projectId}`, name: "Workspace fixture", clientId: new Types.ObjectId(), projectLeadId: leadId, teamUserIds: [memberId], products: ["brand_design"] },
      { _id: hiddenProjectId, code: `TASK-TEST-${hiddenProjectId}`, name: "Hidden fixture", clientId: new Types.ObjectId(), projectLeadId: leadId, teamUserIds: [], products: ["brand_design"] },
    ]);
    await Task.create({ _id: taskId, projectId, title: "Workspace fixture task", accountableOwnerId: memberId, description: "Original brief", status: "todo" });
    await Task.create({ _id: hiddenTaskId, projectId: hiddenProjectId, title: "Hidden fixture task", accountableOwnerId: memberId, status: "todo" });
    const id = String(taskId);
    await assert.rejects(getTaskWorkspace(id, outsider), /Task not found/);
    await assert.rejects(saveTaskBrief(id, member, brief), /Only the project lead/);
    await saveTaskBrief(id, lead, brief);
    let workspace = await getTaskWorkspace(id, member);
    assert.equal(workspace.owner?.name, member.name);
    assert.equal(workspace.owner?.title, "Designer");
    assert.equal(workspace.expectedDeliverables, brief.expectedDeliverables);
    assert.equal(workspace.reviewer?.id, lead.id);
    assert.equal(workspace.leadTimeDays, 3);
    assert.equal(workspace.referenceLinks[0].url, brief.referenceLinks[0].url);
    await assert.rejects(submitTaskWork(id, member, { notes: "Work", url: "" }), /acknowledge/);
    await Promise.all([acknowledgeTaskBrief(id, member), acknowledgeTaskBrief(id, member)]);
    workspace = await getTaskWorkspace(id, member);
    assert.equal(workspace.acknowledgements.length, 1);
    await submitTaskWork(id, member, { notes: "Ready for review", url: "https://example.com/work" });
    await commentOnWorkspace(id, member, "Please review the colour palette.");
    await updateWorkspaceStatus(id, member, "in_review");
    workspace = await getTaskWorkspace(id, lead);
    assert.equal(workspace.submissions[0].notes, "Ready for review");
    assert.equal(workspace.submissions[0].author, member.name);
    assert.equal(workspace.comments[0].body, "Please review the colour palette.");
    assert.equal(workspace.status, "in_review");
    await saveTaskBrief(id, lead, brief);
    assert.equal((await getTaskWorkspace(id, member)).acknowledgements.length, 1, "Unchanged briefs keep acknowledgment");
    await saveTaskBrief(id, lead, { ...brief, description: "Revised objective" });
    assert.equal((await getTaskWorkspace(id, member)).acknowledgedAt, null);
    await assert.rejects(submitTaskWork(id, member, { notes: "Stale brief", url: "" }), /acknowledge/);
    await assert.rejects(saveTaskBrief(id, lead, { ...brief, referenceLinks: [{ label: "Unsafe", url: "javascript:alert(1)" }] }), /https/);
    await assert.rejects(saveTaskBrief(id, lead, { ...brief, reviewerId: outsider.id }), /reviewer from this project/);
    await assert.rejects(saveTaskBrief(id, lead, { ...brief, leadTimeDays: -1 }), /whole number/);
    await assert.rejects(updateWorkspaceStatus(id, outsider, "done"), /Task not found/);
    const visibleTasks = await studioTasks(member);
    assert(visibleTasks.some((task) => String(task._id) === id));
    assert(!visibleTasks.some((task) => String(task.projectId?._id) === String(hiddenProjectId)));

    assert.equal((await getTaskWorkspace(id, member)).canEditBrief, false, "Non-creator members cannot edit the brief");
    const memberTask = {
      projectId: String(projectId), accountableOwnerId: member.id, title: "Task created by a member",
      description: "Objective from the creator", dueDate: new Date("2026-12-20"), createdById: member.id,
      brief: { expectedDeliverables: "Two drafts", referenceLinks: [{ label: "Guidelines", url: "https://example.com/g" }], leadTimeDays: 2, reviewerId: lead.id },
    };
    await assert.rejects(createProjectTask({ ...memberTask, brief: { ...memberTask.brief, reviewerId: outsider.id } }), /reviewer from this project/);
    await assert.rejects(createProjectTask({ ...memberTask, brief: { ...memberTask.brief, referenceLinks: [{ label: "Bad", url: "ftp://example.com" }] } }), /https/);
    const created = await createProjectTask(memberTask);
    createdTaskIds.push(created._id);
    let createdWorkspace = await getTaskWorkspace(String(created._id), member);
    assert.equal(createdWorkspace.description, "Objective from the creator");
    assert.equal(createdWorkspace.expectedDeliverables, "Two drafts");
    assert.equal(createdWorkspace.referenceLinks[0].label, "Guidelines");
    assert.equal(createdWorkspace.leadTimeDays, 2);
    assert.equal(createdWorkspace.reviewer?.id, lead.id);
    assert.equal(createdWorkspace.canEditBrief, true, "The creator can edit the brief they wrote");
    await saveTaskBrief(String(created._id), member, { ...brief, description: "Creator revision" });
    createdWorkspace = await getTaskWorkspace(String(created._id), member);
    assert.equal(createdWorkspace.description, "Creator revision");
  } finally {
    await Promise.all([
      Activity.deleteMany({ taskId: { $in: [taskId, ...createdTaskIds] } }),
      Comment.deleteMany({ taskId: { $in: [taskId, ...createdTaskIds] } }),
      Task.deleteMany({ _id: { $in: [taskId, hiddenTaskId, ...createdTaskIds] } }),
      Project.deleteMany({ _id: { $in: [projectId, hiddenProjectId] } }),
      User.deleteMany({ _id: { $in: [leadId, memberId] } }),
    ]);
    await mongoose.disconnect();
  }
});
