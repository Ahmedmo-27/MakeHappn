import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { ProjectSetupHeader, isSetupComplete } from "@/components/project-setup-header";
import { SetupForm } from "@/components/setup-form";
import { SetupOverview } from "@/components/setup-overview";
import { SetupWelcome } from "@/components/setup-welcome";
import { readMessage } from "@/lib/format";
import { canManageProject } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getProjectById, getProjectTeam } from "@/services/projects";

export default function ProjectSetupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading project setup" />}>
      <SetupPage params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/** Setup is one page: a single form until it is finished, then a read-only summary of every detail. */
async function SetupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const [project, roster] = await Promise.all([getProjectById(id), getProjectTeam(id)]);
  if (!project) notFound();

  const flash = readMessage(query);
  const canEdit = canManageProject(user, project);
  const complete = isSetupComplete(project);
  const showForm = canEdit && (!complete || query.edit === "1");

  return (
    <div className="stack" style={{ gap: "1.25rem" }}>
      <Banner error={flash.error} notice={flash.notice} />
      <ProjectSetupHeader project={project} />
      {showForm ? (
        <>
          {!complete ? <SetupWelcome project={project} memberCount={roster.members.length} /> : null}
          <SetupForm
            project={project}
            members={roster.members}
            candidates={roster.candidates}
            cancelHref={complete ? `/projects/${id}/setup` : undefined}
          />
        </>
      ) : (
        <SetupOverview project={project} members={roster.members} canEdit={canEdit} />
      )}
    </div>
  );
}
