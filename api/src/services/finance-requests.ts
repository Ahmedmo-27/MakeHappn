import { Types } from "mongoose";
import { HttpError } from "@/http";
import { connectDB } from "@/lib/db";
import { canViewFinance, canViewFinancials, canViewProject, type SessionUser } from "@/lib/permissions";
import {
  CURRENCIES,
  financeRequestNeedsSettlement,
  isFinanceRequestKind,
  type FinanceRequestKind,
  type FinanceRequestRecord,
  type ProjectFinanceOverview,
  type StudioCurrency,
} from "@/lib/domain";
import { FinanceRequest, type IFinanceRequest } from "@/models/FinanceRequest";
import { Project } from "@/models/Project";
import { Expense } from "@/models/StudioOps";
import { syncDerivedCosts } from "@/services/commercial";
import { isCleared, paymentAmount, type PaymentInput } from "@/services/payment-amount";
import { checkedUrl } from "@/services/task-brief";

export type FinanceRequestInput = {
  kind: string;
  title: string;
  supplierName?: string;
  amount: number;
  linkUrl?: string;
  notes?: string;
};

type ProjectLite = { _id: Types.ObjectId; code: string; name: string; currency?: string; projectLeadId?: unknown; teamUserIds?: unknown[] };

const round = (value: number) => Math.round(value * 100) / 100;
const iso = (value: Date | null | undefined) => (value ? value.toISOString() : null);

function currencyOf(project: ProjectLite): StudioCurrency {
  return (CURRENCIES as readonly string[]).includes(project.currency ?? "") ? (project.currency as StudioCurrency) : "EGP";
}

function serialize(doc: IFinanceRequest, project: ProjectLite, reviewer: boolean): FinanceRequestRecord {
  const settledAmount = doc.settled ? doc.amount : round(doc.settledAmount ?? 0);
  return {
    id: String(doc._id),
    projectId: String(project._id),
    projectCode: project.code,
    projectName: project.name,
    kind: doc.kind,
    title: doc.title,
    supplierName: doc.supplierName,
    amount: doc.amount,
    currency: doc.currency,
    linkUrl: doc.linkUrl,
    notes: doc.notes,
    status: doc.status,
    settled: doc.settled,
    settledAt: iso(doc.settledAt),
    settledAmount,
    remainingAmount: round(Math.max(0, doc.amount - settledAmount)),
    payments: (doc.settlements ?? []).map((entry) => ({ amount: entry.amount, at: entry.at.toISOString(), byName: entry.byName })),
    requestedById: String(doc.requestedById),
    requestedByName: doc.requestedByName,
    requestedAt: doc.createdAt.toISOString(),
    reviewNote: doc.reviewNote,
    reviewedByName: doc.reviewedByName,
    reviewedAt: iso(doc.reviewedAt),
    canReview: reviewer,
  };
}

async function loadProject(projectId: string, user: SessionUser) {
  if (!Types.ObjectId.isValid(projectId)) throw new HttpError(404, "Project not found");
  const project = (await Project.findById(projectId).select("code name currency projectLeadId teamUserIds").lean()) as ProjectLite | null;
  if (!project || !(canViewProject(user, project) || canViewFinance(user))) throw new HttpError(404, "Project not found");
  return project;
}

function requireReviewer(user: SessionUser) {
  if (!canViewFinance(user)) throw new HttpError(403, "Only the founder, executives or finance can review requests");
}

export async function getProjectFinance(projectId: string, user: SessionUser): Promise<ProjectFinanceOverview> {
  await connectDB();
  const project = await loadProject(projectId, user);
  const seesAll = canViewFinancials(user, project) || canViewFinance(user);
  const reviewer = canViewFinance(user);
  const docs = await FinanceRequest.find({
    projectId: project._id,
    ...(seesAll ? {} : { requestedById: new Types.ObjectId(user.id) }),
  })
    .sort({ createdAt: -1 })
    .lean();

  const approved = (kind: FinanceRequestKind) => docs.filter((doc) => doc.kind === kind && doc.status === "approved");
  const paid = (doc: { amount: number; settled: boolean; settledAmount?: number }) => (doc.settled ? doc.amount : doc.settledAmount ?? 0);
  const settledSum = (kind: FinanceRequestKind) => round(approved(kind).reduce((total, doc) => total + paid(doc), 0));
  const pendingSum = (kind: FinanceRequestKind) => round(approved(kind).reduce((total, doc) => total + Math.max(0, doc.amount - paid(doc)), 0));

  return {
    requests: docs.map((doc) => serialize(doc as IFinanceRequest, project, reviewer)),
    canReview: reviewer,
    canSubmitSupplier: canViewFinancials(user, project),
    seesAll,
    currency: currencyOf(project),
    totals: {
      pettyCashSettled: settledSum("petty_cash"),
      pettyCashUnsettled: pendingSum("petty_cash"),
      supplierPaymentsSettled: settledSum("supplier_payment"),
      supplierPaymentsUnsettled: pendingSum("supplier_payment"),
      pendingReview: docs.filter((doc) => doc.status === "pending").length,
      supplierQuotations: docs.filter((doc) => doc.kind === "supplier_quotation").length,
    },
  };
}

export async function createFinanceRequest(projectId: string, input: FinanceRequestInput, user: SessionUser) {
  await connectDB();
  const project = await loadProject(projectId, user);
  if (!isFinanceRequestKind(input.kind)) throw new HttpError(400, "Choose a request type");
  const kind = input.kind;
  if (!canViewProject(user, project)) throw new HttpError(403, "Only people on this project can submit requests");
  if (kind !== "petty_cash" && !canViewFinancials(user, project)) {
    throw new HttpError(403, "Supplier quotations and payment requests are submitted by the project lead or finance");
  }

  const title = input.title?.trim() ?? "";
  if (!title || title.length > 200) throw new HttpError(400, "Describe the request in up to 200 characters");
  const amount = round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) throw new HttpError(400, "Enter an amount greater than zero");
  const supplierName = input.supplierName?.trim() ?? "";
  if (kind !== "petty_cash" && !supplierName) throw new HttpError(400, "Enter the supplier's name");
  if (supplierName.length > 120) throw new HttpError(400, "Supplier names must be 120 characters or less");
  const rawLink = input.linkUrl?.trim() ?? "";
  if (kind === "supplier_quotation" && !rawLink) throw new HttpError(400, "Add a link to the supplier's quotation");
  const notes = input.notes?.trim() ?? "";
  if (notes.length > 2000) throw new HttpError(400, "Notes must be 2000 characters or less");

  const created = await FinanceRequest.create({
    projectId: project._id,
    kind,
    title,
    supplierName: kind === "petty_cash" ? "" : supplierName,
    amount,
    currency: currencyOf(project),
    linkUrl: kind === "petty_cash" || !rawLink ? "" : checkedUrl(rawLink),
    notes,
    requestedById: new Types.ObjectId(user.id),
    requestedByName: user.name,
  });
  return serialize(created.toObject() as IFinanceRequest, project, canViewFinance(user));
}

async function loadRequest(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "Request not found");
  const doc = await FinanceRequest.findById(id);
  if (!doc) throw new HttpError(404, "Request not found");
  return doc;
}

export async function reviewFinanceRequest(id: string, decision: string, note: string, user: SessionUser) {
  await connectDB();
  requireReviewer(user);
  if (decision !== "approved" && decision !== "declined") throw new HttpError(400, "Choose approve or decline");
  const reason = note.trim();
  if (decision === "declined" && !reason) throw new HttpError(400, "Say why the request is declined so the requester knows");
  if (reason.length > 1000) throw new HttpError(400, "Notes must be 1000 characters or less");
  const doc = await loadRequest(id);
  if (doc.status !== "pending") throw new HttpError(409, "This request has already been reviewed");
  doc.status = decision;
  doc.reviewNote = reason;
  doc.reviewedById = new Types.ObjectId(user.id);
  doc.reviewedByName = user.name;
  doc.reviewedAt = new Date();
  await doc.save();
  return { ok: true, projectId: String(doc.projectId) };
}

/** Settling can be partial. Every payment is recorded as its own project expense, so actual cost stays accurate. */
export async function settleFinanceRequest(id: string, payment: PaymentInput, user: SessionUser) {
  await connectDB();
  requireReviewer(user);
  const doc = await loadRequest(id);
  if (!financeRequestNeedsSettlement(doc.kind)) throw new HttpError(400, "A quotation is not settled");
  if (doc.status !== "approved") throw new HttpError(409, "Approve the request before settling it");
  if (doc.settled) throw new HttpError(409, "This request is already settled");
  const alreadyPaid = round(doc.settledAmount ?? 0);
  const amount = paymentAmount(payment, doc.amount, round(doc.amount - alreadyPaid));
  const now = new Date();
  const expense = await Expense.create({
    projectId: doc.projectId,
    category: doc.kind === "petty_cash" ? "Petty cash" : "Supplier payment",
    description: doc.supplierName ? `${doc.title} · ${doc.supplierName}` : doc.title,
    amount,
    incurredAt: now,
  });
  doc.settlements.push({ amount, at: now, byId: new Types.ObjectId(user.id), byName: user.name, expenseId: expense._id });
  doc.settledAmount = round(alreadyPaid + amount);
  if (isCleared(doc.amount, doc.settledAmount)) {
    doc.settled = true;
    doc.settledAt = now;
  }
  await doc.save();
  await syncDerivedCosts(String(doc.projectId));
  return { ok: true, projectId: String(doc.projectId), settled: doc.settled, remaining: round(doc.amount - doc.settledAmount) };
}

/** Everything finance still has to act on, across all projects. */
export async function listFinanceInbox(user: SessionUser) {
  await connectDB();
  requireReviewer(user);
  const docs = await FinanceRequest.find({
    $or: [{ status: "pending" }, { status: "approved", settled: false, kind: { $ne: "supplier_quotation" } }],
  })
    .sort({ createdAt: 1 })
    .lean();
  const projects = (await Project.find({ _id: { $in: [...new Set(docs.map((doc) => String(doc.projectId)))] } })
    .select("code name currency")
    .lean()) as ProjectLite[];
  const byId = new Map(projects.map((project) => [String(project._id), project]));
  return docs.flatMap((doc) => {
    const project = byId.get(String(doc.projectId));
    return project ? [serialize(doc as IFinanceRequest, project, true)] : [];
  });
}
