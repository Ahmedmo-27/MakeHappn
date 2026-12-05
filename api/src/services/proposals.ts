import "@/models/Client"; // registers the schema for populate("clientId")
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import {
  CURRENCIES,
  PROJECT_PROPOSAL_STATUS_LABELS,
  PROJECT_PROPOSAL_TRANSITIONS,
  isProjectProposalStatus,
  type StudioCurrency,
} from "@/lib/domain";
import { Invoice } from "@/models/Invoice";
import { Project } from "@/models/Project";
import { ProjectProposal, type IProjectProposal, type IProposalLine } from "@/models/ProjectProposal";
import { Expense } from "@/models/StudioOps";
import { SupplierBill } from "@/models/SupplierBill";

export type ProposalActor = { id: string; name: string };

export type ProposalInput = {
  currency: string;
  lines: Array<{ description: string; quantity: number; unitAmount: number }>;
  discountPercent: number;
  scopeSummary: string;
  paymentTerms: string;
  validUntil?: string | null;
  portfolio: Array<{ title: string; url: string; note: string }>;
  revisionNote?: string;
};

const round = (value: number) => Math.round(value * 100) / 100;

function cleanLines(lines: ProposalInput["lines"]): IProposalLine[] {
  return lines
    .map((line) => ({
      description: line.description.trim(),
      quantity: Number(line.quantity),
      unitAmount: Number(line.unitAmount),
    }))
    .filter((line) => line.description.length > 0)
    .map((line) => {
      if (!Number.isFinite(line.quantity) || line.quantity < 0) throw new Error(`Enter a valid quantity for "${line.description}"`);
      if (!Number.isFinite(line.unitAmount) || line.unitAmount < 0) throw new Error(`Enter a valid price for "${line.description}"`);
      return line;
    });
}

function totalOf(lines: IProposalLine[], discountPercent: number) {
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitAmount, 0);
  return round(subtotal * (1 - discountPercent / 100));
}

function cleanPortfolio(items: ProposalInput["portfolio"]) {
  return items
    .map((item) => ({ title: item.title.trim(), url: item.url.trim(), note: item.note.trim() }))
    .filter((item) => item.title || item.url || item.note)
    .map((item) => {
      if (!item.title) throw new Error("Give each portfolio item a title");
      if (item.url && !/^https?:\/\/\S+$/i.test(item.url)) {
        throw new Error(`The link for "${item.title}" must start with http:// or https://`);
      }
      return item;
    });
}

function sameQuotation(
  revision: { lines: IProposalLine[]; discountPercent: number },
  lines: IProposalLine[],
  discountPercent: number,
) {
  const key = (rows: IProposalLine[]) => JSON.stringify(rows.map((r) => [r.description, r.quantity, r.unitAmount]));
  return key(revision.lines) === key(lines) && revision.discountPercent === discountPercent;
}

function iso(value: Date | null | undefined) {
  return value ? new Date(value).toISOString() : null;
}

function serialize(proposal: IProjectProposal) {
  const revisions = proposal.revisions.map((revision) => ({
    number: revision.number,
    lines: revision.lines.map((line) => ({ description: line.description, quantity: line.quantity, unitAmount: line.unitAmount })),
    discountPercent: revision.discountPercent,
    total: revision.total,
    note: revision.note,
    createdByName: revision.createdByName,
    createdAt: iso(revision.createdAt),
  }));
  const current = revisions[revisions.length - 1] ?? null;
  return {
    id: String(proposal._id),
    projectId: String(proposal.projectId),
    status: proposal.status,
    currency: proposal.currency,
    scopeSummary: proposal.scopeSummary,
    paymentTerms: proposal.paymentTerms,
    validUntil: iso(proposal.validUntil),
    portfolio: proposal.portfolio.map((item) => ({ title: item.title, url: item.url, note: item.note })),
    revisions,
    current,
    total: current?.total ?? 0,
    events: proposal.events.map((event) => ({ action: event.action, note: event.note, byName: event.byName, at: iso(event.at) })),
    sentAt: iso(proposal.sentAt),
    decidedAt: iso(proposal.decidedAt),
    decisionNote: proposal.decisionNote,
  };
}

export type SerializedProposal = ReturnType<typeof serialize>;

function assertProjectId(projectId: string) {
  if (!Types.ObjectId.isValid(projectId)) throw new Error("Project not found");
  return new Types.ObjectId(projectId);
}

export async function getProjectProposal(projectId: string) {
  await connectDB();
  const id = assertProjectId(projectId);
  const proposal = await ProjectProposal.findOne({ projectId: id }).lean();
  return proposal ? serialize(proposal as IProjectProposal) : null;
}

/** Create the proposal, or update it. Changing a sent quotation records a new revision. */
export async function saveProposal(projectId: string, input: ProposalInput, actor: ProposalActor) {
  await connectDB();
  const id = assertProjectId(projectId);
  if (!(await Project.exists({ _id: id }))) throw new Error("Project not found");
  if (!(CURRENCIES as readonly string[]).includes(input.currency)) throw new Error("Choose a valid currency");
  const currency = input.currency as StudioCurrency;
  const discount = Math.min(100, Math.max(0, Number(input.discountPercent) || 0));
  const lines = cleanLines(input.lines);
  const portfolio = cleanPortfolio(input.portfolio);
  const total = totalOf(lines, discount);
  const validUntil = input.validUntil ? new Date(input.validUntil) : null;
  if (validUntil && Number.isNaN(validUntil.getTime())) throw new Error("Enter a valid expiry date");

  let proposal = await ProjectProposal.findOne({ projectId: id });
  const now = new Date();
  const byId = Types.ObjectId.isValid(actor.id) ? new Types.ObjectId(actor.id) : null;

  if (!proposal) {
    proposal = new ProjectProposal({
      projectId: id,
      status: "draft",
      currency,
      scopeSummary: input.scopeSummary.trim(),
      paymentTerms: input.paymentTerms.trim(),
      validUntil,
      portfolio,
      revisions: [{ number: 1, lines, discountPercent: discount, total, note: "", createdById: byId, createdByName: actor.name, createdAt: now }],
      events: [{ action: "Proposal drafted", note: "", byName: actor.name, at: now }],
    });
  } else {
    if (proposal.status === "approved") throw new Error("An approved proposal can't be edited");
    if (proposal.status === "declined") throw new Error("Reopen the negotiation before changing the proposal");

    const current = proposal.revisions[proposal.revisions.length - 1];
    const changed = !current || !sameQuotation(current, lines, discount) || proposal.currency !== currency;
    proposal.scopeSummary = input.scopeSummary.trim();
    proposal.paymentTerms = input.paymentTerms.trim();
    proposal.validUntil = validUntil;
    proposal.portfolio = portfolio;
    proposal.currency = currency;

    if (proposal.status === "draft" && current) {
      current.lines = lines;
      current.discountPercent = discount;
      current.total = total;
    } else if (changed) {
      const number = (current?.number ?? 0) + 1;
      proposal.revisions.push({
        number,
        lines,
        discountPercent: discount,
        total,
        note: (input.revisionNote ?? "").trim(),
        createdById: byId,
        createdByName: actor.name,
        createdAt: now,
      });
      proposal.status = "negotiating";
      proposal.events.push({
        action: `Quotation revised (revision ${number})`,
        note: (input.revisionNote ?? "").trim(),
        byName: actor.name,
        at: now,
      });
    }
    proposal.markModified("revisions");
  }

  await proposal.save();
  await Project.updateOne({ _id: id }, { $set: { quotedValue: total, currency } });
  return serialize(proposal.toObject() as IProjectProposal);
}

const EVENT_LABELS = {
  sent: "Sent to client",
  negotiating: "Negotiation in progress",
  approved: "Approved by client",
  declined: "Declined by client",
  draft: "Moved back to draft",
} as const;

/** Move the proposal along its lifecycle. Approving it sets the project's contract value. */
export async function setProposalStatus(projectId: string, target: string, note: string, actor: ProposalActor) {
  await connectDB();
  const id = assertProjectId(projectId);
  if (!isProjectProposalStatus(target)) throw new Error("Choose a valid proposal status");
  const proposal = await ProjectProposal.findOne({ projectId: id });
  if (!proposal) throw new Error("Create the proposal first");

  const allowed = PROJECT_PROPOSAL_TRANSITIONS[proposal.status];
  if (!allowed.includes(target)) {
    throw new Error(
      `A ${PROJECT_PROPOSAL_STATUS_LABELS[proposal.status].toLowerCase()} proposal can't be marked ${PROJECT_PROPOSAL_STATUS_LABELS[target].toLowerCase()}`,
    );
  }

  const current = proposal.revisions[proposal.revisions.length - 1];
  if ((target === "sent" || target === "approved") && (!current || current.total <= 0)) {
    throw new Error("Add at least one priced quotation line first");
  }
  const reason = note.trim();
  if (target === "declined" && !reason) throw new Error("Add the reason the client declined");

  const now = new Date();
  const wasDeclined = proposal.status === "declined";
  proposal.status = target;
  if (target === "sent" && !proposal.sentAt) proposal.sentAt = now;
  if (target === "approved" || target === "declined") {
    proposal.decidedAt = now;
    proposal.decisionNote = reason;
  } else if (wasDeclined) {
    proposal.decidedAt = null;
    proposal.decisionNote = "";
  }
  proposal.events.push({
    action: wasDeclined && target === "negotiating" ? "Negotiation reopened" : EVENT_LABELS[target],
    note: reason,
    byName: actor.name,
    at: now,
  });
  await proposal.save();

  const set: Record<string, unknown> = { quotedValue: current?.total ?? 0, currency: proposal.currency };
  if (target === "approved") {
    set.approvedContractValue = current.total;
    if (proposal.paymentTerms) set.paymentTerms = proposal.paymentTerms;
  }
  await Project.updateOne({ _id: id }, { $set: set });
  return serialize(proposal.toObject() as IProjectProposal);
}

/** Finance → Sales: what each project sold for, what was invoiced and collected, and what it cost. */
export async function listSales() {
  await connectDB();
  const [projects, proposals, invoices, bills, expenses] = await Promise.all([
    Project.find()
      .select("code name clientId currency status quotedValue approvedContractValue createdAt")
      .populate("clientId", "name brandName")
      .sort({ createdAt: -1 })
      .lean(),
    ProjectProposal.find().select("projectId status").lean(),
    Invoice.find().select("projectId amount amountPaid").lean(),
    SupplierBill.find().select("projectId amount").lean(),
    Expense.find().select("projectId amount").lean(),
  ]);

  const proposalStatus = new Map(proposals.map((p) => [String(p.projectId), p.status]));
  const sum = (rows: Array<{ projectId?: unknown }>, key: "amount" | "amountPaid") => {
    const totals = new Map<string, number>();
    for (const row of rows) {
      if (!row.projectId) continue;
      const k = String(row.projectId);
      totals.set(k, (totals.get(k) ?? 0) + (Number((row as Record<string, unknown>)[key]) || 0));
    }
    return totals;
  };
  const invoiced = sum(invoices, "amount");
  const collected = sum(invoices, "amountPaid");
  const billed = sum(bills, "amount");
  const spent = sum(expenses, "amount");

  const rows = projects.map((project) => {
    const key = String(project._id);
    const client = project.clientId as unknown as { name?: string; brandName?: string } | null;
    const costs = (billed.get(key) ?? 0) + (spent.get(key) ?? 0);
    const contract = project.approvedContractValue || 0;
    return {
      id: key,
      code: project.code,
      name: project.name,
      client: client?.brandName || client?.name || "",
      currency: project.currency,
      status: project.status,
      proposalStatus: proposalStatus.get(key) ?? null,
      quoted: project.quotedValue || 0,
      contract,
      invoiced: invoiced.get(key) ?? 0,
      collected: collected.get(key) ?? 0,
      expenses: costs,
      margin: contract > 0 ? contract - costs : null,
    };
  });

  const overhead = expenses.filter((expense) => !expense.projectId).reduce((s, e) => s + (e.amount || 0), 0);
  return { rows, overhead };
}
