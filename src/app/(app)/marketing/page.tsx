import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { startMarketingProjectAction } from "@/app/actions/marketing";
import { Banner, PageFallback } from "@/components/banner";
import { MarketingStatus } from "@/components/marketing-content";
import { SubmitButton } from "@/components/submit-button";
import { COMMUNICATION_FORMAT_LABELS } from "@/lib/domain";
import { DATA_OFFLINE, orEmpty } from "@/lib/db";
import { formatDate, formatDateTime, readMessage } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { getMarketingOverview } from "@/services/marketing";
import { listMarketing } from "@/services/studio-ops";
import { MARKETING_KINDS, MARKETING_KIND_LABELS, type MarketingKind } from "@/models/StudioOps";

export default function MarketingPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Suspense fallback={<div className="page"><PageFallback label="Loading marketing" /></div>}><Marketing searchParams={searchParams} /></Suspense>;
}

async function Marketing({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [, params] = await Promise.all([getCurrentUser(), searchParams]);
  const flash = readMessage(params);
  const kind = typeof params.kind === "string" && (MARKETING_KINDS as readonly string[]).includes(params.kind)
    ? params.kind as MarketingKind : undefined;
  const [data, legacy] = await Promise.all([
    orEmpty(() => getMarketingOverview(), null),
    orEmpty(() => listMarketing(kind), null),
  ]);
  const projectWorkspaces = data?.workspaces.filter((item) => item.project) ?? [];
  const independent = data?.workspaces.filter((item) => !item.project) ?? [];

  return (
    <div className="page page-wide stack marketing-workspace">
      <Banner error={flash.error ?? (!data || !legacy ? DATA_OFFLINE : undefined)} notice={flash.notice} />
      <header className="page-header">
        <div><p className="kicker">Studio communication</p><h1>Marketing</h1><p className="lede">Turn project work into meaningful studio communication.</p></div>
        <Link href="/marketing/workspaces/new" className="btn btn-primary">+ New marketing project</Link>
      </header>

      {data?.reviews.length ? (
        <section className="panel stack" aria-label="Content awaiting approval">
          <div className="marketing-heading"><h2>{data.canReview ? "Your approval queue" : "Content awaiting approval"}</h2><span className="badge">{data.reviews.length} pending</span></div>
          <p className="hint">Review SLA: 1 working day. Working days are Sunday-Thursday.</p>
          {data.reviews.map((item) => (
            <div key={item.id} className="marketing-review-row">
              <div><Link href={`/marketing/workspaces/${item.workspaceId}#content-${item.id}`}><strong>{item.title}</strong></Link><p className="hint">{item.workspaceName} · {item.platform}{item.reviewDueAt ? ` · Due ${formatDateTime(item.reviewDueAt)}` : ""}</p></div>
              <MarketingStatus content={item} />
            </div>
          ))}
        </section>
      ) : null}

      <section className="stack" aria-label="New project intake">
        <div className="marketing-heading"><h2>New project intake</h2><span className="badge">{data?.intake.length ?? 0} new</span></div>
        <p className="hint">New studio projects appear here automatically. Start a plan to acknowledge the intake notification.</p>
        {data && data.intake.length === 0 ? <div className="empty"><p>You are up to date. No new project intakes.</p></div> : null}
        <div className="card-grid">
          {data?.intake.map((project) => (
            <article key={project.id} className="card stack">
              <span className="badge badge-good">New project intake</span>
              <div><p className="kicker">{project.code}</p><h3>{project.name}</h3></div>
              <p className="hint">Project {project.status.replaceAll("_", " ")} · Marketing notification received</p>
              <form action={startMarketingProjectAction}><input type="hidden" name="projectId" value={project.id} /><SubmitButton>Plan communication</SubmitButton></form>
            </article>
          ))}
        </div>
      </section>

      {[{ title: "Project communication", items: projectWorkspaces }, { title: "Independent marketing projects", items: independent }].map((section) => (
        <section key={section.title} className="stack" aria-label={section.title}>
          <div className="marketing-heading"><h2>{section.title}</h2>{section.title === "Independent marketing projects" ? <Link href="/marketing/workspaces/new">+ New marketing project</Link> : null}</div>
          {data && !section.items.length ? <p className="muted">{section.title === "Project communication" ? "Start a plan from a project intake above." : "Create campaigns and studio initiatives without linking a client project."}</p> : null}
          <div className="card-grid">
            {section.items.map((item) => (
              <article key={item.id} className="card stack">
                <p className="kicker">{item.project?.code ?? "Independent project"} · {item.platform}</p>
                <h3><Link href={`/marketing/workspaces/${item.id}`}>{item.name}</Link></h3>
                <p className="hint">{COMMUNICATION_FORMAT_LABELS[item.format]}</p>
                <p className="marketing-copy">{item.communicationPlan || "Communication plan not added yet."}</p>
                <div className="marketing-heading"><span className="hint">{item.contentCount} content {item.contentCount === 1 ? "piece" : "pieces"}</span>{item.pendingCount ? <span className="badge badge-review">{item.pendingCount} awaiting approval</span> : null}</div>
                <Link href={`/marketing/workspaces/${item.id}`} className="btn btn-ghost">Open workspace</Link>
              </article>
            ))}
          </div>
        </section>
      ))}

      <details className="panel disclosure" open={Boolean(kind)}>
        <summary>Marketing library &amp; existing items</summary>
        <div className="stack marketing-form">
          <div className="marketing-heading"><p className="hint">Your existing calendar, campaigns, assets, PR, and website items are kept here.</p><Link href="/marketing/new" className="btn btn-ghost">+ Add marketing item</Link></div>
          <nav className="marketing-actions" aria-label="Marketing library filters">
            <Link href="/marketing" className={`badge ${!kind ? "badge-active" : ""}`}>All</Link>
            {MARKETING_KINDS.map((item) => <Link key={item} href={`/marketing?kind=${item}`} className={`badge ${kind === item ? "badge-active" : ""}`}>{MARKETING_KIND_LABELS[item]}</Link>)}
          </nav>
          {legacy?.length === 0 ? <p className="muted">No marketing library items yet.</p> : null}
          <div className="card-grid">{legacy?.map((item) => (
            <article key={String(item._id)} className="card stack">
              <div className="marketing-heading"><h3>{item.title}</h3><span className="badge">{MARKETING_KIND_LABELS[item.kind]}</span></div>
              <p className="muted">{item.channel || "Studio"} · {item.status}{item.startsOn ? ` · ${formatDate(item.startsOn)}` : ""}</p>
              {item.metric ? <p>{item.metric}</p> : null}{item.notes ? <p className="hint">{item.notes}</p> : null}
            </article>
          ))}</div>
        </div>
      </details>
    </div>
  );
}
