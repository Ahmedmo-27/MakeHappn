import type { ClientCollections, FinanceRequestRecord, ProjectFinanceOverview } from "@/lib/domain";
import { api } from "@/lib/api-client";

export type FinanceRequestFormInput = {
  kind: string;
  title: string;
  supplierName: string;
  amount: number;
  linkUrl: string;
  notes: string;
};

export type PaymentFormInput = { mode: string; percent: number | null; amount: number | null };

export function getProjectFinance(projectId: string) {
  return api<ProjectFinanceOverview>(`/projects/${projectId}/finance-requests`);
}

export function createFinanceRequest(projectId: string, input: FinanceRequestFormInput) {
  return api<FinanceRequestRecord>(`/projects/${projectId}/finance-requests`, { body: input });
}

export function getFinanceInbox() {
  return api<FinanceRequestRecord[]>("/ops/finance-requests");
}

export function reviewFinanceRequest(requestId: string, decision: string, note: string) {
  return api(`/finance-requests/${requestId}/review`, { body: { decision, note } });
}

export function settleFinanceRequest(requestId: string, payment: PaymentFormInput) {
  return api(`/finance-requests/${requestId}/settle`, { body: payment });
}

export function getClientCollections(projectId: string) {
  return api<ClientCollections>(`/projects/${projectId}/client-collections`);
}

export function issueClientInvoice(
  projectId: string,
  input: { title: string; percent: number | null; amount: number | null; dueDate: string | null },
) {
  return api(`/projects/${projectId}/client-invoices`, { body: input });
}

export function collectClientPayment(invoiceId: string, payment: PaymentFormInput) {
  return api(`/invoices/${invoiceId}/collect`, { body: payment });
}
