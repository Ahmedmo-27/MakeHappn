import Link from "next/link";
import { connection } from "next/server";
import { Banner } from "@/components/banner";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, DueChip, PriorityMark, StatusPill, nextAction, readableTaskTitle } from "@/components/tasks/task-ui";
import { DATA_OFFLINE, orEmpty } from "@/lib/db";
import { utcToday, readMessage } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { createLeaveFormAction } from "@/app/actions/studio-ops";
import { quickTaskStatusAction } from "@/app/actions/task-workspace";
import { rosterForOps, studioTasks, type StudioTask } from "@/services/studio-ops";

export type TaskWorkbenchView = "mine" | "team" | "week" | "overdue";

const VIEW_PATH: Record<TaskWorkbenchView, string> = {
  mine: "/tasks",
  team: "/tasks/team",
  week: "/tasks/week",
  overdue: "/tasks/overdue",
};
const FOCUSES = ["overdue", "soon", "review"] as const;
type Focus = (typeof FOCUSES)[number];
const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
const DAY = 86_400_000;

function idOf(value: unknown) {
  if (value && typeof value === "object" && "_id" in value) return String((value as { _id: unknown })._id);
  return value ? String(value) : "";
}

export async function TaskWorkbench({
  view,
  searchParams,
}: {
  view: TaskWorkbenchView;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const loaded = await orEmpty(() => Promise.all([studioTasks(), rosterForOps()]), null);
  const tasks = loaded?.[0] ?? [];
  const roster = loaded?.[1] ?? [];
  const flash = readMessage(params);
  const now = new Date();
  const today = utcToday(now).getTime();
  const dayOf = (task: StudioTask) => (task.dueDate ? utcToday(new Date(task.dueDate)).getTime() : null);
  const isOverdue = (task: StudioTask) => task.status !== "done" && dayOf(task) !== null && dayOf(task)! < today;
  const isSoon = (task: StudioTask) =>
    task.status !== "done" && dayOf(task) !== null && dayOf(task)! >= today && dayOf(task)! <= today + 3 * DAY;
  const isReview = (task: StudioTask) => task.status === "in_review";
  const focusTests: Record<Focus, (task: StudioTask) => boolean> = { overdue: isOverdue, soon: isSoon, review: isReview };

  const mine = (owner: unknown) => idOf(owner) === user.id;
  const open = tasks.filter((task) => task.status !== "done");
  const includeCompleted = view !== "overdue" && params.completed === "yes";
  const projectId = typeof params.project === "string" ? params.project : "";
  const ownerId = typeof params.owner === "string" ? params.owner : "";
  const focus = FOCUSES.find((item) => item === params.focus);

  const inView = (includeCompleted ? tasks : open).filter((task) => {
    if (view === "team") return true;
    if (view === "overdue") return isOverdue(task);
    if (view === "week") return dayOf(task) !== null && dayOf(task)! <= today + 7 * DAY;
    return mine(task.accountableOwnerId);
  });
  const base = inView.filter((task) =>
    (!projectId || task.projectId?._id === projectId) &&
    (!ownerId || task.accountableOwnerId?._id === ownerId),
  );
  const visible = focus ? base.filter(focusTests[focus]) : base;
  const counts = {
    all: base.length,
    overdue: base.filter(isOverdue).length,
    soon: base.filter(isSoon).length,
    review: base.filter(isReview).length,
  };
  const doneThisWeek = tasks.filter(
    (task) => task.status === "done" && task.updatedAt && new Date(task.updatedAt).getTime() >= now.getTime() - 7 * DAY,
  ).length;

  function href(next: Partial<Record<"focus" | "completed" | "project" | "owner", string>> = {}) {
    const merged = { focus: focus ?? "", completed: includeCompleted ? "yes" : "", project: projectId, owner: ownerId, ...next };
    const query = new URLSearchParams(Object.entries(merged).filter(([, value]) => value)).toString();
    return query ? `${VIEW_PATH[view]}?${query}` : VIEW_PATH[view];
  }
  const filtered = Boolean(focus || projectId || ownerId);

  const load = roster.map((person) => {
    const owned = open.filter((task) => idOf(task.accountableOwnerId) === String(person._id));
    const hours = person.weeklyCapacityHours || 40;
    return { person, count: owned.length, hours, pressure: Math.round((owned.length * 4 / hours) * 100) };
  }).sort((a, b) => b.pressure - a.pressure);

  const isOwner = user.role === "owner";
  const projects = new Map(
    tasks.flatMap((task) => task.projectId ? [[task.projectId._id, task.projectId] as const] : []),
  );
  const owners = new Map(
    tasks.flatMap((task) => task.accountableOwnerId ? [[task.accountableOwnerId._id, task.accountableOwnerId] as const] : []),
  );

  const urgency = (task: StudioTask) => [
    task.status === "done" ? 1 : 0,
    isOverdue(task) ? 0 : 1,
    dayOf(task) ?? Number.MAX_SAFE_INTEGER,
    PRIORITY_RANK[task.priority] ?? 2,
  ];
  const compareUrgency = (a: StudioTask, b: StudioTask) => {
    const left = urgency(a);
    const right = urgency(b);
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) return left[index] - right[index];
    }
    return 0;
  };
  const groups = new Map<string, { project: StudioTask["projectId"]; tasks: StudioTask[] }>();
  for (const task of [...visible].sort(compareUrgency)) {
    const key = task.projectId?._id ?? "unavailable";
    const group = groups.get(key) ?? { project: task.projectId, tasks: [] };
    group.tasks.push(task);
    groups.set(key, group);
  }
  const orderedGroups = [...groups.entries()].sort(
    ([, a], [, b]) => b.tasks.filter(isOverdue).length - a.tasks.filter(isOverdue).length,
  );

  const chips: Array<{ id: "" | Focus; label: string; count: number }> = [
    { id: "", label: "All open", count: counts.all },
    { id: "overdue", label: "Overdue", count: counts.overdue },
    { id: "soon", label: "Due in 3 days", count: counts.soon },
    { id: "review", label: "In review", count: counts.review },
  ];

  return (
    <>
      <Banner error={flash.error ?? (loaded ? undefined : DATA_OFFLINE)} notice={flash.notice} />

      <div className="tw-toolbar">
        <nav className="tw-chips" aria-label="Quick filters">
          {chips.map((chip) => {
            const active = (focus ?? "") === chip.id;
            const tone = chip.id === "overdue" && chip.count > 0 ? " is-danger" : "";
            return (
              <Link key={chip.id || "all"} href={href({ focus: chip.id })} className={`tw-chip-link${active ? " is-active" : ""}${tone}`} aria-current={active ? "true" : undefined}>
                {chip.label}<b>{chip.count}</b>
              </Link>
            );
          })}
        </nav>
        <p className="tw-toolbar-note">{doneThisWeek} completed in the last 7 days</p>
      </div>

      <div className="split">
        <section className="stack task-project-list" aria-label="Tasks by project">
          <form className="tw-filters" action={VIEW_PATH[view]}>
            {focus ? <input type="hidden" name="focus" value={focus} /> : null}
            {includeCompleted ? <input type="hidden" name="completed" value="yes" /> : null}
            <AutoSubmitSelect className="select" name="project" defaultValue={projectId} aria-label="Filter by project">
              <option value="">All projects</option>
              {[...projects.values()].map((project) => (
                <option key={project._id} value={project._id}>{project.code} · {project.name}</option>
              ))}
            </AutoSubmitSelect>
            <AutoSubmitSelect className="select" name="owner" defaultValue={ownerId} aria-label="Filter by team member">
              <option value="">All members</option>
              {[...owners.values()].map((owner) => (
                <option key={owner._id} value={owner._id}>{owner.name}{owner.title ? ` · ${owner.title}` : ""}</option>
              ))}
            </AutoSubmitSelect>
            <noscript><button className="btn btn-ghost" type="submit">Apply</button></noscript>
            {view !== "overdue" ? (
              <Link className="tw-toggle" href={href({ completed: includeCompleted ? "" : "yes" })} aria-pressed={includeCompleted}>
                {includeCompleted ? "Hide completed" : "Show completed"}
              </Link>
            ) : null}
            {filtered ? <Link className="tw-clear" href={VIEW_PATH[view]}>Clear filters</Link> : null}
          </form>

          {visible.length === 0 ? (
            <div className="tw-empty">
              <span className="tw-empty-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
              </span>
              {filtered ? (
                <>
                  <h2>No tasks match these filters</h2>
                  <p>Try a different project or person, or clear the filters.</p>
                  <p><Link className="btn btn-ghost" href={VIEW_PATH[view]}>Clear filters</Link></p>
                </>
              ) : view === "mine" ? (
                <>
                  <h2>You&apos;re all caught up</h2>
                  <p>Nothing is assigned to you right now. When a project lead gives you a task, it will show up here.</p>
                  <p className="tw-empty-actions">
                    <Link className="btn btn-primary" href="/tasks/team">See team tasks</Link>
                    <Link className="btn btn-ghost" href="/projects">Browse projects</Link>
                  </p>
                </>
              ) : (
                <>
                  <h2>{view === "overdue" ? "Nothing is overdue" : "No tasks in this view"}</h2>
                  <p>{view === "overdue" ? "Every task is on schedule. Nice work." : "Tasks appear here when they are due this week."}</p>
                </>
              )}
            </div>
          ) : (
            orderedGroups.map(([key, group]) => {
              const overdueCount = group.tasks.filter(isOverdue).length;
              const openCount = group.tasks.filter((task) => task.status !== "done").length;
              const doneCount = group.tasks.length - openCount;
              return (
                <details className="tw-group" key={key} open>
                  <summary>
                    <span className="tw-group-title">
                      <span className="tw-group-code">{group.project?.code ?? "Project unavailable"}</span>
                      <strong>{group.project?.name ?? "Unlinked tasks"}</strong>
                    </span>
                    <span className="tw-group-meta">
                      {overdueCount > 0 ? <span className="tw-chip tw-chip-danger">{overdueCount} overdue</span> : null}
                      <span className="tw-group-count">{openCount} open{doneCount ? ` · ${doneCount} done` : ""}</span>
                    </span>
                  </summary>
                  {group.project ? (
                    <p className="tw-group-links"><Link href={`/projects/${group.project._id}/board`}>Open project board →</Link></p>
                  ) : null}
                  <ul className="tw-rows">
                    {group.tasks.map((task) => {
                      const owner = task.accountableOwnerId;
                      const action = mine(owner) ? nextAction(task.status) : null;
                      return (
                        <li key={String(task._id)} className={`tw-row${isOverdue(task) ? " is-overdue" : ""}${task.status === "done" ? " is-done" : ""}`}>
                          <div className="tw-row-main">
                            <Link className="tw-row-title" href={`/tasks/${task._id}`}>{readableTaskTitle(task.title)}</Link>
                            <div className="tw-row-meta">
                              <StatusPill status={task.status} />
                              {task.priority === "urgent" || task.priority === "high" ? <PriorityMark priority={task.priority} /> : null}
                              {view !== "mine" ? <span>{owner?.name ?? "Unassigned"}</span> : null}
                            </div>
                          </div>
                          <div className="tw-row-side">
                            <DueChip due={task.dueDate} status={task.status} />
                            {view !== "mine" ? <Avatar name={owner?.name} title={owner?.title} decorative /> : null}
                            {action ? (
                              <form action={quickTaskStatusAction}>
                                <input type="hidden" name="taskId" value={String(task._id)} />
                                <input type="hidden" name="status" value={action.to} />
                                <input type="hidden" name="returnTo" value={href()} />
                                <SubmitButton variant="ghost" className="btn btn-ghost tw-quick">{action.label}</SubmitButton>
                              </form>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              );
            })
          )}
        </section>

        <section className="stack">
          <div className="panel">
            <div className="section-head">
              <h2>Weekly workload</h2>
            </div>
            <ul className="tw-load">
              {load.map(({ person, count, hours, pressure }) => (
                <li key={String(person._id)}>
                  <div className="tw-load-head">
                    <span>{person.name}</span>
                    <span className="muted">{count} open · {pressure}%</span>
                  </div>
                  <div className="tw-meter" role="img" aria-label={`${person.name}: ${pressure}% of ${hours}h weekly capacity`}>
                    <span className={pressure > 100 ? "is-over" : pressure > 75 ? "is-high" : ""} style={{ width: `${Math.min(pressure, 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="panel">
            <h2>Leave</h2>
            {isOwner ? (
              <p className="muted" style={{ marginTop: 0 }}>
                Review and manage leave on <Link href="/people/leave">Team leave</Link>.
              </p>
            ) : (
              <details className="disclosure">
                <summary>Request leave</summary>
                <form action={createLeaveFormAction} className="stack" style={{ marginTop: "1rem" }}>
                  <input type="hidden" name="userId" value={user.id} />
                  <label className="field">
                    <span>From</span>
                    <input className="input" type="date" name="startDate" required />
                  </label>
                  <label className="field">
                    <span>To</span>
                    <input className="input" type="date" name="endDate" required />
                  </label>
                  <label className="field">
                    <span>Reason</span>
                    <input className="input" name="reason" />
                  </label>
                  <p className="hint">Requests are reviewed under Team leave after you submit.</p>
                  <SubmitButton>Send request</SubmitButton>
                </form>
              </details>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
