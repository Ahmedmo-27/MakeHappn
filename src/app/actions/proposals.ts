"use server";

import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { field } from "@/lib/parse";
import { redirectWith } from "@/lib/redirect";
import { messageOf } from "@/lib/result";
import { getCurrentUser } from "@/lib/session";
import { saveProjectProposal, setProjectProposalStatus } from "@/services/proposals";

function rows(formData: FormData, name: string) {
  return formData.getAll(name).map((value) => (typeof value === "string" ? value.trim() : ""));
}

function numberOr(value: string, fallback: number) {
  if (value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("Enter numbers only for quantity and price");
  return parsed;
}

export async function saveProposalAction(formData: FormData): Promise<void> {
  const projectId = field(formData, "projectId");
  const path = `/projects/${projectId}/proposal`;
  const sendAfterSaving = field(formData, "intent") === "send";
  try {
    await getCurrentUser();
    const descriptions = rows(formData, "lineDescription");
    const quantities = rows(formData, "lineQuantity");
    const prices = rows(formData, "lineUnitAmount");
    const titles = rows(formData, "portfolioTitle");
    const urls = rows(formData, "portfolioUrl");
    const notes = rows(formData, "portfolioNote");

    await saveProjectProposal(projectId, {
      currency: field(formData, "currency"),
      lines: descriptions.map((description, index) => ({
        description,
        quantity: numberOr(quantities[index] ?? "", 1),
        unitAmount: numberOr(prices[index] ?? "", 0),
      })),
      discountPercent: numberOr(field(formData, "discountPercent"), 0),
      scopeSummary: field(formData, "scopeSummary"),
      paymentTerms: field(formData, "paymentTerms"),
      validUntil: field(formData, "validUntil") || null,
      portfolio: titles.map((title, index) => ({ title, url: urls[index] ?? "", note: notes[index] ?? "" })),
      revisionNote: field(formData, "revisionNote"),
    });
    if (sendAfterSaving) await setProjectProposalStatus(projectId, "sent", "");
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(`${path}?edit=1`, { error: messageOf(error) });
  }
  redirectWith(path, { notice: sendAfterSaving ? "Updated quotation sent to the client" : "Proposal saved" });
}

const STATUS_NOTICE: Record<string, string> = {
  sent: "Proposal marked as sent to the client",
  negotiating: "Negotiation recorded",
  approved: "Proposal approved. The quotation total now shows under Finances as money to collect from the client",
  declined: "Proposal marked as declined",
};

export async function setProposalStatusAction(formData: FormData): Promise<void> {
  const projectId = field(formData, "projectId");
  const status = field(formData, "status");
  const path = `/projects/${projectId}/proposal`;
  try {
    await getCurrentUser();
    await setProjectProposalStatus(projectId, status, field(formData, "note"));
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(path, { error: messageOf(error) });
  }
  redirectWith(status === "negotiating" ? `${path}?edit=1` : path, {
    notice: status === "negotiating"
      ? "Update the quotation below, then send it to the client again"
      : STATUS_NOTICE[status] ?? "Proposal updated",
  });
}
