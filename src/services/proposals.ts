import type { ProjectProposalStatus, StudioCurrency } from "@/lib/domain";
import { api } from "@/lib/api-client";

export type ProposalLine = { description: string; quantity: number; unitAmount: number };
export type PortfolioItem = { title: string; url: string; note: string };

export interface ProposalRevision {
  number: number;
  lines: ProposalLine[];
  discountPercent: number;
  total: number;
  note: string;
  createdByName: string;
  createdAt: string | null;
}

export interface ProjectProposalView {
  id: string;
  projectId: string;
  status: ProjectProposalStatus;
  currency: StudioCurrency;
  scopeSummary: string;
  paymentTerms: string;
  validUntil: string | null;
  portfolio: PortfolioItem[];
  revisions: ProposalRevision[];
  current: ProposalRevision | null;
  total: number;
  events: Array<{ action: string; note: string; byName: string; at: string | null }>;
  sentAt: string | null;
  decidedAt: string | null;
  decisionNote: string;
}

export interface SaveProposalInput {
  currency: string;
  lines: ProposalLine[];
  discountPercent: number;
  scopeSummary: string;
  paymentTerms: string;
  validUntil: string | null;
  portfolio: PortfolioItem[];
  revisionNote: string;
}

export function getProjectProposal(projectId: string) {
  return api<ProjectProposalView | null>(`/projects/${projectId}/proposal`);
}

export function saveProjectProposal(projectId: string, input: SaveProposalInput) {
  return api<ProjectProposalView>(`/projects/${projectId}/proposal`, { method: "PUT", body: input });
}

export function setProjectProposalStatus(projectId: string, status: string, note: string) {
  return api<ProjectProposalView>(`/projects/${projectId}/proposal/status`, { body: { status, note } });
}

export interface SalesRow {
  id: string;
  code: string;
  name: string;
  client: string;
  currency: StudioCurrency;
  status: string;
  proposalStatus: ProjectProposalStatus | null;
  quoted: number;
  contract: number;
  invoiced: number;
  collected: number;
  expenses: number;
  margin: number | null;
}

export function getSales() {
  return api<{ rows: SalesRow[]; overhead: number }>("/ops/sales");
}
