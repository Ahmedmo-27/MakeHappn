import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BrandMark } from "@/components/brand/brand-mark";
import { Banner, PageFallback } from "@/components/banner";
import { ProjectStartItems, inquiryToStart, type ProjectToStart } from "@/components/project-start-items";
import { ProjectStatusGroups, statusFilterOptions, type ProjectListItem } from "@/components/project-status-groups";
import { ProjectStatusFilter } from "@/components/project-status-filter";
import { isSetupComplete } from "@/components/project-setup-header";
import { formatDate, readMessage } from "@/lib/format";
import { orEmpty } from "@/lib/db";
import { canCreateProjectDirectly } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { listInquiries } from "@/services/inquiries";
import { listProjects } from "@/services/projects";
import { INQUIRY_PRODUCT_LABELS, STUDIO_PRODUCT_LABELS } from "@/lib/domain";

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

  const projects = await orEmpty(
    () => listProjects({
      userId: user.id,
      isExecutive: user.role === "owner" || !!user.isExecutive,
    }),
    [],
  );

  const inquiries = await orEmpty(() => listInquiries(), []);
  const ledByMe = (inquiry: (typeof inquiries)[number]) =>
    inquiry.projectLeadIds.some((lead) => String(lead._id) === user.id);

  // Approved inquiries assigned to me that still need their project created and planned.
  const toStart: ProjectToStart[] = inquiries
    .filter((inquiry) => inquiry.status === "approved" && !inquiry.convertedProjectId && ledByMe(inquiry))
    .map((inquiry) => inquiryToStart(inquiry, user.id));

  // Projects I lead whose setup is not finished also need my attention.
  const unfinished = projects.filter((proj) => {
    const lead = proj.projectLeadId as unknown as { _id?: unknown } | null;
    return String(lead?._id ?? "") === user.id && !isSetupComplete(proj) && proj.status !== "delivered" && proj.status !== "closed";
  });
  const unfinishedIds = new Set(unfinished.map((proj) => proj._id.toString()));
  const toPlan: ProjectToStart[] = [
    ...toStart,
    ...unfinished.map((proj) => {
      const client = proj.clientId as unknown as { name?: string; brandName?: string } | null;
      const lead = proj.projectLeadId as unknown as { name?: string } | null;
      return {
        id: proj._id.toString(),
        projectName: proj.name,
        brandName: client?.brandName || client?.name || proj.code,
        product: proj.products[0] ? STUDIO_PRODUCT_LABELS[proj.products[0]] : "Project",
        delivery: proj.deliveryDate ? formatDate(proj.deliveryDate) : "",
        budget: "",
        location: "",
        isMine: true,
        leads: lead?.name ?? "",
        href: `/projects/${proj._id.toString()}/setup`,
      };
    }),
  ];
  const activeProjects: ProjectListItem[] = projects
    .filter((proj) => !unfinishedIds.has(proj._id.toString()))
    .map((proj) => {
      const client = proj.clientId as unknown as { name?: string; brandName?: string } | null;
      const lead = proj.projectLeadId as unknown as { name?: string } | null;
      return {
        id: proj._id.toString(),
        name: proj.name,
        brand: client?.brandName || client?.name || "",
        product: proj.products[0] ? STUDIO_PRODUCT_LABELS[proj.products[0]] : "Project",
        code: proj.code,
        lead: lead?.name ?? "",
        delivery: proj.deliveryDate ? formatDate(proj.deliveryDate) : "",
        status: proj.status,
      };
    });

  // Declined inquiries I submitted or was assigned to stay visible, greyed out and closed.
  const declined = inquiries.filter(
    (inquiry) => inquiry.status === "declined" && (ledByMe(inquiry) || String(inquiry.submittedById) === user.id),
  );
  const declinedItems = declined.map((inquiry) => ({
    id: inquiry._id,
    name: inquiry.projectName,
    brand: inquiry.brandName,
    product: INQUIRY_PRODUCT_LABELS[inquiry.product],
    reason: inquiry.declineReason,
  }));

  const filterOptions = statusFilterOptions(activeProjects, declinedItems.length);
  const requested = typeof params.status === "string" ? params.status : "";
  const filter = filterOptions.some((option) => option.value === requested) ? requested : "";

  return (
    <div className="page">
      <Banner error={flash.error} notice={flash.notice} />
      <header className="page-header">
        <div>
          <p className="kicker">My workspace</p>
          <h1>My Projects</h1>
        </div>
        {canCreateProjectDirectly(user) ? (
          <Link className="btn btn-primary" href="/projects/new">
            New Project
          </Link>
        ) : null}
      </header>

      {toPlan.length > 0 ? (
        <section className="stack" style={{ gap: "0.75rem", marginBottom: "2rem" }}>
          <div className="section-head"><h2>Ready to plan</h2></div>
          <ProjectStartItems items={toPlan} glow />
        </section>
      ) : null}

      {activeProjects.length === 0 && toPlan.length === 0 && declinedItems.length === 0 ? (
        <div className="empty empty-illu">
          <BrandMark name="spark" className="empty-sticker" />
          <div>
            <p>No projects yet.</p>
            <p className="hint">
              {canCreateProjectDirectly(user)
                ? "Start a new project to see it here."
                : "Projects you lead or belong to show up here."}
            </p>
            {canCreateProjectDirectly(user) ? (
              <p className="row">
                <Link href="/projects/new" className="btn btn-primary">Start a project</Link>
              </p>
            ) : null}
          </div>
        </div>
      ) : activeProjects.length > 0 || declinedItems.length > 0 ? (
        <section className="stack" style={{ gap: "0.75rem" }}>
          <div className="section-head">
            <h2>Projects</h2>
            <ProjectStatusFilter options={filterOptions} value={filter} />
          </div>
          <ProjectStatusGroups items={activeProjects} declined={declinedItems} filter={filter} />
        </section>
      ) : null}
    </div>
  );
}
