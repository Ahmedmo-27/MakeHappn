import { SubmitButton } from "@/components/submit-button";
import { convertInquiryFormAction } from "@/app/actions/inquiries";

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
};

/** Approved projects waiting for their lead. One button creates the project and opens its setup. */
export function ProjectStartItems({ items, glow = false }: { items: ProjectToStart[]; glow?: boolean }) {
  return (
    <div className={glow ? "start-items is-glow" : "start-items"}>
      {items.map((item, index) => (
        <article className="start-item" key={item.id} style={{ "--i": index } as React.CSSProperties}>
          <div className="start-item-body">
            <span className="start-item-flag"><i aria-hidden="true" />{item.isMine === false ? `Waiting for ${item.leads || "a project lead"}` : "Needs your attention"}</span>
            <h3>{item.projectName}</h3>
            <p className="muted">{item.brandName} · {item.product}</p>
            <dl className="start-meta">
              {item.delivery ? <div><dt>Delivery</dt><dd>{item.delivery}</dd></div> : null}
              {item.budget ? <div><dt>Budget</dt><dd>{item.budget}</dd></div> : null}
              {item.location ? <div><dt>Location</dt><dd>{item.location}</dd></div> : null}
            </dl>
          </div>
          <form action={convertInquiryFormAction}>
            <input type="hidden" name="inquiryId" value={item.id} />
            <SubmitButton variant="success" className="btn btn-success btn-shine">Start project planning</SubmitButton>
          </form>
        </article>
      ))}
    </div>
  );
}
