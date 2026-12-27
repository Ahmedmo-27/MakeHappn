import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { ProposalEditor } from "@/components/proposal-editor";
import { SummaryItem, SummaryText } from "@/components/setup-summary";
import { SubmitButton } from "@/components/submit-button";
import { saveProposalAction, setProposalStatusAction } from "@/app/actions/proposals";
import {
  PROJECT_PROPOSAL_STATUS_LABELS,
  PROJECT_PROPOSAL_TRANSITIONS,
  type ProjectProposalStatus,
} from "@/lib/domain";
import { formatCurrency, formatDate, formatDateTime, readMessage, toDateInput } from "@/lib/format";
import { canManageProject, canViewFinancials } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getProjectById } from "@/services/projects";
import { getProjectProposal } from "@/services/proposals";

const STEPS: ProjectProposalStatus[] = ["draft", "sent", "negotiating", "approved"];
const STATUS_BADGE: Record<ProjectProposalStatus, string> = {
  draft: "",
  sent: "badge-info",
  negotiating: "badge-at-risk",
  approved: "badge-good",
  declined: "badge-danger",
};

export default function ProjectProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading proposal" />}>
      <ProposalTab params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProposalTab({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const project = await getProjectById(id);
  if (!project) notFound();

  const flash = readMessage(query);
  if (!canViewFinancials(user, project)) {
    return (
      <>
        <Banner error={flash.error} notice={flash.notice} />
        <div className="empty">
          <p>Proposal pricing is private</p>
          <p className="hint">Only the project lead, the founder, executives and finance can see a client&apos;s quotation.</p>
        </div>
      </>
    );
  }

  const proposal = await getProjectProposal(id);
  const canEdit = canManageProject(user, project);
  const status = proposal?.status ?? null;
  const editable = canEdit && (!proposal || status === "draft" || status === "sent" || status === "negotiating");
  const next = status ? PROJECT_PROPOSAL_TRANSITIONS[status] : [];
  const currency = proposal?.currency ?? project.currency ?? "USD";
  const isRevision = status === "sent" || status === "negotiating";
  const editing = editable && (!proposal || query.edit === "1");
  const client = project.clientId as { brandName?: string; name?: string } | null;
  const respondable = canEdit && proposal && next.length > 0;
  const current = proposal?.current ?? null;

  return (
    <div className="stack" style={{ gap: "1.25rem" }}>
      <Banner error={flash.error} notice={flash.notice} />

      <section className="card stack" style={{ gap: "1rem" }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h2 style={{ margin: 0 }}>Client proposal</h2>
            <p className="hint" style={{ margin: "0.25rem 0 0" }}>
              For {client?.brandName || client?.name || "the client"}
            </p>
          </div>
          {status ? (
            <span className={`badge ${STATUS_BADGE[status]}`}>{PROJECT_PROPOSAL_STATUS_LABELS[status]}</span>
          ) : (
            <span className="badge">Not started</span>
          )}
        </div>

        <ol className="steps" aria-label="Proposal progress">
          {STEPS.map((step, index) => {
            const currentIndex = status === "declined" || !status ? -1 : STEPS.indexOf(status);
            const state = status === step ? "current" : index < currentIndex ? "done" : "";
            return (
              <li key={step} className={`step ${state}`} aria-current={status === step ? "step" : undefined}>
                {PROJECT_PROPOSAL_STATUS_LABELS[step]}
              </li>
            );
          })}
          {status === "declined" ? (
            <li className="step current is-danger" aria-current="step">Declined</li>
          ) : null}
        </ol>

        {proposal ? (
          <dl className="facts">
            <div><dt>Current quotation</dt><dd>{formatCurrency(proposal.total, proposal.currency)}</dd></div>
            <div><dt>Revision</dt><dd>{current?.number ?? 1}</dd></div>
            <div><dt>Sent</dt><dd>{proposal.sentAt ? formatDate(proposal.sentAt) : "Not yet"}</dd></div>
            <div><dt>Valid until</dt><dd>{proposal.validUntil ? formatDate(proposal.validUntil) : "—"}</dd></div>
          </dl>
        ) : null}

        {proposal?.decisionNote && (status === "approved" || status === "declined") ? (
          <p className="hint" style={{ maxWidth: "none", margin: 0 }}><strong>Client decision:</strong> {proposal.decisionNote}</p>
        ) : null}

        {respondable && !editing ? (
          <form action={setProposalStatusAction} className="stack" style={{ gap: "0.75rem" }}>
            <input type="hidden" name="projectId" value={id} />
            <div className="form-actions">
              {next.includes("sent") ? (
                <button type="submit" name="status" value="sent" className="btn btn-primary">
                  {status === "negotiating" ? "Send quotation again" : "Mark as sent to client"}
                </button>
              ) : null}
              {next.includes("negotiating") ? (
                <button type="submit" name="status" value="negotiating" className="btn btn-ghost">
                  {status === "declined" ? "Reopen negotiation" : "Client wants to negotiate"}
                </button>
              ) : null}
              {next.includes("approved") ? (
                <button type="submit" name="status" value="approved" className="btn btn-success">Approved by client</button>
              ) : null}
              {next.includes("declined") ? (
                <button type="submit" name="status" value="declined" className="btn btn-danger">Declined by client</button>
              ) : null}
            </div>
            <details className="disclosure">
              <summary>Add a note about the client&apos;s response <span className="muted">(needed if declined)</span></summary>
              <div className="form-group" style={{ marginTop: "0.75rem" }}>
                <label htmlFor="decision-note" className="sr-only">Note</label>
                <textarea id="decision-note" name="note" rows={2} maxLength={1000} className="textarea" placeholder="What did the client say?" />
              </div>
            </details>
          </form>
        ) : null}
      </section>

      {proposal && !editing ? (
        <section className="card stack" style={{ gap: "1rem" }}>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0 }}>Quotation</h2>
            {editable ? (
              <Link className="btn btn-primary" href={`/projects/${id}/proposal?edit=1`}>
                {status === "draft" ? "Edit quotation" : "Update quotation"}
              </Link>
            ) : null}
          </div>

          <details className="disclosure" open>
            <summary>Items ({current?.lines.length ?? 0}) · {formatCurrency(proposal.total, proposal.currency)}</summary>
            <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
              <table className="data-table">
                <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
                <tbody>
                  {(current?.lines ?? []).map((line, index) => (
                    <tr key={index}>
                      <td>{line.description}</td>
                      <td>{line.quantity}</td>
                      <td>{formatCurrency(line.unitAmount, proposal.currency)}</td>
                      <td>{formatCurrency(line.quantity * line.unitAmount, proposal.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(current?.discountPercent ?? 0) > 0 ? <p className="hint">Includes a {current?.discountPercent}% discount.</p> : null}
          </details>

          <details className="disclosure" open>
            <summary>Scope and payment terms</summary>
            <dl className="ps-list" style={{ marginTop: "0.75rem" }}>
              <SummaryItem label="What the quotation covers"><SummaryText value={proposal.scopeSummary} empty="Not added" /></SummaryItem>
              <SummaryItem label="Payment terms"><SummaryText value={proposal.paymentTerms} empty="Not added" /></SummaryItem>
            </dl>
          </details>

          {proposal.portfolio.length ? (
            <details className="disclosure">
              <summary>Portfolio ({proposal.portfolio.length})</summary>
              <ul className="ps-tags" style={{ marginTop: "0.75rem" }}>
                {proposal.portfolio.map((item, index) => (
                  <li key={index}>
                    {item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title} ↗</a> : item.title}
                    {item.note ? <span className="muted"> · {item.note}</span> : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          {!editable ? (
            <p className="hint" style={{ maxWidth: "none", margin: 0 }}>
              {status === "approved"
                ? "This proposal is approved and locked."
                : status === "declined"
                  ? "Reopen the negotiation to change the proposal."
                  : "Only the project lead or the owner can edit the proposal."}
            </p>
          ) : null}
        </section>
      ) : !proposal && !canEdit ? (
        <div className="empty">
          <p>No quotation yet</p>
          <p className="hint">The project lead has not created the proposal.</p>
        </div>
      ) : (
        <form action={saveProposalAction} className="card stack" style={{ gap: "1.25rem" }}>
          <input type="hidden" name="projectId" value={id} />
          <div>
            <h2 style={{ margin: 0 }}>{status === "negotiating" ? "Update the quotation" : "Quotation & portfolio"}</h2>
            {status === "negotiating" ? (
              <p className="hint" style={{ margin: "0.25rem 0 0" }}>Make the changes the client asked for. The earlier version stays in the history.</p>
            ) : null}
          </div>

          <ProposalEditor
            key={`${current?.number ?? 0}-${status ?? "new"}`}
            initialLines={current?.lines ?? []}
            initialPortfolio={proposal?.portfolio ?? []}
            currency={currency}
            discountPercent={current?.discountPercent ?? 0}
            disabled={false}
          />

          <div className="form-group">
            <label htmlFor="scopeSummary">What the quotation covers</label>
            <textarea
              id="scopeSummary"
              name="scopeSummary"
              rows={4}
              maxLength={3000}
              className="textarea"
              placeholder="Describe what will be delivered, and anything that is not included"
              defaultValue={proposal?.scopeSummary ?? ""}
            />
          </div>
          <div className="form-row form-row-2">
            <div className="form-group">
              <label htmlFor="paymentTerms">Payment terms</label>
              <input
                id="paymentTerms"
                name="paymentTerms"
                className="input"
                maxLength={1000}
                placeholder="e.g. 50% deposit, 50% on delivery"
                defaultValue={proposal?.paymentTerms ?? ""}
              />
            </div>
            <div className="form-group">
              <label htmlFor="validUntil">Valid until</label>
              <input
                id="validUntil"
                name="validUntil"
                type="date"
                className="input"
                defaultValue={proposal?.validUntil ? toDateInput(proposal.validUntil) : ""}
              />
            </div>
          </div>

          {isRevision ? (
            <div className="form-group">
              <label htmlFor="revisionNote">What changed? <span className="muted">(optional, shown in the history)</span></label>
              <input id="revisionNote" name="revisionNote" className="input" maxLength={500} placeholder="e.g. Client asked to lower the price" />
            </div>
          ) : null}

          <div className="form-actions">
            {isRevision ? (
              <>
                <SubmitButton name="intent" value="send">Save and send to client</SubmitButton>
                <SubmitButton variant="ghost" name="intent" value="save">Save without sending</SubmitButton>
              </>
            ) : (
              <SubmitButton>{!proposal ? "Create proposal draft" : "Save draft"}</SubmitButton>
            )}
            {proposal ? <Link className="btn btn-ghost" href={`/projects/${id}/proposal`}>Cancel</Link> : null}
          </div>
        </form>
      )}

      {proposal && proposal.revisions.length > 0 ? (
        <section className="card stack" style={{ gap: "0.85rem" }}>
          <h2 style={{ margin: 0 }}>History</h2>
          <details className="disclosure">
            <summary>Quotation versions ({proposal.revisions.length})</summary>
            <ul className="revision-list" style={{ marginTop: "0.75rem" }}>
              {[...proposal.revisions].reverse().map((revision) => (
                <li key={revision.number}>
                  <details className="disclosure" style={{ margin: 0 }}>
                    <summary>
                      <strong>Version {revision.number}</strong>
                      <span>{formatCurrency(revision.total, proposal.currency)}</span>
                      <span className="muted">
                        {revision.createdAt ? formatDateTime(revision.createdAt) : ""}
                        {revision.createdByName ? ` · ${revision.createdByName}` : ""}
                      </span>
                    </summary>
                    {revision.note ? <p className="hint">{revision.note}</p> : null}
                    <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
                      <table className="data-table">
                        <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
                        <tbody>
                          {revision.lines.map((line, index) => (
                            <tr key={index}>
                              <td>{line.description}</td>
                              <td>{line.quantity}</td>
                              <td>{formatCurrency(line.unitAmount, proposal.currency)}</td>
                              <td>{formatCurrency(line.quantity * line.unitAmount, proposal.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {revision.discountPercent > 0 ? <p className="hint">Includes a {revision.discountPercent}% discount.</p> : null}
                  </details>
                </li>
              ))}
            </ul>
          </details>

          <details className="disclosure">
            <summary>Activity ({proposal.events.length})</summary>
            <ul className="activity-list" style={{ marginTop: "0.75rem" }}>
              {[...proposal.events].reverse().map((event, index) => (
                <li key={index}>
                  <strong>{event.action}</strong>
                  <span className="muted">
                    {event.at ? formatDateTime(event.at) : ""}
                    {event.byName ? ` · ${event.byName}` : ""}
                  </span>
                  {event.note ? <span>{event.note}</span> : null}
                </li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  );
}
