import assert from "node:assert/strict";
import test from "node:test";
import mongoose, { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import type { SessionUser } from "@/lib/permissions";
import { FinanceRequest } from "@/models/FinanceRequest";
import { Invoice } from "@/models/Invoice";
import { Project } from "@/models/Project";
import { Expense } from "@/models/StudioOps";
import { assertCanInvoice, collectClientPayment, getClientCollections, issueClientInvoice } from "@/services/client-collections";
import {
  createFinanceRequest,
  getProjectFinance,
  listFinanceInbox,
  reviewFinanceRequest,
  settleFinanceRequest,
} from "@/services/finance-requests";

test("project finance requests: petty cash from the team, supplier requests from the lead, settlement tracked", async () => {
  await connectDB();
  const leadId = new Types.ObjectId();
  const memberId = new Types.ObjectId();
  const otherMemberId = new Types.ObjectId();
  const projectId = new Types.ObjectId();
  const user = (id: Types.ObjectId, name: string, extra: Partial<SessionUser> = {}): SessionUser =>
    ({ id: String(id), name, email: `${id}@example.invalid`, role: "member", teamId: null, ...extra });
  const lead = user(leadId, "Finance test lead");
  const member = user(memberId, "Finance test member");
  const otherMember = user(otherMemberId, "Finance test colleague");
  const owner = user(new Types.ObjectId(), "Finance test owner", { role: "owner" });
  const outsider = user(new Types.ObjectId(), "Finance test outsider");
  try {
    await Project.create({
      _id: projectId, code: `FIN-TEST-${projectId}`, name: "Finance fixture", clientId: new Types.ObjectId(),
      projectLeadId: leadId, teamUserIds: [memberId, otherMemberId], products: ["brand_design"], currency: "USD", approvedContractValue: 10000,
    });
    const petty = { kind: "petty_cash", title: "Taxi and printing", amount: 250 };
    await assert.rejects(createFinanceRequest(String(projectId), petty, outsider), /Project not found/);
    await assert.rejects(createFinanceRequest(String(projectId), { ...petty, amount: 0 }, member), /greater than zero/);
    const pettyRequest = await createFinanceRequest(String(projectId), petty, member);
    assert.equal(pettyRequest.status, "pending");
    assert.equal(pettyRequest.settled, false);
    assert.equal(pettyRequest.currency, "USD");

    const supplier = { kind: "supplier_payment", title: "Printing deposit", supplierName: "Print House", amount: 1000 };
    await assert.rejects(createFinanceRequest(String(projectId), supplier, member), /project lead or finance/);
    await assert.rejects(createFinanceRequest(String(projectId), { ...supplier, supplierName: "" }, lead), /supplier's name/);
    await assert.rejects(createFinanceRequest(String(projectId), { kind: "supplier_quotation", title: "Backdrop", supplierName: "Build Co", amount: 5000 }, lead), /link to the supplier's quotation/);
    await assert.rejects(createFinanceRequest(String(projectId), { kind: "supplier_quotation", title: "Backdrop", supplierName: "Build Co", amount: 5000, linkUrl: "javascript:alert(1)" }, lead), /https/);
    const quotation = await createFinanceRequest(String(projectId), { kind: "supplier_quotation", title: "Backdrop", supplierName: "Build Co", amount: 5000, linkUrl: "https://example.com/quote.pdf" }, lead);
    const payment = await createFinanceRequest(String(projectId), supplier, lead);

    const memberView = await getProjectFinance(String(projectId), member);
    assert.deepEqual(memberView.requests.map((request) => request.id), [pettyRequest.id], "Members only see their own requests");
    assert.equal((await getProjectFinance(String(projectId), otherMember)).requests.length, 0);
    const leadView = await getProjectFinance(String(projectId), lead);
    assert.equal(leadView.requests.length, 3);
    assert.equal(leadView.totals.pendingReview, 3);
    assert.equal(leadView.canReview, false);

    await assert.rejects(reviewFinanceRequest(pettyRequest.id, "approved", "", lead), /founder, executives or finance/);
    await assert.rejects(reviewFinanceRequest(pettyRequest.id, "declined", "", owner), /Say why/);
    await assert.rejects(settleFinanceRequest(pettyRequest.id, { mode: "full" }, owner), /Approve the request/);
    await reviewFinanceRequest(pettyRequest.id, "approved", "", owner);
    await assert.rejects(reviewFinanceRequest(pettyRequest.id, "approved", "", owner), /already been reviewed/);
    await reviewFinanceRequest(quotation.id, "approved", "Best price", owner);
    await assert.rejects(settleFinanceRequest(quotation.id, { mode: "full" }, owner), /not settled/);

    assert.equal((await getProjectFinance(String(projectId), lead)).totals.pettyCashUnsettled, 250);
    const inbox = await listFinanceInbox(owner);
    const inboxIds = inbox.map((request) => request.id);
    assert(inboxIds.includes(pettyRequest.id) && inboxIds.includes(payment.id));
    assert(!inboxIds.includes(quotation.id), "Approved quotations need no further action");

    await settleFinanceRequest(pettyRequest.id, { mode: "percent", percent: 40 }, owner);
    let partly = (await getProjectFinance(String(projectId), member)).requests[0];
    assert.equal(partly.settled, false, "A part payment does not settle the request");
    assert.equal(partly.settledAmount, 100);
    assert.equal(partly.remainingAmount, 150);
    assert.equal(partly.payments.length, 1);
    assert.equal((await getProjectFinance(String(projectId), lead)).totals.pettyCashSettled, 100);
    assert.equal((await getProjectFinance(String(projectId), lead)).totals.pettyCashUnsettled, 150);
    assert((await listFinanceInbox(owner)).some((request) => request.id === pettyRequest.id), "A partly settled request stays in the inbox");
    await assert.rejects(settleFinanceRequest(pettyRequest.id, { mode: "amount", amount: 200 }, owner), /more than the 150 still pending/);
    await assert.rejects(settleFinanceRequest(pettyRequest.id, { mode: "percent", percent: 0 }, owner), /between 1 and 100/);
    await settleFinanceRequest(pettyRequest.id, { mode: "full" }, owner);
    await assert.rejects(settleFinanceRequest(pettyRequest.id, { mode: "full" }, owner), /already settled/);
    partly = (await getProjectFinance(String(projectId), member)).requests[0];
    assert.equal(partly.settled, true);
    assert.equal(partly.remainingAmount, 0);
    assert.equal((await getProjectFinance(String(projectId), lead)).totals.pettyCashSettled, 250);
    assert.equal(await Expense.countDocuments({ projectId }), 2, "Each payment is recorded as its own project expense");
    assert.equal((await Project.findById(projectId).lean())?.actualTotalCost, 250);

    await assert.rejects(issueClientInvoice(String(projectId), { title: "Deposit", percent: 50 }, lead), /founder, executives or finance/);
    await assert.rejects(issueClientInvoice(String(projectId), { title: "Too much", amount: 12000 }, owner), /still left to invoice/);
    const invoice = await issueClientInvoice(String(projectId), { title: "50% deposit", percent: 50 }, owner);
    assert.equal(invoice.amount, 5000);
    await assert.rejects(collectClientPayment(invoice.id, { mode: "full" }, lead), /founder, executives or finance/);
    await collectClientPayment(invoice.id, { mode: "percent", percent: 40 }, owner);
    let collections = await getClientCollections(String(projectId), lead);
    assert.equal(collections.collected, 2000);
    assert.equal(collections.pending, 3000);
    assert.equal(collections.stillToCollect, 8000, "The approved quotation minus what was collected is still to collect");
    assert.equal(collections.quotationApproved, true);
    assert.equal(collections.overInvoiced, 0);
    assert.equal(collections.notYetInvoiced, 5000);
    assert.equal(collections.invoices[0].status, "partially_paid");
    assert.equal(collections.canManage, false);
    await assert.rejects(collectClientPayment(invoice.id, { mode: "amount", amount: 4000 }, owner), /more than the 3000 still pending/);
    await collectClientPayment(invoice.id, { mode: "full" }, owner);
    collections = await getClientCollections(String(projectId), owner);
    assert.equal(collections.invoices[0].status, "paid");
    assert.equal(collections.pending, 0);
    assert.equal(collections.invoices[0].payments.length, 2);
    await assert.rejects(collectClientPayment(invoice.id, { mode: "full" }, owner), /Nothing is pending/);
    assert.equal((await getClientCollections(String(projectId), owner)).stillToCollect, 5000);

    await assert.rejects(assertCanInvoice(String(projectId), 6000), /still left to invoice/);
    await Project.updateOne({ _id: projectId }, { $set: { approvedContractValue: 0 } });
    await assert.rejects(issueClientInvoice(String(projectId), { title: "No quotation", amount: 100 }, owner), /Approve the client's quotation first/);
    await assert.rejects(assertCanInvoice(String(projectId), 100), /Approve the client's quotation first/);
    assert.equal((await getClientCollections(String(projectId), owner)).quotationApproved, false);
  } finally {
    await Promise.all([
      FinanceRequest.deleteMany({ projectId }),
      Expense.deleteMany({ projectId }),
      Invoice.deleteMany({ projectId }),
      Project.deleteMany({ _id: projectId }),
    ]);
    await mongoose.disconnect();
  }
});
