import { Types } from "mongoose";
import { HttpError } from "@/http";
import { connectDB } from "@/lib/db";
import { canViewFinance, canViewFinancials, canViewProject, type SessionUser } from "@/lib/permissions";
import { CURRENCIES, type ClientCollections, type StudioCurrency } from "@/lib/domain";
import { Invoice, type IInvoice } from "@/models/Invoice";
import { Project } from "@/models/Project";
import { createClientInvoice } from "@/services/commercial";
import { isCleared, paymentAmount, type PaymentInput } from "@/services/payment-amount";

type ProjectLite = {
  _id: Types.ObjectId;
  code: string;
  currency?: string;
  approvedContractValue?: number;
  projectLeadId?: unknown;
  teamUserIds?: unknown[];
};

const round = (value: number) => Math.round(value * 100) / 100;
const collectedOf = (invoice: Pick<IInvoice, "amount" | "amountPaid" | "status">) =>
  invoice.status === "paid" ? invoice.amount : round(invoice.amountPaid ?? 0);

async function loadProject(projectId: string, user: SessionUser) {
  if (!Types.ObjectId.isValid(projectId)) throw new HttpError(404, "Project not found");
  const project = (await Project.findById(projectId)
    .select("code currency approvedContractValue projectLeadId teamUserIds")
    .lean()) as ProjectLite | null;
  if (!project || !(canViewProject(user, project) || canViewFinance(user))) throw new HttpError(404, "Project not found");
  if (!(canViewFinancials(user, project) || canViewFinance(user))) throw new HttpError(403, "Finance access required");
  return project;
}

function requireManager(user: SessionUser) {
  if (!canViewFinance(user)) throw new HttpError(403, "Only the founder, executives or finance can record client billing");
}

/** What has been billed to the client and what has actually been collected so far. */
export async function getClientCollections(projectId: string, user: SessionUser): Promise<ClientCollections> {
  await connectDB();
  const project = await loadProject(projectId, user);
  const invoices = await Invoice.find({ projectId: project._id, status: { $ne: "not_invoiced" } }).sort({ createdAt: 1 }).lean();
  const rows = invoices.map((invoice) => {
    const collected = Math.min(invoice.amount, collectedOf(invoice));
    return {
      id: String(invoice._id),
      invoiceNumber: invoice.invoiceNumber,
      title: invoice.milestoneTitle,
      amount: invoice.amount,
      percentage: invoice.percentage ?? null,
      collected,
      remaining: round(Math.max(0, invoice.amount - collected)),
      status: invoice.status,
      dueDate: invoice.dueDate ? invoice.dueDate.toISOString() : null,
      payments: (invoice.payments ?? []).map((entry) => ({ amount: entry.amount, at: entry.at.toISOString(), byName: entry.byName })),
    };
  });
  const invoiced = round(rows.reduce((sum, row) => sum + row.amount, 0));
  const collected = round(rows.reduce((sum, row) => sum + row.collected, 0));
  const contractValue = round(project.approvedContractValue ?? 0);
  const quotationApproved = contractValue > 0;
  const pending = round(invoiced - collected);
  return {
    currency: (CURRENCIES as readonly string[]).includes(project.currency ?? "") ? (project.currency as StudioCurrency) : "EGP",
    contractValue,
    quotationApproved,
    invoiced,
    collected,
    pending,
    // Once the client approves the quotation, the whole contract is money to collect, invoiced or not.
    stillToCollect: quotationApproved ? round(Math.max(0, contractValue - collected)) : pending,
    notYetInvoiced: round(Math.max(0, contractValue - invoiced)),
    overInvoiced: quotationApproved ? round(Math.max(0, invoiced - contractValue)) : 0,
    invoices: rows,
    canManage: canViewFinance(user),
  };
}

/** Invoices are issued against the approved quotation, never beyond it. */
export function assertWithinContract(contract: number, alreadyInvoiced: number, amount: number) {
  if (contract <= 0) {
    throw new HttpError(400, "Approve the client's quotation first. Invoices are issued against the approved contract value");
  }
  if (alreadyInvoiced + amount > contract + 0.005) {
    throw new HttpError(400, `That is more than the ${round(Math.max(0, contract - alreadyInvoiced))} still left to invoice on the approved quotation`);
  }
}

/** Used by the older invoice form so it follows the same rule. */
export async function assertCanInvoice(projectId: string, amount: number) {
  await connectDB();
  if (!Types.ObjectId.isValid(projectId)) throw new HttpError(404, "Project not found");
  const project = (await Project.findById(projectId).select("approvedContractValue").lean()) as ProjectLite | null;
  if (!project) throw new HttpError(404, "Project not found");
  const existing = await Invoice.find({ projectId: new Types.ObjectId(projectId), status: { $ne: "not_invoiced" } }).select("amount").lean();
  assertWithinContract(round(project.approvedContractValue ?? 0), round(existing.reduce((sum, invoice) => sum + invoice.amount, 0)), round(Number(amount) || 0));
}

export type ClientInvoiceInput = { title: string; percent?: number | null; amount?: number | null; dueDate?: string | null };

/** Bills the client for a share of the contract (a percentage) or for a fixed amount. */
export async function issueClientInvoice(projectId: string, input: ClientInvoiceInput, user: SessionUser) {
  await connectDB();
  requireManager(user);
  const project = await loadProject(projectId, user);
  const title = input.title?.trim() ?? "";
  if (!title || title.length > 160) throw new HttpError(400, "Name the invoice in up to 160 characters, for example 50% deposit");
  const contract = round(project.approvedContractValue ?? 0);
  if (contract <= 0) {
    throw new HttpError(400, "Approve the client's quotation first. Invoices are issued against the approved contract value");
  }
  const percent = input.percent == null ? null : Number(input.percent);
  let amount: number;
  if (percent != null) {
    if (!Number.isFinite(percent) || percent <= 0 || percent > 100) throw new HttpError(400, "Enter a percentage between 1 and 100");
    amount = round((contract * percent) / 100);
  } else {
    amount = round(Number(input.amount));
  }
  if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, "Enter an amount greater than zero");

  const existing = await Invoice.find({ projectId: project._id, status: { $ne: "not_invoiced" } }).select("amount").lean();
  const invoiced = round(existing.reduce((sum, invoice) => sum + invoice.amount, 0));
  assertWithinContract(contract, invoiced, amount);
  let dueDate: Date | null = null;
  if (input.dueDate) {
    dueDate = new Date(input.dueDate);
    if (Number.isNaN(dueDate.getTime())) throw new HttpError(400, "Enter a valid due date");
  }

  const total = await Invoice.countDocuments({ projectId: project._id });
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const invoice = await createClientInvoice({
        projectId,
        invoiceNumber: `${project.code}-INV-${String(total + attempt).padStart(2, "0")}`,
        milestoneTitle: title,
        amount,
        percentage: percent ?? (contract > 0 ? round((amount / contract) * 100) : undefined),
        dueDate,
        status: "invoiced",
      });
      return { id: String(invoice._id), invoiceNumber: invoice.invoiceNumber, amount };
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  throw new HttpError(409, "Could not number the invoice. Try again");
}

/** Records money received from the client: all that is pending, a percentage of the invoice, or an amount. */
export async function collectClientPayment(invoiceId: string, payment: PaymentInput, user: SessionUser) {
  await connectDB();
  requireManager(user);
  if (!Types.ObjectId.isValid(invoiceId)) throw new HttpError(404, "Invoice not found");
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice || invoice.status === "not_invoiced") throw new HttpError(404, "Invoice not found");
  const paidSoFar = Math.min(invoice.amount, collectedOf(invoice));
  const amount = paymentAmount(payment, invoice.amount, round(invoice.amount - paidSoFar));
  const now = new Date();
  invoice.payments = [...(invoice.payments ?? []), { amount, at: now, byName: user.name }];
  invoice.amountPaid = round(paidSoFar + amount);
  if (isCleared(invoice.amount, invoice.amountPaid)) {
    invoice.status = "paid";
    invoice.paidAt = now;
  } else {
    invoice.status = "partially_paid";
  }
  await invoice.save();
  return { ok: true, projectId: String(invoice.projectId), remaining: round(invoice.amount - invoice.amountPaid) };
}
