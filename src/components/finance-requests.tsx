import { PaymentForm } from "@/components/payment-form";
import { SubmitButton } from "@/components/submit-button";
import {
  FINANCE_REQUEST_STATUS_LABELS,
  financeRequestNeedsSettlement,
  type FinanceRequestRecord,
  type FinanceRequestStatus,
} from "@/lib/domain";
import { formatDate, formatMoney } from "@/lib/format";
import { reviewFinanceRequestAction, settleFinanceRequestAction } from "@/app/actions/finance-requests";

const STATUS_BADGE: Record<FinanceRequestStatus, string> = {
  pending: "badge-at-risk",
  approved: "badge-good",
  declined: "badge-danger",
};

const SHORT_KIND: Record<FinanceRequestRecord["kind"], string> = {
  supplier_quotation: "Supplier quotation",
  supplier_payment: "Pay supplier",
  petty_cash: "Petty cash",
};

export function SettlementBadge({ request }: { request: FinanceRequestRecord }) {
  if (!financeRequestNeedsSettlement(request.kind) || request.status === "declined") return null;
  if (request.settled) {
    return <span className="badge badge-good">Settled{request.settledAt ? ` · ${formatDate(request.settledAt)}` : ""}</span>;
  }
  if (request.settledAmount > 0) {
    return <span className="badge badge-info">Partly settled · {formatMoney(request.settledAmount, request.currency)} of {formatMoney(request.amount, request.currency)}</span>;
  }
  return <span className="badge">Not settled</span>;
}

export function FinanceRequestList({
  requests,
  returnTo,
  showProject = false,
  emptyText,
}: {
  requests: FinanceRequestRecord[];
  returnTo: string;
  showProject?: boolean;
  emptyText: string;
}) {
  if (requests.length === 0) {
    return (
      <div className="fin-empty">
        <p>{emptyText}</p>
      </div>
    );
  }

  return (
    <ul className="fin-list">
      {requests.map((request) => {
        const awaitingReview = request.canReview && request.status === "pending";
        const awaitingSettlement =
          request.canReview && request.status === "approved" && !request.settled && financeRequestNeedsSettlement(request.kind);
        const partlyPaid = request.status === "approved" && !request.settled && request.settledAmount > 0;
        return (
          <li key={request.id} className="fin-row">
            <div className="fin-main">
              <p className="fin-kind">
                {showProject ? <span>{request.projectCode} · {request.projectName} · </span> : null}
                {SHORT_KIND[request.kind]}
              </p>
              <h3 className="fin-title">{request.title}</h3>
              <p className="fin-meta">
                {request.supplierName ? `${request.supplierName} · ` : ""}
                Requested by {request.requestedByName || "a team member"} · {formatDate(request.requestedAt)}
                {request.linkUrl ? (
                  <>
                    {" · "}
                    <a href={request.linkUrl} target="_blank" rel="noopener noreferrer">
                      {request.kind === "supplier_quotation" ? "View quotation" : "View invoice"} ↗
                    </a>
                  </>
                ) : null}
              </p>
              {request.notes ? <p className="fin-note">{request.notes}</p> : null}
              {request.status !== "pending" && request.reviewNote ? (
                <p className="fin-note">
                  {request.reviewedByName ? `${request.reviewedByName}: ` : ""}
                  {request.reviewNote}
                </p>
              ) : null}
              {request.payments.length > 0 ? (
                <details className="fin-history">
                  <summary>Payments so far ({request.payments.length})</summary>
                  <ul>
                    {request.payments.map((payment, index) => (
                      <li key={`${payment.at}-${index}`}>
                        {formatMoney(payment.amount, request.currency)} · {formatDate(payment.at)}
                        {payment.byName ? ` · recorded by ${payment.byName}` : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>

            <div className="fin-side">
              <strong className="fin-amount">{formatMoney(request.amount, request.currency)}</strong>
              <div className="fin-badges">
                <span className={`badge ${STATUS_BADGE[request.status]}`}>{FINANCE_REQUEST_STATUS_LABELS[request.status]}</span>
                <SettlementBadge request={request} />
              </div>
              {partlyPaid ? <p className="fin-pending">{formatMoney(request.remainingAmount, request.currency)} still pending</p> : null}

              {awaitingReview ? (
                <div className="fin-actions">
                  <form action={reviewFinanceRequestAction}>
                    <input type="hidden" name="requestId" value={request.id} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <input type="hidden" name="decision" value="approved" />
                    <SubmitButton variant="success">Approve</SubmitButton>
                  </form>
                  <details className="fin-decline">
                    <summary className="btn btn-ghost">Decline</summary>
                    <form action={reviewFinanceRequestAction} className="stack">
                      <input type="hidden" name="requestId" value={request.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <input type="hidden" name="decision" value="declined" />
                      <label className="field">
                        <span>Reason</span>
                        <textarea className="textarea" name="note" rows={2} maxLength={1000} required />
                      </label>
                      <SubmitButton variant="ghost">Decline request</SubmitButton>
                    </form>
                  </details>
                </div>
              ) : null}

              {awaitingSettlement ? (
                <PaymentForm
                  action={settleFinanceRequestAction}
                  hidden={{ requestId: request.id, returnTo }}
                  total={request.amount}
                  remaining={request.remainingAmount}
                  currency={request.currency}
                  openLabel={partlyPaid ? "Settle more" : "Mark as settled"}
                  question="How much was settled?"
                  submitLabel="Record settlement"
                />
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
