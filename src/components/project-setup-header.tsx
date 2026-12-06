import { formatDate } from "@/lib/format";
import { STUDIO_PRODUCT_LABELS, type StudioProduct } from "@/lib/domain";
import type { ProjectRecord } from "@/services/projects";

type Named = { _id?: unknown; name?: string } | null;

export function isSetupComplete(project: ProjectRecord) {
  const phases = project.setupPhases as Array<{ durationDays?: number }> | undefined;
  return Boolean(
    project.startDate &&
      project.deliveryDate &&
      project.brief &&
      (project.scopeItems?.length ?? 0) > 0 &&
      phases?.some((phase) => Number(phase.durationDays) >= 1),
  );
}

/** Summary card shown at the top of the project setup tabs. */
export function ProjectSetupHeader({ project }: { project: ProjectRecord }) {
  const client = project.clientId as { name?: string; brandName?: string } | null;
  const owner = project.projectLeadId as Named;
  const template = (project.products as StudioProduct[]).map((p) => STUDIO_PRODUCT_LABELS[p]).join(", ");

  return (
    <div className="setup-hero">
      <div className="setup-hero-top">
        <span className="setup-hero-code">{project.code}</span>
      </div>
      <h2 className="setup-hero-title">{project.name}</h2>
      <p className="setup-hero-sub">
        {client?.brandName || client?.name || "Client"} · {template}
      </p>
      <p className="setup-hero-scope">
        Scope: {project.scopeItems?.length ? project.scopeItems.join(" · ") : "Not set"}
      </p>
      <div className="setup-hero-people">
        <div>
          <span className="setup-hero-label">Project Lead</span>
          <strong>{owner?.name ?? "Unassigned"}</strong>
        </div>
        {project.startDate || project.deliveryDate ? (
          <div className="is-end">
            <span className="setup-hero-label">Timeline</span>
            <strong>
              {project.startDate ? formatDate(project.startDate) : "No start date"} →{" "}
              {project.deliveryDate ? formatDate(project.deliveryDate) : "No delivery date"}
            </strong>
          </div>
        ) : null}
      </div>
    </div>
  );
}
