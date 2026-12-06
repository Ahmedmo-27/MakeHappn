import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Sticker } from "@/components/brand/sticker";
import { Banner, PageFallback } from "@/components/banner";
import { readMessage } from "@/lib/format";
import { orEmpty } from "@/lib/db";
import { canCreateProjectDirectly } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { listProjects } from "@/services/projects";
import {
  STUDIO_PRODUCT_LABELS,
  type ProjectStage,
  type ProjectStatus,
  type StudioProduct,
} from "@/lib/domain";

export default function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<div className="page"><PageFallback label="Loading projects" /></div>}>
      <ProjectsList searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectsList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const flash = readMessage(params);

  const stageFilter = typeof params.stage === "string" ? (params.stage as ProjectStage) : undefined;
  const statusFilter = typeof params.status === "string" ? (params.status as ProjectStatus) : undefined;
  const productFilter = typeof params.product === "string" ? (params.product as StudioProduct) : undefined;

  const projects = await orEmpty(
    () => listProjects({
      stage: stageFilter,
      status: statusFilter,
      product: productFilter,
      userId: user.id,
      isExecutive: user.role === "owner" || !!user.isExecutive,
    }),
    [],
  );

  return (
    <div className="page">
      <Banner error={flash.error} notice={flash.notice} />
      <header className="page-header">
        <div>
          <p className="kicker">Studio Portfolio</p>
          <h1>Projects</h1>
          <p className="lede">
            Enterprise creative and experiential projects. Open a project to set it up, build its proposal, and manage its tasks.
          </p>
        </div>
        {canCreateProjectDirectly(user) ? (
          <Link className="btn btn-primary" href="/projects/new">
            New Project
          </Link>
        ) : null}
      </header>

      {/* Filter chips */}
      <nav className="chip-bar" aria-label="Filter projects by product">
        <span className="chip-bar-label">Product</span>
        <Link
          href="/projects"
          className={`chip${!productFilter ? " active" : ""}`}
          aria-current={!productFilter ? "true" : undefined}
        >
          All products
        </Link>
        {(Object.keys(STUDIO_PRODUCT_LABELS) as StudioProduct[]).map((prod) => (
          <Link
            key={prod}
            href={`/projects?product=${prod}`}
            className={`chip${productFilter === prod ? " active" : ""}`}
            aria-current={productFilter === prod ? "true" : undefined}
          >
            {STUDIO_PRODUCT_LABELS[prod]}
          </Link>
        ))}
      </nav>

      {projects.length === 0 ? (
        <div className="empty empty-illu">
          <Sticker name="dog" className="sticker-plate empty-sticker" />
          <div>
            <p>No projects found matching the filter.</p>
            <p className="hint">
              {canCreateProjectDirectly(user)
                ? "Start a new project or clear the current product/stage filters."
                : "Projects you lead or belong to show up here. Clear the current product or stage filters to see them."}
            </p>
            {canCreateProjectDirectly(user) ? (
              <p className="row">
                <Link href="/projects/new" className="btn btn-primary">Start a project</Link>
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="card-grid project-grid">
          {projects.map((proj) => {
            const product = proj.products[0];
            const client = proj.clientId as unknown as { name?: string; brandName?: string } | null;
            const lead = proj.projectLeadId as unknown as { name?: string } | null;

            return (
              <Link
                key={proj._id.toString()}
                className="card project-card"
                href={`/projects/${proj._id.toString()}`}
              >
                <div className="project-card-top">
                  <span className="project-card-type">{product ? STUDIO_PRODUCT_LABELS[product] : "Project"}</span>
                </div>
                <h2>{proj.name}</h2>
                {client?.brandName || client?.name ? (
                  <p className="project-card-client">{client.brandName || client.name}</p>
                ) : null}
                <div className="project-card-foot">
                  <span className="mono">{proj.code}</span>
                  {lead?.name ? <span>Lead · {lead.name}</span> : null}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
