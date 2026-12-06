import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { formatDate, formatMoney, readMessage } from "@/lib/format";
import { orEmpty } from "@/lib/db";
import { canViewFinance } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getSales, type SalesRow } from "@/services/proposals";
import { financeSnapshot } from "@/services/studio-ops";

/** Totals per currency, e.g. "EGP 12,000 · USD 3,000". Currencies are never added together. */
function byCurrency(rows: SalesRow[], pick: (row: SalesRow) => number) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.currency, (totals.get(row.currency) ?? 0) + pick(row));
  const parts = [...totals.entries()].filter(([, amount]) => amount !== 0).map(([code, amount]) => formatMoney(amount, code));
  return parts.length ? parts.join(" · ") : formatMoney(0, rows[0]?.currency ?? "USD");
}

export default function FinanceReceivablesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading receivables" />}>
      <FinanceReceivables searchParams={searchParams} />
    </Suspense>
  );
}

async function FinanceReceivables({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const flash = readMessage(params);

  if (!canViewFinance(user)) {
    return (
      <>
        <Banner error={flash.error} notice={flash.notice} />
        <p className="lede">Company financials are visible to the founder, executives, and finance.</p>
      </>
    );
  }

  const [sales, snapshot] = await Promise.all([
    orEmpty(() => getSales(), { rows: [] as SalesRow[], overhead: 0 }),
    orEmpty(() => financeSnapshot(), { invoices: [], bills: [], orders: [], projects: [], expenses: [] }),
  ]);
  // A project becomes receivable the moment the client approves its quotation.
  const receivable = sales.rows.filter((row) => row.contract > 0 || row.invoiced > 0);
  const toCollect = (row: SalesRow) => Math.max(0, row.contract - row.collected);

  return (
    <>
      <Banner error={flash.error} notice={flash.notice} />

      <div className="kpi-grid" style={{ marginBottom: "1.5rem" }}>
        <div className="kpi">
          <span className="kpi-label">Approved quotations</span>
          <span className="kpi-value">{byCurrency(receivable, (row) => row.contract)}</span>
          <span className="kpi-sub">Agreed with clients</span>
        </div>
        <div className="kpi is-good">
          <span className="kpi-label">Collected</span>
          <span className="kpi-value">{byCurrency(receivable, (row) => row.collected)}</span>
          <span className="kpi-sub">Received so far</span>
        </div>
        <div className="kpi is-accent">
          <span className="kpi-label">Still to collect</span>
          <span className="kpi-value">{byCurrency(receivable, toCollect)}</span>
          <span className="kpi-sub">Approved quotation minus what was collected</span>
        </div>
      </div>

      <section className="panel stack" style={{ gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <h2 style={{ margin: 0 }}>Money to collect from clients</h2>
          <p className="hint" style={{ marginTop: "0.35rem" }}>
            Each project appears here once the client approves its quotation. Open a project to invoice it and record payments.
          </p>
        </div>
        {receivable.length === 0 ? (
          <div className="fin-empty"><p>No quotation has been approved yet.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Client</th>
                  <th>Approved quotation</th>
                  <th>Invoiced</th>
                  <th>Collected</th>
                  <th>Still to collect</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {receivable.map((row) => {
                  const over = row.contract > 0 && row.invoiced > row.contract + 0.005;
                  return (
                    <tr key={row.id}>
                      <td><Link href={`/projects/${row.id}/finances`}>{row.code} · {row.name}</Link></td>
                      <td>{row.client || "—"}</td>
                      <td>{row.contract > 0 ? formatMoney(row.contract, row.currency) : "Not approved"}</td>
                      <td>{formatMoney(row.invoiced, row.currency)}</td>
                      <td>{formatMoney(row.collected, row.currency)}</td>
                      <td><strong>{row.contract > 0 ? formatMoney(toCollect(row), row.currency) : "—"}</strong></td>
                      <td>
                        {over ? (
                          <span className="badge badge-danger">Invoiced {formatMoney(row.invoiced - row.contract, row.currency)} over the quotation</span>
                        ) : row.contract > 0 && toCollect(row) === 0 ? (
                          <span className="badge badge-good">Collected in full</span>
                        ) : row.contract > 0 && row.invoiced === 0 ? (
                          <span className="badge badge-at-risk">Not invoiced yet</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Invoices</h2>
        </div>
        <div className="stack">
          {snapshot.invoices.length === 0 ? (
            <p className="muted">No invoices recorded yet.</p>
          ) : (
            snapshot.invoices.map((invoice) => {
              const project = invoice.projectId as unknown as { code?: string; currency?: string } | null;
              const currency = project?.currency ?? "USD";
              const paid = invoice.status === "paid" ? invoice.amount : invoice.amountPaid ?? 0;
              return (
                <p key={String(invoice._id)} className="muted">
                  {invoice.invoiceNumber} · {project?.code} · {formatMoney(invoice.amount, currency)}
                  {paid > 0 && paid < invoice.amount ? ` · ${formatMoney(paid, currency)} collected` : ""} · {invoice.status}
                  {invoice.dueDate ? ` · due ${formatDate(invoice.dueDate)}` : ""}
                </p>
              );
            })
          )}
        </div>
      </section>
    </>
  );
}
