import type { ProjectRecord } from "@/services/projects";

/** A progress tracker for an unfinished project setup, with a button that jumps to the form. */
export function SetupWelcome({ project, memberCount }: { project: ProjectRecord; memberCount: number }) {
  const phases = (project.setupPhases ?? []) as Array<{ durationDays?: number }>;
  const steps = [
    { label: "Overview", done: Boolean(project.brief?.trim()) && (project.scopeItems?.length ?? 0) > 0 },
    { label: "Timeline", done: Boolean(project.startDate && project.deliveryDate) },
    { label: "Team", done: memberCount > 1 },
    { label: "Phases", done: phases.some((phase) => Number(phase.durationDays) >= 1) },
  ];
  const finished = steps.filter((step) => step.done).length;
  const started = finished > 0;

  return (
    <section className="setup-welcome" aria-label="Project setup progress">
      <div className="setup-welcome-top">
        <div>
          <h2>{started ? "Keep going, you are almost there" : "Your project is ready to set up"}</h2>
          <p className="muted">{finished} of {steps.length} sections done</p>
        </div>
        <a className="btn btn-success btn-shine" href="#setup-form">
          {started ? "Continue planning the project" : "Start planning the project"}
        </a>
      </div>
      <div className="setup-meter" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={finished}>
        <span style={{ "--fill": `${(finished / steps.length) * 100}%` } as React.CSSProperties} />
      </div>
      <ol className="setup-checks">
        {steps.map((step, index) => (
          <li key={step.label} className={step.done ? "is-done" : ""} style={{ "--i": index } as React.CSSProperties}>
            <span aria-hidden="true">{step.done ? "✓" : index + 1}</span>
            {step.label}
          </li>
        ))}
      </ol>
    </section>
  );
}
