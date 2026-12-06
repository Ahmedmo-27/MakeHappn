import { api } from "@/lib/api-client";
import type {
  MarketingContentInput,
  MarketingOverview,
  MarketingPlanInput,
  MarketingWorkspaceDetail,
} from "@/lib/domain";

export const getMarketingOverview = () => api<MarketingOverview>("/marketing/overview");
export const getMarketingWorkspace = (id: string) => api<MarketingWorkspaceDetail>(`/marketing/workspaces/${id}`);
export const startMarketingProject = (projectId: string) => api<{ id: string }>("/marketing/intake", { body: { projectId } });
export const createIndependentMarketing = (name: string) => api<{ id: string }>("/marketing/workspaces", { body: { name } });
export const saveMarketingPlan = (id: string, input: MarketingPlanInput) =>
  api(`/marketing/workspaces/${id}`, { method: "PATCH", body: input });
export const saveMarketingContent = (id: string, input: MarketingContentInput, contentId?: string) =>
  api(`/marketing/workspaces/${id}/content${contentId ? `/${contentId}` : ""}`, {
    method: contentId ? "PATCH" : "POST", body: input,
  });
export const reviewMarketingContent = (id: string, contentId: string, status: "approved" | "changes_requested" | "published", note: string) =>
  api(`/marketing/workspaces/${id}/content/${contentId}/review`, { body: { status, note } });
