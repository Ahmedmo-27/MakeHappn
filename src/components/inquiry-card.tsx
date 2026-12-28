import Link from "next/link";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { INQUIRY_PRODUCT_LABELS, inquiryDecisionDue, inquiryNeedsAttention, inquiryStatusLabel } from "@/lib/domain";
import type { InquiryRecord } from "@/services/inquiries";

/** A new inquiry waiting for a decision, in the same card format as the projects ready to plan. Blue while waiting, red once overdue. */
export function InquiryCard({ inquiry, index = 0 }: { inquiry: InquiryRecord; index?: number }) {
  const overdue = inquiryNeedsAttention(inquiry);
  const tone = overdue ? "var(--danger)" : "var(--status-blue)";

  return (
    <article
      className="start-item"
      style={{ "--i": index, "--tone": tone, "--tone-line": tone, "--tone-ink": tone, "--button-ink": "var(--tone-on)" } as React.CSSProperties}
    >
      <div className="start-item-body">
        <span className="start-item-flag"><i aria-hidden="true" />{inquiryStatusLabel(inquiry)}</span>
        <h3>{inquiry.projectName}</h3>
        <p className="muted">{inquiry.brandName} · {INQUIRY_PRODUCT_LABELS[inquiry.product]}</p>
        <dl className="start-meta">
          {inquiry.deliveryDate ? <div><dt>Delivery</dt><dd>{formatDate(inquiry.deliveryDate)}</dd></div> : null}
          {inquiry.budget ? <div><dt>Budget</dt><dd>{formatCurrency(inquiry.budget, inquiry.currency)}</dd></div> : null}
          {inquiry.location ? <div><dt>Location</dt><dd>{inquiry.location}</dd></div> : null}
          <div><dt>Decide by</dt><dd>{formatDateTime(inquiryDecisionDue(inquiry.createdAt))}</dd></div>
        </dl>
      </div>
      <div>
        <Link href={`/sales/inquiries/${inquiry._id}`} className="btn btn-success">Review inquiry</Link>
      </div>
    </article>
  );
}
