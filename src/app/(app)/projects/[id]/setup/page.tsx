import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { ProjectSetupHeader, isSetupComplete } from "@/components/project-setup-header";
import { SetupOverview } from "@/components/setup-overview";
import { CancelEditLink, SummaryCard, SummaryItem, SummaryText } from "@/components/setup-summary";
import { SubmitButton } from "@/components/submit-button";
import { saveProjectSetupAction } from "@/app/actions/project-setup";
import { readMessage } from "@/lib/format";
import { canManageProject } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getProjectById, getProjectTeam } from "@/services/projects";
import { INQUIRY_SCOPES, STUDIO_PRODUCT_LABELS, type StudioProduct } from "@/lib/domain";

const rowStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(8rem, 1fr) minmax(12rem, 2fr)",
  gap: "1rem",
  alignItems: "center",
} as const;

export default function ProjectSetupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading project setup" />}>
      <OverviewAndScope params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OverviewAndScope({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const [project] = await Promise.all([getProjectById(id)]);
  if (!project) notFound();

  const flash = readMessage(query);
  const canEdit = canManageProject(user, project);

  if (isSetupComplete(project) && query.edit !== "1") {
    const roster = await getProjectTeam(id);
    return (
      <>
        <Banner error={flash.error} notice={flash.notice} />
        <ProjectSetupHeader project={project} />
        <SetupOverview project={project} members={roster.members} canEdit={canEdit} />
      </>
    );
  }
  const selected = new Set<string>(project.scopeItems ?? []);
  const scopeOptions = [...new Set<string>([...INQUIRY_SCOPES, ...selected])];
  const template = (project.products as StudioProduct[]).map((p) => STUDIO_PRODUCT_LABELS[p]).join(", ");
  const hasDetails = Boolean(project.brief?.trim()) || selected.size > 0;
  const showForm = canEdit && (query.edit === "1" || !hasDetails);

  return (
    <>
      <Banner error={flash.error} notice={flash.notice} />
      <ProjectSetupHeader project={project} />

      {!showForm ? (
        <SummaryCard title="Project configuration">
          <dl className="ps-list">
            <SummaryItem label="Template">{template}</SummaryItem>
            <SummaryItem label="Selected scope">
              {selected.size ? (
                <ul className="ps-tags">{[...selected].map((scope) => <li key={scope}>{scope}</li>)}</ul>
              ) : <span className="muted">No scope selected</span>}
            </SummaryItem>
            <SummaryItem label="Project brief - Overview"><SummaryText value={project.brief} empty="No brief added" /></SummaryItem>
          </dl>
          {canEdit ? (
            <p className="hint" style={{ margin: 0 }}>
              Need to change the name, client or project lead? <Link href={`/projects/${id}/edit`}>Open full project details</Link>.
            </p>
          ) : null}
        </SummaryCard>
      ) : (
      <form action={saveProjectSetupAction} className="card stack" style={{ gap: "1.25rem", maxWidth: "820px" }}>
        <input type="hidden" name="projectId" value={id} />
        <h2 style={{ margin: 0 }}>Project configuration</h2>

        <div style={rowStyle}>
          <span className="muted">Template</span>
          <strong>{template}</strong>
        </div>

        <div className="form-group">
          <label>Selected scope</label>
          <div className="check-list" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.6rem" }}>
            {scopeOptions.map((scope) => (
              <label key={scope}>
                <input type="checkbox" name="scopeItems" value={scope} defaultChecked={selected.has(scope)} />
                {scope}
              </label>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="brief">Project brief - Overview</label>
          <textarea
            id="brief"
            name="brief"
            rows={6}
            className="textarea"
            placeholder="Describe the project, its goals and what the client expects"
            defaultValue={project.brief}
          />
        </div>

        <div className="form-actions">
          <SubmitButton>Save overview & scope</SubmitButton>
          {hasDetails ? <CancelEditLink href={`/projects/${id}/setup`} /> : null}
        </div>
      </form>
      )}
    </>
  );
}
