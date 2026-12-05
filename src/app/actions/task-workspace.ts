"use server";

import { refresh } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { field, parseLeadTime, parseReferenceLinks } from "@/lib/parse";
import { isTaskStatus, STATUS_LABEL, type TaskStatus } from "@/lib/domain";
import { redirectWith } from "@/lib/redirect";
import { messageOf } from "@/lib/result";
import { getCurrentUser } from "@/lib/session";
import { googleMeetScheduleUrl } from "@/lib/google-meet";
import {
  acknowledgeTaskBrief,
  commentOnWorkspace,
  getTaskWorkspace,
  saveTaskBrief,
  submitTaskWork,
  updateWorkspaceStatus,
} from "@/services/task-workspace";

async function mutate(formData: FormData, tab: string, notice: string, save: (id: string) => Promise<unknown>) {
  const id = field(formData, "taskId");
  const path = `/tasks/${encodeURIComponent(id)}?tab=${tab}`;
  try {
    await getCurrentUser();
    await save(id);
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(path, { error: messageOf(error) });
  }
  redirectWith(path, { notice });
}

export async function saveTaskBriefAction(formData: FormData) {
  await mutate(formData, "brief", "Task brief saved", async (id) => {
    await saveTaskBrief(id, {
      description: field(formData, "description"),
      expectedDeliverables: field(formData, "expectedDeliverables"),
      referenceLinks: parseReferenceLinks(field(formData, "referenceLinks")),
      leadTimeDays: parseLeadTime(field(formData, "leadTimeDays")),
      reviewerId: field(formData, "reviewerId") || null,
    });
  });
}

export async function acknowledgeTaskBriefAction(formData: FormData) {
  await mutate(formData, "brief", "Brief acknowledged. You can now submit your work.", async (id) => {
    if (formData.get("acknowledged") !== "yes") throw new Error("Confirm that you have read and understood the brief");
    await acknowledgeTaskBrief(id);
  });
}

export async function submitTaskWorkAction(formData: FormData) {
  await mutate(formData, "files", "Work submitted", (id) => submitTaskWork(id, {
    notes: field(formData, "notes"), url: field(formData, "url"),
  }));
}

export async function updateWorkspaceStatusAction(formData: FormData) {
  await mutate(formData, "brief", "Task status updated", (id) => updateWorkspaceStatus(id, field(formData, "status")));
}

export async function commentOnWorkspaceAction(formData: FormData) {
  const tab = field(formData, "returnTab") === "brief" ? "brief" : "updates";
  await mutate(formData, tab, "Comment added", (id) => commentOnWorkspace(id, field(formData, "body")));
}

/** One-click status change from the task list; sends people back to the list they were on. */
export async function quickTaskStatusAction(formData: FormData) {
  const requested = field(formData, "returnTo");
  const returnTo = requested.startsWith("/tasks") && !requested.startsWith("//") ? requested : "/tasks";
  const status = field(formData, "status");
  try {
    await getCurrentUser();
    if (!isTaskStatus(status)) throw new Error("Choose a valid task status");
    await updateWorkspaceStatus(field(formData, "taskId"), status);
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(returnTo, { error: messageOf(error) });
  }
  redirectWith(returnTo, { notice: `Task moved to ${STATUS_LABEL[status as TaskStatus]}` });
}

export async function scheduleTaskCallAction(formData: FormData) {
  const id = field(formData, "taskId");
  let url: string;
  try {
    const user = await getCurrentUser();
    const task = await getTaskWorkspace(id);
    if (!task.canUpdate && !task.canAcknowledge) throw new Error("Only the task team can schedule this call");
    // "I have read and understood the brief, but I have questions" still counts as acknowledging it.
    if (task.canAcknowledge && !task.acknowledgedAt) {
      await acknowledgeTaskBrief(id);
      refresh();
    }
    const guests = [task.owner, task.reviewer, ...task.collaborators].flatMap((person) =>
      person?.email ? [person.email] : [],
    );
    const appUrl = (process.env.APP_URL || process.env.AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
    url = googleMeetScheduleUrl({
      title: `Task call: ${task.title}`,
      details: `${task.project.code} - ${task.project.name}\nRequested by ${user.name}\n${field(formData, "questions")}\nTask brief: ${appUrl}/tasks/${id}`,
      startLocal: field(formData, "callAt"),
      guestEmails: [...new Set([...guests, user.email].filter(Boolean))],
    });
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(`/tasks/${encodeURIComponent(id)}`, { error: messageOf(error) });
  }
  redirect(url);
}
