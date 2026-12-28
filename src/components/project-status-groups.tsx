import Link from "next/link";
import { PROJECT_STATUS_LABELS, type ProjectStatus } from "@/lib/domain";

export type ProjectListItem = {
  id: string;
  name: string;
  brand: string;
  product: string;
  code: string;
  lead: string;
  delivery: string;
  status: ProjectStatus;
};

export type DeclinedListItem = {
  id: string;
  name: string;
  brand: string;
  product: string;
  reason: string;
};

const STATUS_ORDER: ProjectStatus[] = ["at_risk", "in_progress", "waiting_for_client", "not_started", "delivered", "closed"];

// A record saved with a status that no longer exists is listed as not started rather than disappearing.
const statusOf = (item: ProjectListItem): ProjectStatus => (STATUS_ORDER.includes(item.status) ? item.status : "not_started");

/** Options for the status dropdown, with how many projects each one holds. Statuses with nothing in them are left out. */
export function statusFilterOptions(items: ProjectListItem[], declinedCount: number) {
  const options = STATUS_ORDER.map((status) => ({
    value: status,
    label: PROJECT_STATUS_LABELS[status],
    count: items.filter((item) => statusOf(item) === status).length,
  })).filter((option) => option.count > 0);
  return declinedCount > 0 ? [...options, { value: "declined", label: "Declined", count: declinedCount }] : options;
}

/** Projects grouped by status, plus declined inquiries. Groups start closed and expand on click; a chosen filter shows only that group, opened. Each project uses the same card style as the start cards. */
export function ProjectStatusGroups({
  items,
  declined = [],
  filter = "",
}: {
  items: ProjectListItem[];
  declined?: DeclinedListItem[];
  filter?: string;
}) {
  const groups = STATUS_ORDER.map((status) => ({ status, items: items.filter((item) => statusOf(item) === status) })).filter(
    (group) => group.items.length > 0 && (!filter || filter === group.status),
  );
  const showDeclined = declined.length > 0 && (!filter || filter === "declined");

  return (
    <div className="status-groups">
      {groups.map((group) => (
        <details key={group.status} className="status-group" data-status={group.status} open={Boolean(filter)}>
          <summary>
            <i className="status-dot" aria-hidden="true" />
            <span className="status-name">{PROJECT_STATUS_LABELS[group.status]}</span>
            <span className="status-count">{group.items.length}</span>
          </summary>
          <div className="start-items is-status">
            {group.items.map((item, index) => (
              <article className="start-item" key={item.id} style={{ "--i": index } as React.CSSProperties}>
                <div className="start-item-body">
                  <span className="start-item-flag"><i aria-hidden="true" />{PROJECT_STATUS_LABELS[group.status]}</span>
                  <h3>{item.name}</h3>
                  <p className="muted">{item.brand ? `${item.brand} · ${item.product}` : item.product}</p>
                  <dl className="start-meta">
                    <div><dt>Code</dt><dd>{item.code}</dd></div>
                    {item.lead ? <div><dt>Lead</dt><dd>{item.lead}</dd></div> : null}
                    {item.delivery ? <div><dt>Delivery</dt><dd>{item.delivery}</dd></div> : null}
                  </dl>
                </div>
                <div>
                  <Link href={`/projects/${item.id}`} className="btn btn-success">Open project</Link>
                </div>
              </article>
            ))}
          </div>
        </details>
      ))}

      {showDeclined ? (
        <details className="status-group" data-status="declined" open={Boolean(filter)}>
          <summary>
            <i className="status-dot" aria-hidden="true" />
            <span className="status-name">Declined</span>
            <span className="status-count">{declined.length}</span>
          </summary>
          <div className="start-items is-status">
            {declined.map((item, index) => (
              <article className="start-item is-declined" key={item.id} style={{ "--i": index } as React.CSSProperties}>
                <div className="start-item-body">
                  <span className="start-item-flag"><i aria-hidden="true" />Declined</span>
                  <h3>{item.name}</h3>
                  <p className="muted">{item.brand} · {item.product}</p>
                  <dl className="start-meta">
                    <div><dt>Reason</dt><dd>{item.reason || "No reason given"}</dd></div>
                  </dl>
                </div>
              </article>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
