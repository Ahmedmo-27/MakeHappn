import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { PROJECT_PROPOSAL_STATUS_LABELS, type ProjectProposalStatus } from "@/lib/domain";
import { orEmpty } from "@/lib/db";
import { formatCurrency, readMessage } from "@/lib/format";
import { canViewFinance } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getSales, type SalesRow } from "@/services/proposals";

const PROPOSAL_BADGE: Record<ProjectProposalStatus, string> = {
  draft: "",
  sent: "badge-info",
  negotiating: "badge-at-risk",
  approved: "badge-good",
  declined: "badge-danger",
};

/** Totals per currency, e.g. "EGP 12,000 · USD 3,000". Currencies are never added together. */
function byCurrency(rows: SalesRow[], pick: (row: SalesRow) => number) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.currency, (totals.get(row.currency) ?? 0) + pick(row));
  const parts = [...totals.entries()].filter(([, amount]) => amount !== 0).map(([code, amount]) => formatCurrency(amount, code));
  return parts.length ? parts.join(" · ") : formatCurrency(0, "USD");
}

export default function FinanceSalesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading sales" />}>
      <FinanceSales searchParams={searchParams} />
    </Suspense>
  );
}

async function FinanceSales({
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
        <p className="lede">Sales and expenses are visible to the founder, executives, and finance.</p>
      </>
    );
  }

  const { rows, overhead } = await orEmpty(() => getSales(), { rows: [] as SalesRow[], overhead: 0 });
  const approved = rows.filter((row) => row.contract > 0);
  const pipeline = rows.filter((row) => row.contract === 0 && row.quoted > 0 && row.proposalStatus !== "declined");

  return (
    <>
      <Banner error={flash.error} notice={flash.notice} />

      <div className="kpi-grid">
        <div className="kpi is-good">
          <span className="kpi-label">Sales (approved proposals)</span>
          <span className="kpi-value">{byCurrency(approved, (row) => row.contract)}</span>
          <span className="kpi-sub">{approved.length} {approved.length === 1 ? "project" : "projects"}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">In negotiation</span>
          <span className="kpi-value">{byCurrency(pipeline, (row) => row.quoted)}</span>
          <span className="kpi-sub">{pipeline.length} quoted, not yet approved</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Project expenses</span>
          <span className="kpi-value">{byCurrency(rows, (row) => row.expenses)}</span>
          <span className="kpi-sub">Supplier bills and recorded expenses</span>
        </div>
        <div className="kpi is-accent">
          <span className="kpi-label">Margin on approved sales</span>
          <span className="kpi-value">{byCurrency(approved, (row) => row.margin ?? 0)}</span>
          <span className="kpi-sub">Studio overhead (no project): {formatCurrency(overhead, "USD")}</span>
        </div>
      </div>

      <section className="stack" style={{ marginTop: "1.75rem" }}>
        <div className="section-head">
          <div>
            <h2>Sales by project</h2>
            <p>Proposal prices flow in here once a quotation is approved. Record costs under Expenses and Payables.</p>
          </div>
          <Link href="/finance/expenses" className="btn btn-ghost">Expenses <span className="arrow">→</span></Link>
        </div>

        {rows.length === 0 ? (
          <div className="empty">
            <p>No projects yet</p>
            <p className="hint">Sales appear here once a project has a proposal.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Proposal</th>
                  <th>Quoted</th>
                  <th>Approved sale</th>
                  <th>Invoiced</th>
                  <th>Collected</th>
                  <th>Expenses</th>
                  <th>Margin</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link href={`/projects/${row.id}/proposal`} className="row-link">{row.name}</Link>
                      <div className="muted" style={{ fontSize: "var(--text-xs)" }}>
                        {row.code}{row.client ? ` · ${row.client}` : ""}
                      </div>
                    </td>
                    <td>
                      {row.proposalStatus ? (
                        <span className={`badge ${PROPOSAL_BADGE[row.proposalStatus]}`}>
                          {PROJECT_PROPOSAL_STATUS_LABELS[row.proposalStatus]}
                        </span>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td>{row.quoted ? formatCurrency(row.quoted, row.currency) : "—"}</td>
                    <td>{row.contract ? <strong>{formatCurrency(row.contract, row.currency)}</strong> : "—"}</td>
                    <td>{row.invoiced ? formatCurrency(row.invoiced, row.currency) : "—"}</td>
                    <td>{row.collected ? formatCurrency(row.collected, row.currency) : "—"}</td>
                    <td>{row.expenses ? formatCurrency(row.expenses, row.currency) : "—"}</td>
                    <td className={row.margin != null && row.margin < 0 ? "danger-text" : undefined}>
                      {row.margin != null ? formatCurrency(row.margin, row.currency) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
