import { api } from "@/lib/api-client";
import type { ProjectStage, TaskStatus } from "@/lib/domain";

type TaskPerson = { id: string; name: string; title: string; email: string };
export interface TaskWorkspace {
  id: string;
  title: string;
  description: string;
  expectedDeliverables: string;
  referenceLinks: Array<{ label: string; url: string }>;
  leadTimeDays: number | null;
  status: TaskStatus;
  priority: string;
  stage: ProjectStage | null;
  dueDate: string | null;
  createdAt: string;
  project: { id: string; code: string; name: string };
  owner: TaskPerson | null;
  reviewer: TaskPerson | null;
  collaborators: TaskPerson[];
  members: Array<{ id: string; name: string; title: string }>;
  canManage: boolean;
  canEditBrief: boolean;
  canUpdate: boolean;
  canAcknowledge: boolean;
  acknowledgedAt: string | null;
  acknowledgements: Array<{ name: string; acknowledgedAt: string }>;
  submissions: Array<{ notes: string; url: string; author: string; createdAt: string }>;
  comments: Array<{ id: string; body: string; author: string; createdAt: string }>;
  activity: Array<{ id: string; author: string; detail: string; createdAt: string }>;
}

export const getTaskWorkspace = (id: string) => api<TaskWorkspace>(`/tasks/${id}/workspace`);
export const saveTaskBrief = (id: string, input: {
  description: string;
  expectedDeliverables: string;
  referenceLinks: Array<{ label: string; url: string }>;
  leadTimeDays: number | null;
  reviewerId: string | null;
}) => api(`/tasks/${id}/brief`, { method: "PATCH", body: input });
export const acknowledgeTaskBrief = (id: string) => api(`/tasks/${id}/acknowledge`, { body: {} });
export const submitTaskWork = (id: string, input: { notes: string; url: string }) =>
  api(`/tasks/${id}/submissions`, { body: input });
export const updateWorkspaceStatus = (id: string, status: string) =>
  api(`/tasks/${id}/workspace/status`, { body: { status } });
export const commentOnWorkspace = (id: string, body: string) =>
  api(`/tasks/${id}/workspace/comments`, { body: { body } });
