"use server";

import { refresh, revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { COMMUNICATION_FORMATS, MARKETING_PLATFORMS } from "@/lib/domain";
import { field } from "@/lib/parse";
import { redirectWith } from "@/lib/redirect";
import { messageOf } from "@/lib/result";
import { getCurrentUser } from "@/lib/session";
import {
  createIndependentMarketing,
  reviewMarketingContent,
  saveMarketingContent,
  saveMarketingPlan,
  startMarketingProject,
} from "@/services/marketing";

async function mutate(path: string, notice: string, save: () => Promise<string | void>) {
  let destination = path;
  try {
    await getCurrentUser();
    const target = await save();
    if (target) destination = target;
    revalidatePath("/marketing");
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(path, { error: messageOf(error) });
  }
  redirectWith(destination, { notice });
}

function workspacePath(formData: FormData) {
  return `/marketing/workspaces/${encodeURIComponent(field(formData, "workspaceId"))}`;
}

function selectedPlatform(formData: FormData) {
  const platform = MARKETING_PLATFORMS.find((item) => item === field(formData, "platform"));
  if (!platform) throw new Error("Choose a platform");
  return platform;
}

export async function startMarketingProjectAction(formData: FormData) {
  await mutate("/marketing", "Project intake received. Add your communication plan.", async () => {
    const { id } = await startMarketingProject(field(formData, "projectId"));
    return `/marketing/workspaces/${id}`;
  });
}

export async function createIndependentMarketingAction(formData: FormData) {
  await mutate("/marketing/workspaces/new", "Marketing project created", async () => {
    const { id } = await createIndependentMarketing(field(formData, "name"));
    return `/marketing/workspaces/${id}`;
  });
}

export async function saveMarketingPlanAction(formData: FormData) {
  await mutate(workspacePath(formData), "Communication plan saved", async () => {
    const format = COMMUNICATION_FORMATS.find((item) => item === field(formData, "format"));
    if (!format) throw new Error("Choose a communication format");
    await saveMarketingPlan(field(formData, "workspaceId"), {
      format, platform: selectedPlatform(formData), communicationPlan: field(formData, "communicationPlan"),
    });
  });
}

export async function saveMarketingContentAction(formData: FormData) {
  const submitting = field(formData, "intent") === "submit";
  await mutate(workspacePath(formData), submitting ? "Content submitted for approval" : "Content saved as draft", async () => {
    const intent = field(formData, "intent");
    if (intent !== "draft" && intent !== "submit") throw new Error("Choose save draft or submit for approval");
    await saveMarketingContent(field(formData, "workspaceId"), {
      title: field(formData, "title"),
      caption: field(formData, "caption"),
      assetUrl: field(formData, "assetUrl"),
      platform: selectedPlatform(formData),
      plannedFor: field(formData, "plannedFor") || null,
      intent,
    }, field(formData, "contentId") || undefined);
  });
}

export async function reviewMarketingContentAction(formData: FormData) {
  await mutate(workspacePath(formData), "Content status updated", async () => {
    const status = field(formData, "status");
    if (status !== "approved" && status !== "changes_requested" && status !== "published") throw new Error("Choose a review decision");
    await reviewMarketingContent(field(formData, "workspaceId"), field(formData, "contentId"), status, field(formData, "note"));
  });
}
