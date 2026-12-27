import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { ClientCollectionsPanel } from "@/components/client-collections";
import { FinanceRequestList } from "@/components/finance-requests";
import { SubmitButton } from "@/components/submit-button";
import { createFinanceRequestAction } from "@/app/actions/finance-requests";
import {
  PROJECT_PROPOSAL_STATUS_LABELS,
  isFinanceRequestKind,
  type FinanceRequestKind,
} from "@/lib/domain";
import { orEmpty } from "@/lib/db";
import { formatCurrency, formatMoney, readMessage } from "@/lib/format";
import { canViewFinancials } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getClientCollections, getProjectFinance } from "@/services/finance-requests";
import { getProjectById } from "@/services/projects";
import { getProjectProposal } from "@/services/proposals";

const FORM_COPY: Record<FinanceRequestKind, {
  heading: string;
  titleLabel: string;
  titleHint: string;
  amountLabel: string;
  linkLabel: string | null;
  linkRequired: boolean;
  supplier: boolean;
  button: string;
}> = {
  supplier_quotation: {
    heading: "Submit a supplier quotation",
    titleLabel: "What is being quoted?",
    titleHint: "e.g. Fabrication of the stage backdrop",
    amountLabel: "Quoted total",
    linkLabel: "Link to the quotation",
    linkRequired: true,
    supplier: true,
    button: "Submit quotation",
  },
  supplier_payment: {
    heading: "Request a supplier payment",
    titleLabel: "What is being paid for?",
    titleHint: "e.g. 50% deposit for printing",
    amountLabel: "Amount to pay",
    linkLabel: "Link to the invoice or quotation (optional)",
    linkRequired: false,
    supplier: true,
    button: "Send payment request",
  },
  petty_cash: {
    heading: "Request an expense (petty cash, no invoice)",
    titleLabel: "What do you need it for?",
    titleHint: "e.g. Taxi to the venue and printing at the shop",
    amountLabel: "Amount",
    linkLabel: null,
    linkRequired: false,
    supplier: false,
    button: "Send expense request",
  },
};

const FILTERS: Array<{ id: "all" | FinanceRequestKind; label: string }> = [
  { id: "all", label: "All requests" },
  { id: "petty_cash", label: "Petty cash" },
  { id: "supplier_payment", label: "Supplier payments" },
  { id: "supplier_quotation", label: "Supplier quotations" },
];

export default function ProjectFinancesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading project finances" />}>
      <FinancesTab params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function FinancesTab({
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
  const finance = await getProjectFinance(id);
  const seesPricing = canViewFinancials(user, project);
  const proposal = seesPricing ? await orEmpty(() => getProjectProposal(id), null) : null;
  const collections = seesPricing ? await orEmpty(() => getClientCollections(id), null) : null;
  const here = `/projects/${id}/finances`;
  const newKind = isFinanceRequestKind(query.new) ? query.new : null;
  const formKind = newKind && (newKind === "petty_cash" || finance.canSubmitSupplier) ? newKind : null;
  const filter = FILTERS.find((item) => item.id === query.show)?.id ?? "all";
  const shown = filter === "all" ? finance.requests : finance.requests.filter((request) => request.kind === filter);
  const { totals, currency } = finance;
  const money = (value: number) => formatMoney(value, currency);

  const choices: Array<{ key: string; title: string; text: string; href: string | null }> = [
    {
      key: "client_quotation",
      title: "Client quotation",
      text: !seesPricing
        ? "Project lead or finance"
        : proposal
          ? `${PROJECT_PROPOSAL_STATUS_LABELS[proposal.status]} · ${formatCurrency(proposal.total, proposal.currency)}`
          : "Prepare and send the quotation to the client",
      href: seesPricing ? `/projects/${id}/proposal` : null,
    },
    {
      key: "supplier_quotation",
      title: "Supplier quotation",
      text: finance.canSubmitSupplier ? "Share a supplier's quote for review" : "Project lead or finance",
      href: finance.canSubmitSupplier ? `${here}?new=supplier_quotation#new-request` : null,
    },
    {
      key: "supplier_payment",
      title: "Pay supplier request",
      text: finance.canSubmitSupplier ? "Ask finance to pay a supplier" : "Project lead or finance",
      href: finance.canSubmitSupplier ? `${here}?new=supplier_payment#new-request` : null,
    },
    {
      key: "petty_cash",
      title: "Expense request",
      text: "Petty cash without an invoice. Anyone on the project can ask.",
      href: `${here}?new=petty_cash#new-request`,
    },
  ];

  const tiles = [
    { label: "Petty cash settled", value: money(totals.pettyCashSettled), warn: false },
    { label: "Petty cash not settled", value: money(totals.pettyCashUnsettled), warn: totals.pettyCashUnsettled > 0 },
    { label: "Supplier payments settled", value: money(totals.supplierPaymentsSettled), warn: false },
    { label: "Supplier payments to settle", value: money(totals.supplierPaymentsUnsettled), warn: totals.supplierPaymentsUnsettled > 0 },
    { label: "Waiting for review", value: String(totals.pendingReview), warn: totals.pendingReview > 0 },
  ];

  return (
    <div className="stack fin-boxed" style={{ gap: "1.5rem" }}>
      <Banner error={flash.error} notice={flash.notice} />

      <header>
        <h2 style={{ margin: 0 }}>Finances &amp; expenses</h2>
        <p className="hint" style={{ marginTop: "0.35rem" }}>
          Pick what you need to submit. Finance reviews each request, and approved payments and expenses are marked as settled once they are paid.
        </p>
      </header>

      <nav className="fin-choices" aria-label="What would you like to submit?">
        {choices.map((choice) => {
          const active = choice.key === formKind;
          const body = (
            <>
              <strong>{choice.title}</strong>
              <span>{choice.text}</span>
            </>
          );
          return choice.href ? (
            <Link key={choice.key} href={choice.href} className={`fin-choice${active ? " is-active" : ""}`} aria-current={active ? "true" : undefined}>
              {body}
            </Link>
          ) : (
            <div key={choice.key} className="fin-choice is-disabled" aria-disabled="true">
              {body}
            </div>
          );
        })}
      </nav>

      {formKind ? (
        <section className="card form-card stack" id="new-request" style={{ gap: "1rem" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3 style={{ margin: 0 }}>{FORM_COPY[formKind].heading}</h3>
            <Link href={here} className="btn btn-ghost">Cancel</Link>
          </div>
          <form action={createFinanceRequestAction} className="stack">
            <input type="hidden" name="projectId" value={id} />
            <input type="hidden" name="kind" value={formKind} />
            {FORM_COPY[formKind].supplier ? (
              <label className="field">
                <span>Supplier *</span>
                <input className="input" name="supplierName" required maxLength={120} placeholder="Supplier or company name" />
              </label>
            ) : null}
            <label className="field">
              <span>{FORM_COPY[formKind].titleLabel} *</span>
              <input className="input" name="title" required maxLength={200} placeholder={FORM_COPY[formKind].titleHint} />
            </label>
            <label className="field">
              <span>{FORM_COPY[formKind].amountLabel} ({currency}) *</span>
              <input className="input" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required />
            </label>
            {FORM_COPY[formKind].linkLabel ? (
              <label className="field">
                <span>{FORM_COPY[formKind].linkLabel}{FORM_COPY[formKind].linkRequired ? " *" : ""}</span>
                <input className="input" name="linkUrl" type="url" required={FORM_COPY[formKind].linkRequired} placeholder="https://drive.google.com/..." />
              </label>
            ) : null}
            <label className="field">
              <span>Notes (optional)</span>
              <textarea className="textarea" name="notes" rows={3} maxLength={2000} />
            </label>
            <div><SubmitButton>{FORM_COPY[formKind].button}</SubmitButton></div>
          </form>
        </section>
      ) : null}

      {collections ? <ClientCollectionsPanel data={collections} projectId={id} returnTo={here} /> : null}

      {finance.seesAll ? (
        <section className="fin-tiles" aria-label="Spending summary">
          {tiles.map((tile) => (
            <div key={tile.label} className={`fin-tile${tile.warn ? " is-warn" : ""}`}>
              <span>{tile.label}</span>
              <strong>{tile.value}</strong>
            </div>
          ))}
        </section>
      ) : null}

      <section className="panel stack" style={{ gap: "1rem" }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>{finance.seesAll ? "Requests on this project" : "Your requests"}</h3>
          <nav className="tw-chips" aria-label="Filter requests">
            {FILTERS.map((item) => (
              <Link
                key={item.id}
                className={`tw-chip-link${filter === item.id ? " is-active" : ""}`}
                href={item.id === "all" ? here : `${here}?show=${item.id}`}
                aria-current={filter === item.id ? "true" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <FinanceRequestList
          requests={shown}
          returnTo={here}
          emptyText={filter === "all" ? "No requests yet. Choose a request type above to submit the first one." : `No ${FILTERS.find((item) => item.id === filter)?.label.toLowerCase()} yet.`}
        />
      </section>
    </div>
  );
}
