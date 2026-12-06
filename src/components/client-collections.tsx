import { PaymentForm } from "@/components/payment-form";
import { SubmitButton } from "@/components/submit-button";
import type { ClientCollections } from "@/lib/domain";
import { formatDate, formatMoney } from "@/lib/format";
import { collectClientPaymentAction, issueClientInvoiceAction } from "@/app/actions/finance-requests";

function collectionBadge(invoice: ClientCollections["invoices"][number]) {
  if (invoice.remaining <= 0) return { className: "badge-good", text: "Paid in full" };
  if (invoice.collected > 0) {
    const share = Math.round((invoice.collected / invoice.amount) * 100);
    return { className: "badge-info", text: `${share}% collected` };
  }
  return { className: invoice.status === "overdue" ? "badge-danger" : "", text: invoice.status === "overdue" ? "Overdue · nothing collected" : "Nothing collected yet" };
}

/** What the client has been billed and what has actually come in, with full or part payments. */
export function ClientCollectionsPanel({ data, projectId, returnTo }: { data: ClientCollections; projectId: string; returnTo: string }) {
  const money = (value: number) => formatMoney(value, data.currency);
  const tiles = [
    { label: "Approved quotation", value: data.quotationApproved ? money(data.contractValue) : "Not approved yet", warn: false },
    { label: "Invoiced", value: money(data.invoiced), warn: false },
    { label: "Collected", value: money(data.collected), warn: false },
    { label: "Still to collect", value: money(data.stillToCollect), warn: data.stillToCollect > 0 },
    { label: "Not invoiced yet", value: money(data.notYetInvoiced), warn: false },
  ];

  return (
    <section className="panel stack" style={{ gap: "1rem" }} aria-label="Client payments">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h3 style={{ margin: 0 }}>Client payments</h3>
          <p className="hint" style={{ marginTop: "0.25rem" }}>
            {data.quotationApproved
              ? `The approved quotation of ${money(data.contractValue)} is what we collect from the client. Bill it in parts and record what comes in, in full or as a percentage.`
              : "Once the client approves the quotation, its total appears here as money to collect."}
          </p>
        </div>
        {data.canManage && data.quotationApproved ? (
          <details className="fin-pay fin-issue">
            <summary className="btn btn-ghost">+ Issue an invoice</summary>
            <form action={issueClientInvoiceAction} className="fin-pay-form">
              <input type="hidden" name="projectId" value={projectId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <label className="field">
                <span>What is it for? *</span>
                <input className="input" name="title" required maxLength={160} placeholder="e.g. 50% deposit" />
              </label>
              <div className="fin-pay-two">
                <label className="field">
                  <span>Percentage of the contract</span>
                  <input className="input" name="percent" type="number" inputMode="decimal" min="0.01" max="100" step="any" placeholder="50" />
                </label>
                <label className="field">
                  <span>or a fixed amount ({data.currency})</span>
                  <input className="input" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" />
                </label>
              </div>
              <p className="hint">
                Fill one of them. If both are filled the percentage is used. {money(data.notYetInvoiced)} is still left to invoice.
              </p>
              <label className="field">
                <span>Due date</span>
                <input className="input" name="dueDate" type="date" />
              </label>
              <div><SubmitButton>Issue invoice</SubmitButton></div>
            </form>
          </details>
        ) : null}
      </div>

      {data.overInvoiced > 0 ? (
        <p className="fin-warning" role="alert">
          Invoices total {money(data.invoiced)}, which is {money(data.overInvoiced)} more than the approved quotation of {money(data.contractValue)}.
          Check the invoices below, or update the quotation if the agreed price changed.
        </p>
      ) : null}

      <div className="fin-tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className={`fin-tile${tile.warn ? " is-warn" : ""}`}>
            <span>{tile.label}</span>
            <strong>{tile.value}</strong>
          </div>
        ))}
      </div>

      {data.invoices.length === 0 ? (
        <div className="fin-empty"><p>No invoices have been issued to the client yet.</p></div>
      ) : (
        <ul className="fin-list">
          {data.invoices.map((invoice) => {
            const badge = collectionBadge(invoice);
            return (
              <li key={invoice.id} className="fin-row">
                <div className="fin-main">
                  <p className="fin-kind">{invoice.invoiceNumber}{invoice.percentage ? ` · ${Math.round(invoice.percentage * 100) / 100}% of the contract` : ""}</p>
                  <h3 className="fin-title">{invoice.title}</h3>
                  <p className="fin-meta">{invoice.dueDate ? `Due ${formatDate(invoice.dueDate)}` : "No due date"}</p>
                  {invoice.payments.length > 0 ? (
                    <details className="fin-history">
                      <summary>Payments received ({invoice.payments.length})</summary>
                      <ul>
                        {invoice.payments.map((payment, index) => (
                          <li key={`${payment.at}-${index}`}>
                            {money(payment.amount)} · {formatDate(payment.at)}
                            {payment.byName ? ` · recorded by ${payment.byName}` : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
                <div className="fin-side">
                  <strong className="fin-amount">{money(invoice.amount)}</strong>
                  <div className="fin-badges">
                    <span className={`badge ${badge.className}`}>{badge.text}</span>
                  </div>
                  {invoice.collected > 0 && invoice.remaining > 0 ? (
                    <p className="fin-pending">{money(invoice.collected)} collected · {money(invoice.remaining)} still pending</p>
                  ) : null}
                  {data.canManage && invoice.remaining > 0 ? (
                    <PaymentForm
                      action={collectClientPaymentAction}
                      hidden={{ invoiceId: invoice.id, returnTo }}
                      total={invoice.amount}
                      remaining={invoice.remaining}
                      currency={data.currency}
                      openLabel={invoice.collected > 0 ? "Record more" : "Record payment"}
                      question="How much did the client pay?"
                      submitLabel="Record payment"
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
