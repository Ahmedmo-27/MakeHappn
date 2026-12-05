import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { EmployeeAvatar } from "@/components/employee-avatar";
import { SummaryCard, SummaryItem, SummaryText } from "@/components/setup-summary";
import { notifyProjectTeamAction, scheduleProjectKickoffAction } from "@/app/actions/project-setup";
import { PROJECT_SETUP_PHASES, STUDIO_PRODUCT_LABELS, type StudioProduct } from "@/lib/domain";
import { formatDate, formatDateTime, toDateInput } from "@/lib/format";
import { countWorkingDays } from "@/lib/project-timeline";
import type { ProjectRecord } from "@/services/projects";

type Member = { id: string; name: string; title: string; profileImage?: string | null; isLead?: boolean };
type SavedPhase = { name: string; durationDays?: number; ownerId?: { toString(): string } | string | null; deliverables?: string };

/** One page with every saved setup detail. Shown once the project setup is finished. */
export function SetupOverview({
  project,
  members,
  canEdit,
}: {
  project: ProjectRecord;
  members: Member[];
  canEdit: boolean;
}) {
  const id = String(project._id);
  const template = (project.products as StudioProduct[]).map((p) => STUDIO_PRODUCT_LABELS[p]).join(", ");
  const scope: string[] = project.scopeItems ?? [];
  const saved = new Map((project.setupPhases ?? []).map((phase: SavedPhase) => [phase.name, phase]));
  const phases = PROJECT_SETUP_PHASES.flatMap((name) => {
    const phase = saved.get(name) as SavedPhase | undefined;
    const ownerId = phase?.ownerId ? String(phase.ownerId) : "";
    const owner = members.find((person) => person.id === ownerId)?.name ?? "";
    const deliverables = (phase?.deliverables ?? "").trim();
    return phase?.durationDays || owner || deliverables ? [{ name, days: phase?.durationDays ?? 0, owner, deliverables }] : [];
  });
  const start = project.startDate ? toDateInput(project.startDate) : "";
  const end = project.deliveryDate ? toDateInput(project.deliveryDate) : "";
  const workdays = start && end ? countWorkingDays(start, end) : null;
  const kickoffAt = project.kickoffAt ? new Date(project.kickoffAt).toISOString().slice(0, 16) : "";

  return (
    <div className="stack" style={{ gap: "1.25rem" }}>
      <SummaryCard title="Overview" maxWidth="900px">
        <dl className="ps-list">
          <SummaryItem label="Template">{template}</SummaryItem>
          <SummaryItem label="Scope">
            {scope.length ? <ul className="ps-tags">{scope.map((item) => <li key={item}>{item}</li>)}</ul> : <span className="muted">No scope selected</span>}
          </SummaryItem>
          <SummaryItem label="Project brief"><SummaryText value={project.brief} empty="No brief added" /></SummaryItem>
        </dl>
      </SummaryCard>

      <SummaryCard title="Timeline" maxWidth="900px">
        <dl className="ps-list">
          <SummaryItem label="Dates">
            {project.startDate ? formatDate(project.startDate) : "No start date"} → {project.deliveryDate ? formatDate(project.deliveryDate) : "No delivery date"}
            {workdays !== null ? <span className="muted"> · {workdays} working {workdays === 1 ? "day" : "days"}</span> : null}
          </SummaryItem>
          <SummaryItem label="Kick-off meeting">
            {project.kickoffAt ? formatDateTime(project.kickoffAt) : <span className="muted">Not scheduled</span>}
          </SummaryItem>
        </dl>
        {phases.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Phase</th><th>Duration</th><th>Owner</th></tr></thead>
              <tbody>
                {phases.map((phase) => (
                  <tr key={phase.name}>
                    <td>{phase.name}</td>
                    <td>{phase.days ? `${phase.days} ${phase.days === 1 ? "day" : "days"}` : "—"}</td>
                    <td>{phase.owner || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </SummaryCard>

      {phases.some((phase) => phase.deliverables) ? (
        <SummaryCard title="Deliverables" maxWidth="900px">
          <dl className="ps-list">
            {phases.filter((phase) => phase.deliverables).map((phase) => (
              <SummaryItem key={phase.name} label={phase.name}><SummaryText value={phase.deliverables} /></SummaryItem>
            ))}
          </dl>
        </SummaryCard>
      ) : null}

      <SummaryCard title="Team" maxWidth="900px">
        <ul className="pb-people" style={{ margin: 0 }}>
          {members.map((person) => (
            <li className="pb-person" key={person.id}>
              <EmployeeAvatar name={person.name} profileImage={person.profileImage ?? null} size={28} small />
              <span>{person.name}{person.isLead ? <small> · Lead</small> : null}{person.title ? <small> · {person.title}</small> : null}</span>
            </li>
          ))}
        </ul>
        {canEdit ? (
          <form action={notifyProjectTeamAction} className="form-actions">
            <input type="hidden" name="projectId" value={id} />
            <SubmitButton variant="ghost">Notify the team</SubmitButton>
          </form>
        ) : null}
      </SummaryCard>

      {canEdit ? (
        <div className="stack" style={{ gap: "0.75rem", maxWidth: "900px" }}>
          <details className="disclosure">
            <summary>Schedule or change the kick-off meeting</summary>
            <form action={scheduleProjectKickoffAction} className="stack" style={{ gap: "0.85rem", marginTop: "1rem" }}>
              <input type="hidden" name="projectId" value={id} />
              <div className="form-group" style={{ maxWidth: "24rem" }}>
                <label htmlFor="kickoffAt">Kick-off date and time</label>
                <input id="kickoffAt" name="kickoffAt" type="datetime-local" required className="input" defaultValue={kickoffAt} />
              </div>
              <div className="form-actions"><SubmitButton>Schedule in Google Calendar</SubmitButton></div>
            </form>
          </details>
          <p className="hint" style={{ margin: 0 }}>
            Something changed? <Link href={`/projects/${id}/setup?edit=1`}>Reopen setup</Link> · <Link href={`/projects/${id}/edit`}>Project name, client or lead</Link>
          </p>
        </div>
      ) : null}
    </div>
  );
}
