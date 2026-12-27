import Link from "next/link";
import { DatePickerInput } from "@/components/date-picker-input";
import { SubmitButton } from "@/components/submit-button";
import { saveProjectSetupAllAction } from "@/app/actions/project-setup";
import { INQUIRY_SCOPES, PROJECT_SETUP_PHASES, STUDIO_PRODUCT_LABELS, type StudioProduct } from "@/lib/domain";
import { toDateInput } from "@/lib/format";
import { countWorkingDays } from "@/lib/project-timeline";
import type { ProjectRecord, TeamMember } from "@/services/projects";

type SavedPhase = { name: string; durationDays?: number; ownerId?: { toString(): string } | string | null; deliverables?: string };

/** The whole project setup on one page: overview, timeline, team and phases. */
export function SetupForm({
  project,
  members,
  candidates,
  cancelHref,
}: {
  project: ProjectRecord;
  members: TeamMember[];
  candidates: TeamMember[];
  cancelHref?: string;
}) {
  const id = String(project._id);
  const template = (project.products as StudioProduct[]).map((p) => STUDIO_PRODUCT_LABELS[p]).join(", ");
  const selected = new Set<string>(project.scopeItems ?? []);
  const scopeOptions = [...new Set<string>([...INQUIRY_SCOPES, ...selected])];
  const lead = members.find((person) => person.isLead);
  const team = members.filter((person) => !person.isLead);
  const memberIds = new Set(team.map((person) => person.id));
  const everyone = [...team, ...candidates].sort((a, b) => a.name.localeCompare(b.name));
  const owners = [...(lead ? [lead] : []), ...everyone];
  const saved = new Map((project.setupPhases ?? []).map((phase: SavedPhase) => [phase.name, phase]));
  const startDate = project.startDate ? toDateInput(project.startDate) : "";
  const deliveryDate = project.deliveryDate ? toDateInput(project.deliveryDate) : "";
  const workdays = startDate && deliveryDate ? countWorkingDays(startDate, deliveryDate) : null;

  return (
    <form id="setup-form" action={saveProjectSetupAllAction} className="setup-form form-wide">
      <input type="hidden" name="projectId" value={id} />

      <section className="setup-block">
        <header className="setup-block-head"><span>01</span><h2>Overview</h2></header>
        <p className="setup-line"><span className="muted">Template</span> {template}</p>
        <div className="form-group">
          <label>Scope</label>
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
          <label htmlFor="brief">Project brief</label>
          <textarea id="brief" name="brief" rows={4} className="textarea" defaultValue={project.brief} placeholder="Describe the project, its goals and what the client expects" />
        </div>
      </section>

      <section className="setup-block">
        <header className="setup-block-head"><span>02</span><h2>Timeline</h2></header>
        <div className="form-cols">
          <div className="form-group">
            <label htmlFor="startDate">Start date</label>
            <DatePickerInput id="startDate" name="startDate" label="Project start date" defaultValue={startDate} disabled={false} />
          </div>
          <div className="form-group">
            <label htmlFor="deliveryDate">Delivery date</label>
            <DatePickerInput id="deliveryDate" name="deliveryDate" label="Delivery date" defaultValue={deliveryDate} disabled={false} />
          </div>
        </div>
        <p className="hint" style={{ margin: 0 }}>
          {workdays === null ? "Working days are counted Sunday to Thursday." : `${workdays} working ${workdays === 1 ? "day" : "days"} · Sunday to Thursday`}
        </p>
      </section>

      <section className="setup-block">
        <header className="setup-block-head"><span>03</span><h2>Team</h2></header>
        <p className="hint" style={{ margin: 0 }}>Assign team members</p>
        <div className="check-list" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "0.6rem" }}>
          {everyone.map((person) => (
            <label key={person.id}>
              <input type="checkbox" name="teamUserIds" value={person.id} defaultChecked={memberIds.has(person.id)} />
              <span className="setup-person">
                <span>{person.name}</span>
                {person.title ? <small className="muted">{person.title}</small> : null}
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="setup-block">
        <header className="setup-block-head"><span>04</span><h2>Phases</h2></header>
        <p className="hint" style={{ margin: 0 }}>Fill in only the phases that apply. Duration, owner and deliverables are all optional.</p>
        <div className="setup-phases">
          {PROJECT_SETUP_PHASES.map((name, index) => {
            const phase = saved.get(name) as SavedPhase | undefined;
            const ownerId = phase?.ownerId ? String(phase.ownerId) : "";
            return (
              <div className="setup-phase" key={name}>
                <h3>{name}</h3>
                <div className="setup-phase-fields">
                  <div className="form-group">
                    <label htmlFor={`duration-${index}`}>Days</label>
                    <input id={`duration-${index}`} name={`duration-${index}`} type="number" min="1" max="3650" step="1" className="input" defaultValue={phase?.durationDays || ""} />
                  </div>
                  <div className="form-group">
                    <label htmlFor={`owner-${index}`}>Owner</label>
                    <select id={`owner-${index}`} name={`owner-${index}`} className="select" defaultValue={ownerId}>
                      <option value="">Not assigned</option>
                      {owners.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group setup-phase-wide">
                    <label htmlFor={`deliverables-${index}`}>Deliverables</label>
                    <textarea id={`deliverables-${index}`} name={`deliverables-${index}`} rows={2} maxLength={5000} className="textarea" defaultValue={phase?.deliverables ?? ""} placeholder="What this phase delivers" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="form-actions">
        <SubmitButton>Save project setup</SubmitButton>
        {cancelHref ? <Link className="btn btn-ghost" href={cancelHref}>Cancel</Link> : null}
      </div>
    </form>
  );
}
