import { Types } from "mongoose";
import { HttpError } from "@/http";
import { connectDB } from "@/lib/db";
import { canManageProject, canViewProject, type SessionUser } from "@/lib/permissions";
import { isTaskStatus } from "@/lib/domain";
import { Activity } from "@/models/Activity";
import { Comment } from "@/models/Comment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { User } from "@/models/User";
import { addProjectTaskComment, moveProjectTaskStatus } from "@/services/tasks";
import { cleanBrief, checkedUrl, type TaskBriefInput } from "@/services/task-brief";

async function context(taskId: string, user: SessionUser) {
  if (!Types.ObjectId.isValid(taskId)) throw new HttpError(404, "Task not found");
  await connectDB();
  const task = await Task.findById(taskId);
  if (!task?.projectId) throw new HttpError(404, "Task not found");
  const project = await Project.findById(task.projectId)
    .select("code name projectLeadId teamUserIds").lean();
  if (!project || !canViewProject(user, project)) throw new HttpError(404, "Task not found");
  const canManage = canManageProject(user, project);
  const canEditBrief = canManage || String(task.createdById ?? "") === user.id;
  const assigned = String(task.accountableOwnerId) === user.id ||
    task.collaboratorIds.some((id) => String(id) === user.id);
  const canUpdate = canManage || assigned || String(task.reviewerId ?? project.projectLeadId) === user.id;
  return { task, project, canManage, canEditBrief, canUpdate, assigned };
}

function requireUpdate(allowed: boolean) {
  if (!allowed) throw new HttpError(403, "Only the task team or project lead can update this task");
}

export async function getTaskWorkspace(taskId: string, user: SessionUser) {
  const { task, project, canManage, canEditBrief, canUpdate, assigned } = await context(taskId, user);
  const memberIds = [...new Set([String(project.projectLeadId), ...project.teamUserIds.map(String)])];
  const [comments, activity] = await Promise.all([
    Comment.find({ taskId: task._id }).sort({ createdAt: 1 }).lean(),
    Activity.find({ taskId: task._id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  const personIds = [...new Set([
    ...memberIds,
    ...[task.accountableOwnerId, task.reviewerId].filter((id) => id != null).map(String),
    ...task.collaboratorIds.map(String),
    ...(task.briefAcknowledgements ?? []).map((entry) => String(entry.userId)),
    ...(task.workSubmissions ?? []).map((entry) => String(entry.submittedById)),
    ...comments.map((entry) => String(entry.authorId)),
    ...activity.map((entry) => String(entry.actorId)),
  ])];
  const members = await User.find({ _id: { $in: personIds } }).select("name title email").sort({ name: 1 }).lean();
  const person = (id: unknown) => {
    const member = members.find((entry) => String(entry._id) === String(id));
    if (member) return { id: String(member._id), name: member.name, title: member.title ?? "", email: member.email };
    return String(id) === user.id ? { id: user.id, name: user.name, title: user.title ?? "", email: user.email } : null;
  };
  const acknowledgements = task.briefAcknowledgements ?? [];
  return {
    id: String(task._id),
    title: task.title,
    description: task.description,
    expectedDeliverables: task.expectedDeliverables ?? "",
    referenceLinks: (task.referenceLinks ?? []).map(({ label, url }) => ({ label, url })),
    leadTimeDays: task.leadTimeDays ?? null,
    status: task.status,
    priority: task.priority,
    stage: task.stage ?? null,
    dueDate: task.dueDate?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
    project: { id: String(project._id), code: project.code, name: project.name },
    owner: person(task.accountableOwnerId),
    reviewer: person(task.reviewerId ?? project.projectLeadId),
    collaborators: task.collaboratorIds.flatMap((id) => {
      const member = person(id);
      return member ? [member] : [];
    }),
    members: members.filter((member) => memberIds.includes(String(member._id)))
      .map((member) => ({ id: String(member._id), name: member.name, title: member.title ?? "" })),
    canManage,
    canEditBrief,
    canUpdate,
    canAcknowledge: assigned || canManage,
    acknowledgedAt: acknowledgements.find((entry) => String(entry.userId) === user.id)?.acknowledgedAt.toISOString() ?? null,
    acknowledgements: acknowledgements.map((entry) => ({
      name: person(entry.userId)?.name ?? "Former project member",
      acknowledgedAt: entry.acknowledgedAt.toISOString(),
    })),
    submissions: (task.workSubmissions ?? []).map((entry) => ({
      notes: entry.notes,
      url: entry.url,
      author: person(entry.submittedById)?.name ?? "Former project member",
      createdAt: entry.createdAt.toISOString(),
    })),
    comments: comments.map((entry) => ({
      id: String(entry._id), body: entry.body,
      author: person(entry.authorId)?.name ?? "Former member", createdAt: entry.createdAt.toISOString(),
    })),
    activity: activity.map((entry) => ({
      id: String(entry._id), author: person(entry.actorId)?.name ?? "Former member",
      detail: entry.type === "status" ? `Changed status to ${entry.toStatus?.replaceAll("_", " ")}` : entry.detail || entry.type,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export async function saveTaskBrief(taskId: string, user: SessionUser, input: TaskBriefInput) {
  const { task, project, canEditBrief } = await context(taskId, user);
  if (!canEditBrief) throw new HttpError(403, "Only the project lead, leadership, or the task creator can edit the brief");
  const { description, expectedDeliverables, referenceLinks, leadTimeDays, reviewerId } = cleanBrief(
    input, [String(project.projectLeadId), ...project.teamUserIds.map(String)],
  );
  const changed = task.description !== description || (task.expectedDeliverables ?? "") !== expectedDeliverables ||
    JSON.stringify((task.referenceLinks ?? []).map(({ label, url }) => ({ label, url }))) !== JSON.stringify(referenceLinks);
  await Task.updateOne({ _id: task._id }, { $set: {
    description, expectedDeliverables, referenceLinks,
    leadTimeDays,
    reviewerId,
    ...(changed ? { briefAcknowledgements: [] } : {}),
  } });
  await Activity.create({ taskId: task._id, projectId: project._id, actorId: user.id, type: "edit", detail: "Updated the task brief" });
}

export async function acknowledgeTaskBrief(taskId: string, user: SessionUser) {
  const { task, assigned, canManage } = await context(taskId, user);
  requireUpdate(assigned || canManage);
  const result = await Task.updateOne(
    { _id: task._id, "briefAcknowledgements.userId": { $ne: new Types.ObjectId(user.id) } },
    { $push: { briefAcknowledgements: { userId: new Types.ObjectId(user.id), acknowledgedAt: new Date() } } },
  );
  if (result.modifiedCount) {
    await Activity.create({ taskId: task._id, projectId: task.projectId, actorId: user.id, type: "edit", detail: "Acknowledged the task brief" });
  }
}

export async function submitTaskWork(taskId: string, user: SessionUser, input: { notes: string; url: string }) {
  const { task, canUpdate } = await context(taskId, user);
  requireUpdate(canUpdate);
  if (!(task.briefAcknowledgements ?? []).some((entry) => String(entry.userId) === user.id)) {
    throw new HttpError(400, "Read and acknowledge the brief before submitting work");
  }
  const notes = input.notes.trim();
  const url = input.url.trim() ? checkedUrl(input.url.trim()) : "";
  if (!notes && !url) throw new HttpError(400, "Add a work link or submission notes");
  if (notes.length > 8000) throw new HttpError(400, "Submission notes must be 8000 characters or less");
  await Task.updateOne({ _id: task._id }, { $push: {
    workSubmissions: { notes, url, submittedById: new Types.ObjectId(user.id), createdAt: new Date() },
  } });
  await Activity.create({ taskId: task._id, projectId: task.projectId, actorId: user.id, type: "edit", detail: "Submitted work" });
}

export async function updateWorkspaceStatus(taskId: string, user: SessionUser, status: string) {
  const { canUpdate } = await context(taskId, user);
  requireUpdate(canUpdate);
  if (!isTaskStatus(status)) throw new HttpError(400, "Choose a valid task status");
  return moveProjectTaskStatus(taskId, status, user.id);
}

export async function commentOnWorkspace(taskId: string, user: SessionUser, body: string) {
  await context(taskId, user);
  if (body.length > 8000) throw new HttpError(400, "Comments must be 8000 characters or less");
  return addProjectTaskComment(taskId, user.id, body);
}
