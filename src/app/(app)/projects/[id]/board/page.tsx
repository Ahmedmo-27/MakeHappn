import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Banner, PageFallback } from "@/components/banner";
import { SubmitButton } from "@/components/submit-button";
import { BoardStatusFilter } from "@/components/board-status-filter";
import { Avatar, DueChip, PriorityMark, readableTaskTitle } from "@/components/tasks/task-ui";
import { getCurrentUser } from "@/lib/session";
import { getProjectById } from "@/services/projects";
import { listProjectBoardTasks, type ProjectTeam } from "@/services/tasks";
import { createProjectTaskAction } from "@/app/actions/tasks";
import {
  BOARD_STATUSES,
  STATUS_LABEL,
  PROJECT_STAGES,
  STAGE_LABELS,
  type ProjectStage,
  type TaskStatus,
} from "@/lib/domain";

type BoardData = Awaited<ReturnType<typeof listProjectBoardTasks>>;
type BoardTask = BoardData["tasks"][number];

function idOf(value: unknown) {
  if (value && typeof value === "object" && "_id" in value) return String((value as { _id: unknown })._id);
  return value ? String(value) : "";
}

export default function ProjectBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading project board" />}>
      <ProjectBoard params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectBoard({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const { id } = await params;
  const [user, project, boardData, sParams] = await Promise.all([
    getCurrentUser(),
    getProjectById(id),
    listProjectBoardTasks(id),
    searchParams,
  ]);

  if (!project) notFound();

  const notice = typeof sParams.notice === "string" ? sParams.notice : undefined;
  const error = typeof sParams.error === "string" ? sParams.error : undefined;

  const lead = project.projectLeadId as unknown as { _id?: unknown; name?: string } | null;
  const canManage =
    user.role === "owner" || !!user.isExecutive || (lead?._id ? lead._id.toString() === user.id : false);
  const { projectTeams, tasks } = boardData;

  return (
    <div className="stack" style={{ gap: "1.5rem" }}>
      <Banner error={error} notice={notice} />

      <div className="pb-head">
        <div>
          <h2>Project tasks</h2>
          <p>Everyone on this project shares one board. Open a task to read its brief and update its status.</p>
        </div>
        {canManage ? (
          <Link className="btn btn-ghost" href={`/projects/${id}/setup?edit=1`}>
            Manage project members
          </Link>
        ) : null}
      </div>

      {projectTeams.length === 0 ? (
        <div className="pb-empty">
          <h3>No project members yet</h3>
          <p>
            {canManage
              ? "Add members in the project setup before creating project tasks."
              : "The project lead must add project members before tasks can be assigned."}
          </p>
        </div>
      ) : null}

      {projectTeams.map((team) => (
        <TeamSection
          key={team.id}
          team={team}
          tasks={tasks.filter((task) => task.teamId === team.id)}
          projectId={id}
          projectStage={project.stage}
          canAddTasks={canManage || team.members.some((member) => member.id === user.id)}
          memberFilter={typeof sParams.member === "string" ? sParams.member : ""}
          statusFilter={BOARD_STATUSES.find((status) => status === sParams.status) ?? ""}
          currentUserId={user.id}
        />
      ))}
    </div>
  );
}

function stageIndex(task: BoardTask) {
  const index = PROJECT_STAGES.indexOf(task.stage as ProjectStage);
  return index === -1 ? PROJECT_STAGES.length : index;
}

function TeamSection({
  team,
  tasks,
  projectId,
  projectStage,
  canAddTasks,
  memberFilter,
  statusFilter,
  currentUserId,
}: {
  team: ProjectTeam;
  tasks: BoardTask[];
  projectId: string;
  projectStage: ProjectStage;
  canAddTasks: boolean;
  memberFilter: string;
  statusFilter: string;
  currentUserId: string;
}) {
  const open = tasks.filter((task) => task.status !== "done").length;
  const owners = team.members;
  const defaultOwnerId = owners.find((person) => person.id === team.leader?.id)?.id ?? owners[0]?.id ?? "";
  const shown = tasks.filter((task) =>
    (!memberFilter || idOf(task.owner) === memberFilter || task.collaborators.some((person) => idOf(person) === memberFilter)) &&
    (!statusFilter || task.status === statusFilter),
  );
  const boardHref = (member: string, status: string) => {
    const query = new URLSearchParams(Object.entries({ member, status }).filter(([, value]) => value)).toString();
    return `/projects/${projectId}/board${query ? `?${query}` : ""}`;
  };
  const byUrgency = (a: BoardTask, b: BoardTask) =>
    stageIndex(a) - stageIndex(b) || String(a.dueDate ?? "9").localeCompare(String(b.dueDate ?? "9"));
  // One section per person (their own tasks), or just the chosen person when filtering.
  const people = memberFilter
    ? owners.filter((person) => person.id === memberFilter).map((person) => ({ id: person.id, name: person.name, title: person.title, tasks: shown }))
    : [
        ...owners.map((person) => ({ id: person.id, name: person.name, title: person.title, tasks: shown.filter((task) => idOf(task.owner) === person.id) })),
        { id: "unassigned", name: "Unassigned", title: "", tasks: shown.filter((task) => !owners.some((person) => person.id === idOf(task.owner))) },
      ];
  const sections = people
    .filter((person) => person.tasks.length > 0)
    .map((person) => ({
      ...person,
      columns: BOARD_STATUSES.map((status) => ({
        status,
        tasks: person.tasks.filter((task) => task.status === status).sort(byUrgency),
      })).filter((column) => column.tasks.length > 0),
    }));

  return (
    <section className="panel stack" style={{ gap: "1.5rem" }}>
      <div className="pb-head">
        <div>
          <h3 style={{ margin: 0, fontSize: "var(--text-lg)" }}>{team.name}</h3>
          <ul className="pb-people" aria-label="Filter tasks by team member">
            <li>
              <Link className={`pb-person${memberFilter ? "" : " is-active"}`} href={boardHref("", statusFilter)} aria-current={memberFilter ? undefined : "true"}>
                <span>Everyone</span>
              </Link>
            </li>
            {owners.map((person) => {
              const active = memberFilter === person.id;
              return (
                <li key={person.id}>
                  <Link
                    className={`pb-person${active ? " is-active" : ""}`}
                    href={boardHref(active ? "" : person.id, statusFilter)}
                    aria-current={active ? "true" : undefined}
                    title={active ? "Show everyone" : `Show ${person.name}'s tasks`}
                  >
                    <Avatar name={person.name} title={person.title} decorative />
                    <span>{person.name}{person.id === team.leader?.id ? <small> · Lead</small> : null}{person.id === currentUserId ? <small> · You</small> : null}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <BoardStatusFilter
            value={statusFilter}
            options={[
              { value: "", label: "All statuses", href: boardHref(memberFilter, "") },
              ...BOARD_STATUSES.map((status) => ({
                value: status,
                label: STATUS_LABEL[status],
                href: boardHref(memberFilter, status),
              })),
            ]}
          />
        </div>
        <span className="badge">{open} open</span>
      </div>

      {canAddTasks && owners.length > 0 ? (
        <details className="disclosure">
          <summary className="btn btn-primary" style={{ cursor: "pointer" }}>
            + Add task
          </summary>
          <div className="card form-card" style={{ marginTop: "1rem", maxWidth: "760px" }}>
            <form action={createProjectTaskAction} className="pb-form">
              <input type="hidden" name="projectId" value={projectId} />

              <fieldset className="pb-fieldset">
                <legend>What needs to be done</legend>
                <div className="form-group">
                  <label>Task title *</label>
                  <input name="title" type="text" required placeholder="e.g. Produce fabrication drawings" className="input" />
                </div>
                <div className="form-group">
                  <label>Objective</label>
                  <textarea name="description" rows={3} placeholder="What is the goal? What context does the team need?" className="textarea" />
                </div>
                <div className="form-group">
                  <label>Expected deliverables</label>
                  <textarea name="expectedDeliverables" rows={2} placeholder="e.g. Moodboard, typography, colour palette" className="textarea" />
                </div>
                <div className="form-group">
                  <label>Reference files / brand guidelines</label>
                  <textarea name="referenceLinks" rows={2} placeholder={"Brand guidelines | https://drive.google.com/...\nVisual references | https://..."} className="textarea" />
                  <small className="hint">One per line, written as: Label | https://link</small>
                </div>
              </fieldset>

              <fieldset className="pb-fieldset">
                <legend>Who and when</legend>
                <div className="pb-two">
                  <div className="form-group">
                    <label>Accountable owner *</label>
                    <select name="accountableOwnerId" required defaultValue={defaultOwnerId} className="select">
                      {owners.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name} {person.title ? `(${person.title})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Due date *</label>
                    <input name="dueDate" type="date" required className="input" />
                  </div>
                  <div className="form-group">
                    <label>Reviewer</label>
                    <select name="reviewerId" defaultValue="" className="select">
                      <option value="">Project lead</option>
                      {owners.map((person) => (
                        <option key={person.id} value={person.id}>{person.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Lead time (working days)</label>
                    <input name="leadTimeDays" type="number" min={0} step={1} className="input" />
                  </div>
                </div>
                <div className="form-group">
                  <label>
                    Collaborators <span className="muted" style={{ fontWeight: "normal" }}>(optional)</span>
                  </label>
                  <div className="check-list" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))" }}>
                    {owners.map((person) => (
                      <label key={person.id}>
                        <input type="checkbox" name="collaboratorIds" value={person.id} />
                        {person.name}
                      </label>
                    ))}
                  </div>
                </div>
              </fieldset>

              <details className="pb-more">
                <summary>More options</summary>
                <div className="stack" style={{ gap: "1rem", marginTop: "1rem" }}>
                  <div className="pb-two">
                    <div className="form-group">
                      <label>Priority</label>
                      <select name="priority" defaultValue="medium" className="select">
                        <option value="urgent">Urgent</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Pipeline stage</label>
                      <select name="stage" defaultValue={projectStage} className="select">
                        {PROJECT_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {STAGE_LABELS[st].number} - {STAGE_LABELS[st].short}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Operational category</label>
                    <select name="taskCategory" defaultValue="deliverable_prerequisite" className="select">
                      <option value="deliverable_prerequisite">Deliverable prerequisite (blocks the stage gate)</option>
                      <option value="continuous_support">Continuous support (does not block)</option>
                      <option value="operational_internal">Operational internal</option>
                    </select>
                  </div>
                  <label className="task-check">
                    <input type="checkbox" name="isGatePrerequisite" value="true" defaultChecked />
                    Must be finished before the project can move to the next stage
                  </label>
                </div>
              </details>

              <div className="form-actions">
                <SubmitButton>Create task</SubmitButton>
              </div>
            </form>
          </div>
        </details>
      ) : null}
      {canAddTasks && owners.length === 0 ? (
        <p className="hint">Add project members in the Team setup tab before adding tasks.</p>
      ) : null}

      {tasks.length === 0 ? (
        <div className="pb-empty">
          <h3>No tasks yet</h3>
          <p>{canAddTasks ? "Use Add task above to create the first task for this project." : "Tasks will appear here once a project member adds them."}</p>
        </div>
      ) : (
        <>
          {shown.length === 0 ? (
            <div className="pb-empty">
              <h3>No tasks match these filters</h3>
              <p>Try another person or status. <Link href={`/projects/${projectId}/board`}>Clear filters</Link></p>
            </div>
          ) : null}
          {sections.map((person) => (
            <section className="pb-person-section" key={person.id} aria-labelledby={`pb-person-${person.id}`}>
              <header className="pb-person-head">
                <Avatar name={person.name} title={person.title} decorative />
                <div>
                  <h4 id={`pb-person-${person.id}`}>{person.name}</h4>
                  {person.title ? <p>{person.title}</p> : null}
                </div>
              </header>
              <div className="pb-board">
                {person.columns.map((column) => (
                  <div className="pb-col" key={column.status}>
                    <div className="pb-col-head">
                      <h5>{STATUS_LABEL[column.status]}</h5>
                    </div>
                    <div className="pb-cards">
                      {column.tasks.map((task) => (
                        <TaskCard key={task.id} task={task} showOwner={idOf(task.owner) !== person.id} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </section>
  );
}

function TaskCard({ task, showOwner }: { task: BoardTask; showOwner: boolean }) {
  const title = readableTaskTitle(task.title);
  const collaborators = task.collaborators.map((person) => person.name).filter(Boolean);

  return (
    <article className={`pb-card is-${task.priority}`}>
      <div className="pb-card-top">
        {task.dueDate || task.status === "done" ? <DueChip due={task.dueDate} status={task.status as TaskStatus} /> : <span />}
        {task.priority === "urgent" || task.priority === "high" ? <PriorityMark priority={task.priority} /> : null}
      </div>

      <h6 className="pb-card-title"><Link href={`/tasks/${task.id}`}>{title}</Link></h6>

      {task.description ? <p className="pb-card-desc">{task.description}</p> : null}

      {showOwner || collaborators.length > 0 ? (
        <div className="pb-card-owner">
          {showOwner ? <Avatar name={task.owner?.name} title={task.owner?.title} decorative /> : null}
          <span>
            {showOwner ? task.owner?.name ?? "Unassigned" : null}
            {collaborators.length > 0 ? <small>{showOwner ? " · " : ""}with {collaborators.join(", ")}</small> : null}
          </span>
        </div>
      ) : null}
    </article>
  );
}
