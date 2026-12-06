import { STATUS_LABEL, type TaskStatus } from "@/lib/domain";
import { dueLabel, initialsOf } from "@/lib/format";

export function DueChip({ due, status }: { due: Date | string | null | undefined; status: TaskStatus }) {
  if (status === "done") return <span className="tw-chip tw-chip-good">Completed</span>;
  const label = dueLabel(due);
  return <span className={`tw-chip tw-chip-${label.tone}`}>{label.text}</span>;
}

export function StatusPill({ status }: { status: TaskStatus }) {
  return <span className={`tw-status tw-s-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function Avatar({ name, title, decorative = false }: { name?: string | null; title?: string; decorative?: boolean }) {
  return (
    <span className="tw-avatar" title={`${name ?? "Unassigned"}${title ? ` · ${title}` : ""}`}>
      <span aria-hidden="true">{initialsOf(name)}</span>
      {decorative ? null : <span className="sr-only">{name ?? "Unassigned"}</span>}
    </span>
  );
}

export function PriorityMark({ priority }: { priority: string }) {
  return <span className={`tw-priority tw-p-${priority}`}>{priority}</span>;
}

/** Turns stage keys such as "07_design_development_refinement" into readable words. */
export function readableTaskTitle(title: string): string {
  return title.replace(/\b\d{2}_([a-z0-9]+(?:_[a-z0-9]+)*)\b/g, (_match, words: string) => {
    const text = words.replaceAll("_", " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
  });
}

/** The status a person normally moves a task to next, and the wording that explains it. */
export function nextAction(status: TaskStatus): { to: TaskStatus; label: string } | null {
  if (status === "backlog" || status === "todo") return { to: "in_progress", label: "Start" };
  if (status === "in_progress") return { to: "in_review", label: "Send for review" };
  return null;
}
