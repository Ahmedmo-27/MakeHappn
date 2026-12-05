import { Types } from "mongoose";
import { HttpError } from "@/http";
import { connectDB } from "@/lib/db";
import {
  COMMUNICATION_FORMATS,
  MARKETING_PLATFORMS,
  marketingNeedsAttention,
  marketingReviewDue,
  type MarketingContentInput,
  type MarketingContentRecord,
  type MarketingOverview,
  type MarketingPlanInput,
  type MarketingSourceProject,
  type MarketingWorkspaceDetail,
  type MarketingWorkspaceRecord,
} from "@/lib/domain";
import { canManageProject, canViewProject, type SessionUser } from "@/lib/permissions";
import { MarketingContent, MarketingWorkspace, type IMarketingContent, type IMarketingWorkspace } from "@/models/Marketing";
import { Project, type IProject } from "@/models/Project";

const canReview = (user: SessionUser) => user.role === "owner" || !!user.isExecutive;
const isMarketing = (user: SessionUser) => canReview(user) || !!user.functionalRoles?.includes("content_documentation");

function objectId(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "Marketing project not found");
  return new Types.ObjectId(id);
}

function text(value: string, label: string, max: number, required = false) {
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text`);
  const result = value.trim();
  if (required && !result) throw new HttpError(400, `${label} is required`);
  if (result.length > max) throw new HttpError(400, `${label} must be ${max} characters or fewer`);
  return result;
}

function platform(value: string) {
  if (!(MARKETING_PLATFORMS as readonly string[]).includes(value)) throw new HttpError(400, "Choose a platform");
}

type Source = Pick<IProject, "_id" | "name" | "code" | "status">;
function source(project: Source): MarketingSourceProject {
  return { id: String(project._id), name: project.name, code: project.code, status: project.status };
}

function serializeWorkspace(workspace: IMarketingWorkspace, project: Source | null): MarketingWorkspaceRecord {
  return {
    id: String(workspace._id),
    name: project?.name ?? workspace.name,
    project: project ? source(project) : null,
    ownerName: workspace.ownerName,
    format: workspace.format,
    platform: workspace.platform,
    communicationPlan: workspace.communicationPlan,
    createdAt: workspace.createdAt.toISOString(),
  };
}

function serializeContent(content: IMarketingContent): MarketingContentRecord {
  return {
    id: String(content._id),
    workspaceId: String(content.workspaceId),
    title: content.title,
    caption: content.caption,
    assetUrl: content.assetUrl,
    platform: content.platform,
    plannedFor: content.plannedFor?.toISOString() ?? null,
    status: content.status,
    submittedAt: content.submittedAt?.toISOString() ?? null,
    reviewDueAt: content.reviewDueAt?.toISOString() ?? null,
    needsAttention: marketingNeedsAttention(content),
    reviewNote: content.reviewNote,
    events: content.events.map((event) => ({
      action: event.action, byName: event.byName, note: event.note, at: event.at.toISOString(),
    })),
  };
}

async function loadWorkspace(id: string, user: SessionUser) {
  await connectDB();
  const workspace = await MarketingWorkspace.findById(objectId(id));
  if (!workspace) throw new HttpError(404, "Marketing project not found");
  const project = workspace.projectId
    ? await Project.findById(workspace.projectId).select("name code status projectLeadId teamUserIds").lean()
    : null;
  const own = String(workspace.ownerId) === user.id;
  if (!isMarketing(user) && !own && !(project && canViewProject(user, project))) {
    throw new HttpError(404, "Marketing project not found");
  }
  return {
    workspace,
    project,
    canEdit: isMarketing(user) || own || !!(project && canManageProject(user, project)),
  };
}

function requireEditor(allowed: boolean) {
  if (!allowed) throw new HttpError(403, "Only marketing, the project lead, or studio leadership can edit this plan");
}

export async function marketingOverview(user: SessionUser): Promise<MarketingOverview> {
  await connectDB();
  const projects = await Project.find(isMarketing(user) ? {} : {
    $or: [{ projectLeadId: user.id }, { teamUserIds: user.id }],
  }).select("name code status createdAt").sort({ createdAt: -1 }).lean();
  const workspaces = await MarketingWorkspace.find(isMarketing(user) ? {} : {
    $or: [{ ownerId: user.id }, { projectId: { $in: projects.map((project) => project._id) } }],
  }).sort({ updatedAt: -1 }).lean();
  const content = await MarketingContent.find({ workspaceId: { $in: workspaces.map((item) => item._id) } })
    .sort({ reviewDueAt: 1, createdAt: -1 }).lean();
  const started = new Set(workspaces.map((item) => String(item.projectId)));
  const projectMap = new Map(projects.map((item) => [String(item._id), item]));
  const workspaceMap = new Map(workspaces.map((item) => [String(item._id), item]));
  return {
    intake: projects.filter((item) => item.status !== "closed" && !started.has(String(item._id))).map(source),
    workspaces: workspaces.map((item) => {
      const pieces = content.filter((piece) => String(piece.workspaceId) === String(item._id));
      return {
        ...serializeWorkspace(item, projectMap.get(String(item.projectId)) ?? null),
        contentCount: pieces.length,
        pendingCount: pieces.filter((piece) => piece.status === "pending_review").length,
      };
    }),
    reviews: content.filter((item) => item.status === "pending_review").map((item) => ({
      ...serializeContent(item),
      workspaceName: workspaceMap.get(String(item.workspaceId))!.name,
    })),
    canReview: canReview(user),
  };
}

export async function startMarketingProject(projectId: string, user: SessionUser) {
  await connectDB();
  const project = await Project.findById(objectId(projectId)).lean();
  if (!project || (!isMarketing(user) && !canViewProject(user, project))) {
    throw new HttpError(404, "Project not found");
  }
  if (project.status === "closed") throw new HttpError(400, "This project is closed");
  const workspace = await MarketingWorkspace.findOneAndUpdate(
    { projectId: project._id },
    { $setOnInsert: { name: project.name.slice(0, 160), ownerId: objectId(user.id), ownerName: user.name } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true, runValidators: true },
  );
  return { id: String(workspace._id) };
}

export async function createIndependentMarketing(name: string, user: SessionUser) {
  await connectDB();
  const workspace = await MarketingWorkspace.create({
    name: text(name, "Project name", 160, true),
    ownerId: objectId(user.id),
    ownerName: user.name,
  });
  return { id: String(workspace._id) };
}

export async function getMarketingWorkspace(id: string, user: SessionUser): Promise<MarketingWorkspaceDetail> {
  const loaded = await loadWorkspace(id, user);
  const content = await MarketingContent.find({ workspaceId: loaded.workspace._id }).sort({ createdAt: -1 }).lean();
  return {
    workspace: serializeWorkspace(loaded.workspace, loaded.project),
    content: content.map(serializeContent),
    canEdit: loaded.canEdit,
    canReview: canReview(user),
  };
}

export async function saveMarketingPlan(id: string, user: SessionUser, input: MarketingPlanInput) {
  const { workspace, canEdit } = await loadWorkspace(id, user);
  requireEditor(canEdit);
  if (!(COMMUNICATION_FORMATS as readonly string[]).includes(input.format)) throw new HttpError(400, "Choose a communication format");
  platform(input.platform);
  workspace.format = input.format;
  workspace.platform = input.platform;
  workspace.communicationPlan = text(input.communicationPlan, "Communication plan", 8000, true);
  await workspace.save();
}

export async function saveMarketingContent(
  workspaceId: string,
  user: SessionUser,
  input: MarketingContentInput,
  contentId?: string,
) {
  const { workspace, canEdit } = await loadWorkspace(workspaceId, user);
  requireEditor(canEdit);
  const content = contentId
    ? await MarketingContent.findOne({ _id: objectId(contentId), workspaceId: workspace._id })
    : new MarketingContent({ workspaceId: workspace._id });
  if (!content) throw new HttpError(404, "Content not found");
  if (content.status === "pending_review") throw new HttpError(400, "Content under review cannot be edited; request changes first");
  if (content.status === "published") throw new HttpError(400, "Published content cannot be edited; create a new content piece");
  if (input.intent !== "draft" && input.intent !== "submit") throw new HttpError(400, "Choose save draft or submit for approval");
  platform(input.platform);
  const assetUrl = text(input.assetUrl, "Asset link", 2000);
  if (assetUrl) {
    let url: URL;
    try { url = new URL(assetUrl); } catch { throw new HttpError(400, "Asset links must be valid HTTP or HTTPS URLs"); }
    if (!["http:", "https:"].includes(url.protocol)) throw new HttpError(400, "Asset links must use HTTP or HTTPS");
  }
  let plannedFor: Date | null = null;
  if (input.plannedFor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.plannedFor)) throw new HttpError(400, "Choose a valid publishing date");
    plannedFor = new Date(`${input.plannedFor}T00:00:00.000Z`);
    if (Number.isNaN(plannedFor.getTime()) || plannedFor.toISOString().slice(0, 10) !== input.plannedFor) {
      throw new HttpError(400, "Choose a valid publishing date");
    }
  }
  const caption = text(input.caption, "Caption / concept copy", 8000, input.intent === "submit");
  if (input.intent === "submit" && !workspace.communicationPlan.trim()) {
    throw new HttpError(400, "Save a communication plan before submitting content");
  }
  content.title = text(input.title, "Content title", 160, true);
  content.caption = caption;
  content.assetUrl = assetUrl;
  content.platform = input.platform;
  content.plannedFor = plannedFor;
  content.status = input.intent === "submit" ? "pending_review" : "draft";
  content.submittedAt = input.intent === "submit" ? new Date() : null;
  content.reviewDueAt = content.submittedAt ? marketingReviewDue(content.submittedAt) : null;
  content.reviewNote = "";
  content.events.push({
    action: input.intent === "submit" ? "Submitted for approval" : "Saved as draft",
    byName: user.name, note: "", at: new Date(),
  });
  await content.save();
  return { id: String(content._id) };
}

export async function reviewMarketingContent(
  workspaceId: string,
  contentId: string,
  user: SessionUser,
  target: "approved" | "changes_requested" | "published",
  note: string,
) {
  const loaded = await loadWorkspace(workspaceId, user);
  if (target === "published") requireEditor(loaded.canEdit);
  else if (!canReview(user)) throw new HttpError(403, "Only studio leadership can approve or request content changes");
  const content = await MarketingContent.findOne({ _id: objectId(contentId), workspaceId: loaded.workspace._id });
  if (!content) throw new HttpError(404, "Content not found");
  const reason = text(note, "Review note", 2000, target === "changes_requested");
  if (target === "published") {
    if (content.status !== "approved") throw new HttpError(400, "Only approved content can be marked published");
  } else {
    if (target !== "approved" && target !== "changes_requested") throw new HttpError(400, "Choose a review decision");
    if (content.status !== "pending_review") throw new HttpError(400, "Only content awaiting approval can be reviewed");
    content.reviewNote = reason;
  }
  content.status = target;
  content.events.push({
    action: target === "approved" ? "Approved" : target === "published" ? "Marked published" : "Changes requested",
    byName: user.name, note: reason, at: new Date(),
  });
  await content.save();
}
