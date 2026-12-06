import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { ProjectSetupHeader, isSetupComplete } from "@/components/project-setup-header";
import { leaveFinishedSetup } from "@/lib/setup-redirect";
import { SubmitButton } from "@/components/submit-button";
import { DatePickerInput } from "@/components/date-picker-input";
import { CancelEditLink, SummaryCard, SummaryItem } from "@/components/setup-summary";
import { saveProjectTimelineAction } from "@/app/actions/project-setup";
import { formatDate, readMessage, toDateInput } from "@/lib/format";
import { countWorkingDays } from "@/lib/project-timeline";
import { canManageProject } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { PROJECT_SETUP_PHASES } from "@/lib/domain";
import { getProjectById, getProjectTeam } from "@/services/projects";

export default function ProjectTimelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading project timeline" />}>
      <TimelineTab params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function TimelineTab({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const [project, team] = await Promise.all([getProjectById(id), getProjectTeam(id)]);
  if (!project) notFound();
  if (isSetupComplete(project) && query.edit !== "1") leaveFinishedSetup(id, query);

  const flash = readMessage(query);
  const canEdit = canManageProject(user, project);
  const savedPhases = new Map((project.setupPhases ?? []).map((phase: {
    name: string;
    durationDays?: number;
    ownerId?: { toString(): string } | string | null;
  }) => [phase.name, phase]));
  const startDate = project.startDate ? toDateInput(project.startDate) : "";
  const deliveryDate = project.deliveryDate ? toDateInput(project.deliveryDate) : "";
  const workdays = startDate && deliveryDate ? countWorkingDays(startDate, deliveryDate) : null;
  type SavedPhase = { name: string; durationDays?: number; ownerId?: { toString(): string } | string | null };
  const phasesSet = PROJECT_SETUP_PHASES.flatMap((name) => {
    const phase = savedPhases.get(name) as SavedPhase | undefined;
    const ownerId = phase?.ownerId ? String(phase.ownerId) : "";
    const owner = team.members.find((person) => person.id === ownerId);
    return phase?.durationDays || ownerId ? [{ name, days: phase?.durationDays ?? 0, owner: owner?.name ?? "" }] : [];
  });
  const hasDetails = Boolean(startDate || deliveryDate || phasesSet.length);
  const showForm = canEdit && (query.edit === "1" || !hasDetails);

  return (
    <>
      <Banner error={flash.error} notice={flash.notice} />
      <ProjectSetupHeader project={project} />

      {!showForm ? (
        <SummaryCard title="Timeline & Phases" maxWidth="900px">
          <dl className="ps-list">
            <SummaryItem label="Project start date">{startDate ? formatDate(project.startDate) : <span className="muted">Not set</span>}</SummaryItem>
            <SummaryItem label="Delivery date">{deliveryDate ? formatDate(project.deliveryDate) : <span className="muted">Not set</span>}</SummaryItem>
            {workdays !== null ? (
              <SummaryItem label="Working days">{workdays} · Sunday–Thursday</SummaryItem>
            ) : null}
          </dl>
          {phasesSet.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Phase</th><th>Duration</th><th>Owner</th></tr></thead>
                <tbody>
                  {phasesSet.map((phase) => (
                    <tr key={phase.name}>
                      <td>{phase.name}</td>
                      <td>{phase.days ? `${phase.days} ${phase.days === 1 ? "day" : "days"}` : "—"}</td>
                      <td>{phase.owner || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="hint" style={{ margin: 0 }}>No phases have been scheduled.</p>}
        </SummaryCard>
      ) : (
      <form action={saveProjectTimelineAction} className="card stack" style={{ gap: "1.25rem", maxWidth: "900px" }}>
        <input type="hidden" name="projectId" value={id} />
        <div>
          <h2 style={{ margin: 0 }}>Timeline &amp; Phases</h2>
          <p className="hint" style={{ marginBottom: 0 }}>
            Set the project dates and fill in only the phases that apply. Duration and owner are optional for each phase.
          </p>
        </div>

        <div className="form-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
          <div className="form-group">
            <label htmlFor="startDate">Project start date</label>
            <DatePickerInput
              id="startDate"
              name="startDate"
              label="Project start date"
              defaultValue={startDate}
              disabled={!canEdit}
            />
          </div>
          <div className="form-group">
            <label htmlFor="deliveryDate">Delivery date</label>
            <DatePickerInput
              id="deliveryDate"
              name="deliveryDate"
              label="Delivery date"
              defaultValue={deliveryDate}
              disabled={!canEdit}
            />
          </div>
        </div>
        <p className="hint" style={{ margin: 0 }}>
          {workdays === null
            ? "Working days are counted Sunday through Thursday once both dates are set."
            : `${workdays} working ${workdays === 1 ? "day" : "days"} · Sunday–Thursday`}
        </p>

        <div className="stack" style={{ gap: "0.75rem" }}>
          {PROJECT_SETUP_PHASES.map((name, index) => {
            const phase = savedPhases.get(name) as {
              durationDays?: number;
              ownerId?: { toString(): string } | string | null;
            } | undefined;
            const ownerId = phase?.ownerId ? String(phase.ownerId) : "";
            return (
              <section key={name} className="card stack" style={{ gap: "0.8rem" }}>
                <h4 style={{ margin: 0 }}>{name}</h4>
                <div className="form-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))", gap: "1rem" }}>
                  <div className="form-group">
                    <label htmlFor={`duration-${index}`}>Duration (days, optional)</label>
                    <input
                      id={`duration-${index}`}
                      name={`duration-${index}`}
                      type="number"
                      min="1"
                      max="3650"
                      step="1"
                      className="input"
                      defaultValue={phase?.durationDays || ""}
                      disabled={!canEdit}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor={`owner-${index}`}>Phase owner (optional)</label>
                    <select id={`owner-${index}`} name={`owner-${index}`} className="select" defaultValue={ownerId} disabled={!canEdit}>
                      <option value="">Not assigned</option>
                      {team.members.map((person) => (
                        <option key={person.id} value={person.id}>{person.name}{person.title ? ` · ${person.title}` : ""}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {canEdit ? (
          <div className="form-actions">
            <SubmitButton>Save timeline &amp; phases</SubmitButton>
            {hasDetails ? <CancelEditLink href={`/projects/${id}/setup/timeline`} /> : null}
          </div>
        ) : null}
      </form>
      )}
    </>
  );
}
