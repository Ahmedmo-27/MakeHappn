"use server";

import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { field } from "@/lib/parse";
import { redirectWith } from "@/lib/redirect";
import { messageOf } from "@/lib/result";
import { getCurrentUser } from "@/lib/session";
import {
  collectClientPayment,
  createFinanceRequest,
  issueClientInvoice,
  reviewFinanceRequest,
  settleFinanceRequest,
  type PaymentFormInput,
} from "@/services/finance-requests";

/** Only follow same-site paths so a form cannot send someone to another website. */
function safeReturn(value: string, fallback: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function numberOrNull(value: string) {
  if (value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("Enter numbers only for amounts and percentages");
  return parsed;
}

function readPayment(formData: FormData): PaymentFormInput {
  const mode = field(formData, "mode") || "full";
  return { mode, percent: numberOrNull(field(formData, "percent")), amount: numberOrNull(field(formData, "amount")) };
}

export async function createFinanceRequestAction(formData: FormData): Promise<void> {
  const projectId = field(formData, "projectId");
  const kind = field(formData, "kind");
  const path = `/projects/${projectId}/finances`;
  try {
    await getCurrentUser();
    const amount = Number(field(formData, "amount"));
    if (!Number.isFinite(amount)) throw new Error("Enter the amount as a number");
    await createFinanceRequest(projectId, {
      kind,
      title: field(formData, "title"),
      supplierName: field(formData, "supplierName"),
      amount,
      linkUrl: field(formData, "linkUrl"),
      notes: field(formData, "notes"),
    });
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(`${path}?new=${encodeURIComponent(kind)}`, { error: messageOf(error) });
  }
  redirectWith(path, { notice: "Request submitted. Finance will review it." });
}

export async function reviewFinanceRequestAction(formData: FormData): Promise<void> {
  const returnTo = safeReturn(field(formData, "returnTo"), "/finance/expenses");
  const decision = field(formData, "decision");
  try {
    await getCurrentUser();
    await reviewFinanceRequest(field(formData, "requestId"), decision, field(formData, "note"));
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(returnTo, { error: messageOf(error) });
  }
  redirectWith(returnTo, { notice: decision === "approved" ? "Request approved" : "Request declined" });
}

export async function settleFinanceRequestAction(formData: FormData): Promise<void> {
  const returnTo = safeReturn(field(formData, "returnTo"), "/finance/expenses");
  let fullySettled = true;
  try {
    await getCurrentUser();
    const result = (await settleFinanceRequest(field(formData, "requestId"), readPayment(formData))) as { settled?: boolean };
    fullySettled = Boolean(result?.settled);
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(returnTo, { error: messageOf(error) });
  }
  redirectWith(returnTo, {
    notice: fullySettled ? "Fully settled and added to the project's expenses" : "Part payment recorded. The rest is still pending",
  });
}

export async function issueClientInvoiceAction(formData: FormData): Promise<void> {
  const projectId = field(formData, "projectId");
  const returnTo = safeReturn(field(formData, "returnTo"), `/projects/${projectId}/finances`);
  try {
    await getCurrentUser();
    await issueClientInvoice(projectId, {
      title: field(formData, "title"),
      percent: numberOrNull(field(formData, "percent")),
      amount: numberOrNull(field(formData, "amount")),
      dueDate: field(formData, "dueDate") || null,
    });
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(returnTo, { error: messageOf(error) });
  }
  redirectWith(returnTo, { notice: "Invoice issued to the client" });
}

export async function collectClientPaymentAction(formData: FormData): Promise<void> {
  const returnTo = safeReturn(field(formData, "returnTo"), "/finance");
  let remaining = 0;
  try {
    await getCurrentUser();
    const result = (await collectClientPayment(field(formData, "invoiceId"), readPayment(formData))) as { remaining?: number };
    remaining = result?.remaining ?? 0;
    refresh();
  } catch (error) {
    unstable_rethrow(error);
    redirectWith(returnTo, { error: messageOf(error) });
  }
  redirectWith(returnTo, {
    notice: remaining > 0 ? "Payment recorded. Part of the invoice is still pending" : "Payment recorded. The invoice is paid in full",
  });
}
