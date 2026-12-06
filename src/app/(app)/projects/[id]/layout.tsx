import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageFallback } from "@/components/banner";
import { ModuleTabs } from "@/components/module-tabs";
import { EditProjectButton } from "@/components/project-edit-button";
import { isSetupComplete } from "@/components/project-setup-header";
import { orEmpty } from "@/lib/db";
import { canManageProject, canViewFinancials, canViewProject } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getProjectById } from "@/services/projects";
import {
  PROJECT_PROPOSAL_STATUS_LABELS,
  STUDIO_PRODUCT_LABELS,
  type ProjectProposalStatus,
} from "@/lib/domain";

export default function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="page"><PageFallback label="Loading project workspace" /></div>}>
      <ProjectFrame params={params}>{children}</ProjectFrame>
    </Suspense>
  );
}

async function ProjectFrame({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const [user, project] = await Promise.all([getCurrentUser(), orEmpty(() => getProjectById(id), null)]);

  if (!project) notFound();
  if (!canViewProject(user, project)) notFound();

  const client = project.clientId as unknown as { name?: string; brandName?: string } | null;
  const lead = project.projectLeadId as unknown as { _id?: unknown; name?: string; title?: string } | null;
  const clientName = client?.brandName || client?.name || "Client";
  const canEdit = canManageProject(user, project);
  const canSeeProposal = canViewFinancials(user, project);
  // Every project member can open Finances: anyone on the project may request petty cash.
  const proposalStatus = (project.proposalStatus ?? null) as ProjectProposalStatus | null;
  const sectionTabs = [
    { href: `/projects/${id}/setup`, label: "Setup" },
    ...(canSeeProposal ? [{ href: `/projects/${id}/proposal`, label: "Proposal" }] : []),
    { href: `/projects/${id}/finances`, label: "Finances" },
    { href: `/projects/${id}/board`, label: "Tasks" },
  ];

  return (
    <div className="page page-wide">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
        <p className="kicker" style={{ margin: 0 }}>
          <Link href="/projects">← All Projects</Link>
        </p>
        <span style={{ fontWeight: 600, fontSize: "var(--text-sm)", color: "var(--muted)", fontFamily: "var(--font-data)" }}>
          {project.code}
        </span>
      </div>

      <header className="page-header" style={{ marginBottom: "1rem" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap", marginBottom: "0.25rem" }}>
            <h1 className="title-compact" style={{ margin: 0 }}>{project.name}</h1>
            {canSeeProposal && proposalStatus ? (
              <span className="badge badge-info">Proposal: {PROJECT_PROPOSAL_STATUS_LABELS[proposalStatus]}</span>
            ) : null}
          </div>

          <p className="lede" style={{ margin: "0.25rem 0" }}>
            <strong>{clientName}</strong> · Project Lead: {lead?.name ?? "Sara M."}
          </p>

          <div className="pills" style={{ marginTop: "0.5rem" }}>
            {project.products.map((prod) => (
              <span key={prod} className="pill">
                {STUDIO_PRODUCT_LABELS[prod]}
              </span>
            ))}
          </div>
        </div>
        {canEdit ? <EditProjectButton projectId={id} setupComplete={isSetupComplete(project)} /> : null}
      </header>

      {sectionTabs.length > 1 ? <ModuleTabs tabs={sectionTabs} ariaLabel="Project sections" style={{ marginTop: 0 }} /> : null}

      <Suspense fallback={<PageFallback label="Loading tab content" />}>
        {children}
      </Suspense>
    </div>
  );
}
