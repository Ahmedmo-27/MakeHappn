import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { convertInquiryFormAction } from "@/app/actions/inquiries";
import { INQUIRY_PRODUCT_LABELS } from "@/lib/domain";
import { formatCurrency, formatDate } from "@/lib/format";
import type { InquiryRecord } from "@/services/inquiries";

export type ProjectToStart = {
  id: string;
  projectName: string;
  brandName: string;
  product: string;
  delivery: string;
  budget: string;
  location: string;
  isMine?: boolean;
  leads?: string;
  /** Set for a project that already exists but still needs its setup finished. */
  href?: string;
};

export function inquiryToStart(inquiry: InquiryRecord, userId: string): ProjectToStart {
  return {
    id: inquiry._id,
    projectName: inquiry.projectName,
    brandName: inquiry.brandName,
    product: INQUIRY_PRODUCT_LABELS[inquiry.product],
    delivery: inquiry.deliveryDate ? formatDate(inquiry.deliveryDate) : "",
    budget: inquiry.budget ? formatCurrency(inquiry.budget, inquiry.currency) : "",
    location: inquiry.location,
    isMine: inquiry.projectLeadIds.some((lead) => String(lead._id) === userId),
    leads: inquiry.projectLeadIds.map((lead) => lead.name).join(", "),
  };
}

/** Projects waiting for their lead. One button creates the project and opens its setup, or continues a setup already begun. */
export function ProjectStartItems({ items, glow = false }: { items: ProjectToStart[]; glow?: boolean }) {
  const className = glow ? "start-items is-glow" : "start-items";
  return (
    <div className={className}>
      {items.map((item, index) => (
        <article className="start-item" key={item.id} style={{ "--i": index } as React.CSSProperties}>
          <div className="start-item-body">
            <span className="start-item-flag"><i aria-hidden="true" />{item.leads ? `Waiting for ${item.leads}` : "Ready to plan"}</span>
            <h3>{item.projectName}</h3>
            <p className="muted">{item.brandName} · {item.product}</p>
            <dl className="start-meta">
              {item.delivery ? <div><dt>Delivery</dt><dd>{item.delivery}</dd></div> : null}
              {item.budget ? <div><dt>Budget</dt><dd>{item.budget}</dd></div> : null}
              {item.location ? <div><dt>Location</dt><dd>{item.location}</dd></div> : null}
            </dl>
          </div>
          {item.href ? (
            <div>
              <Link href={item.href} className="btn btn-success btn-shine">Start Project Planning</Link>
            </div>
          ) : (
            <form action={convertInquiryFormAction}>
              <input type="hidden" name="inquiryId" value={item.id} />
              <SubmitButton variant="success" className="btn btn-success btn-shine">Start Project Planning</SubmitButton>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}
