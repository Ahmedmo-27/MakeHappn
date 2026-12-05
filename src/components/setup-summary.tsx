import Link from "next/link";

/** Read-only block used by the setup tabs once details have been saved. */
export function SummaryCard({
  title,
  children,
  maxWidth = "820px",
}: {
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <section className="card stack" style={{ gap: "1.25rem", maxWidth }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      {children}
    </section>
  );
}

export function SummaryItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ps-item">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function SummaryText({ value, empty = "Not set" }: { value?: string | null; empty?: string }) {
  return value?.trim() ? <span className="ps-text">{value}</span> : <span className="muted">{empty}</span>;
}

export function CancelEditLink({ href }: { href: string }) {
  return <Link className="btn btn-ghost" href={href}>Cancel</Link>;
}
