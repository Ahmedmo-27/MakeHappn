import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Banner, PageFallback } from "@/components/banner";
import { SubmitButton } from "@/components/submit-button";
import { DueChip, StatusPill, readableTaskTitle } from "@/components/tasks/task-ui";
import { TASK_STATUSES, STATUS_LABEL, STAGE_LABELS } from "@/lib/domain";
import { formatDate, formatDateTime, readMessage } from "@/lib/format";
import { getTaskWorkspace } from "@/services/task-workspace";
import {
  acknowledgeTaskBriefAction,
  commentOnWorkspaceAction,
  saveTaskBriefAction,
  scheduleTaskCallAction,
  submitTaskWorkAction,
  updateWorkspaceStatusAction,
} from "@/app/actions/task-workspace";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function TaskPage(props: PageProps) {
  return <Suspense fallback={<PageFallback label="Loading task workspace" />}><TaskDetail {...props} /></Suspense>;
}

async function TaskDetail({ params, searchParams }: PageProps) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const task = await getTaskWorkspace(id).catch((error: unknown) => {
    // A deleted task or a task the person cannot see should land on the not-found page, not crash.
    if (error instanceof Error && /not found/i.test(error.message)) notFound();
    throw error;
  });
  const flash = readMessage(query);
  const tab = query.tab === "files" || query.tab === "updates" ? query.tab : "brief";
  const tabs = [
    { id: "brief", label: "Brief", count: 0 },
    { id: "files", label: "Files", count: task.submissions.length },
    { id: "updates", label: "Updates", count: task.comments.length },
  ];
  const taskId = <input type="hidden" name="taskId" value={task.id} />;
  const canCall = task.canUpdate || task.canAcknowledge;

  const submitted = task.submissions.length > 0;
  const inReview = task.status === "in_review";
  const finished = task.status === "approved" || task.status === "done";
  // Once work is submitted or reviewed, the brief was necessarily read; confirming it or asking questions no longer applies.
  const briefOpen = !(submitted || inReview || finished);
  const read = !briefOpen || (task.canAcknowledge ? Boolean(task.acknowledgedAt) : task.acknowledgements.length > 0);
  const steps = [
    { label: "Read the brief", done: read },
    { label: "Submit work", done: submitted || inReview || finished },
    { label: "Review", done: finished },
  ];
  const currentStep = steps.findIndex((step) => !step.done);
  const ownerName = task.owner?.name ?? "The assignee";
  const next: { title: string; text: string; cta?: { href: string; label: string } } = finished
    ? { title: "This task is complete", text: "The work has been approved. Nothing is left to do." }
    : !read
      ? task.canAcknowledge
        ? { title: "Start here: read the brief", text: "Check the objective, deliverables and files, then confirm — or book a call if anything is unclear.", cta: { href: `/tasks/${id}?tab=brief#respond`, label: "Confirm the brief" } }
        : { title: "Waiting for the brief to be confirmed", text: `${ownerName} has not confirmed the brief yet.` }
      : !(submitted || inReview)
        ? task.canUpdate && task.canAcknowledge
          ? { title: "Next: submit your work", text: "Share a link to your files and a short note for the reviewer.", cta: { href: `/tasks/${id}?tab=files#submit`, label: "Submit work" } }
          : { title: "Work in progress", text: `${ownerName} is working on this task.` }
        : { title: "With the reviewer", text: `${task.reviewer?.name ?? "The reviewer"} will review it. Feedback appears in Updates.` };
  const quick: Array<{ to: string; label: string; variant: "primary" | "success" | "ghost" }> = [];
  if (task.canUpdate) {
    if (task.status === "backlog" || task.status === "todo") quick.push({ to: "in_progress", label: "Start work", variant: "primary" });
    if (task.status === "in_progress") quick.push({ to: "in_review", label: "Send for review", variant: "primary" });
    if (task.canManage && task.status === "in_review") {
      quick.push({ to: "approved", label: "Approve", variant: "success" }, { to: "in_progress", label: "Request changes", variant: "ghost" });
    }
    if (task.canManage && task.status === "approved") quick.push({ to: "done", label: "Mark done", variant: "success" });
  }

  return (
    <div className="stack task-workspace">
      <Banner error={flash.error} notice={flash.notice} />
      <div className="row">
        <Link href="/tasks">← Back to tasks</Link>
        <Link href={`/projects/${task.project.id}/board`}>Project board</Link>
      </div>
      <header className="panel stack">
        <p className="kicker">{task.project.code} · {task.project.name}</p>
        <div className="task-project-heading">
          <h2>{readableTaskTitle(task.title)}</h2>
          <div className="tw-head-chips">
            <StatusPill status={task.status} />
            <DueChip due={task.dueDate} status={task.status} />
          </div>
        </div>
        <dl className="task-facts">
          <div><dt>Owner</dt><dd>{task.owner?.name ?? "Unassigned"}{task.owner?.title ? <small>{task.owner.title}</small> : null}</dd></div>
          <div><dt>Reviewer</dt><dd>{task.reviewer?.name ?? "Not assigned"}</dd></div>
          <div><dt>Due date</dt><dd>{task.dueDate ? formatDate(task.dueDate) : "Not set"}</dd></div>
          <div><dt>Lead time</dt><dd>{task.leadTimeDays === null ? "Not set" : `${task.leadTimeDays} working days`}</dd></div>
          <div><dt>Priority</dt><dd className="task-capitalize">{task.priority}</dd></div>
          {task.stage ? <div><dt>Stage</dt><dd>{STAGE_LABELS[task.stage].title}</dd></div> : null}
        </dl>
        {task.collaborators.length ? <p className="hint">With {task.collaborators.map((member) => member.name).join(", ")}</p> : null}
        {quick.length ? (
          <div className="tw-actions">
            {quick.map((action) => (
              <form key={action.to} action={updateWorkspaceStatusAction}>
                {taskId}
                <input type="hidden" name="status" value={action.to} />
                <SubmitButton variant={action.variant}>{action.label}</SubmitButton>
              </form>
            ))}
          </div>
        ) : null}
      </header>

      <ol className="tw-steps" aria-label="Task progress">
        {steps.map((step, index) => (
          <li key={step.label} className={`tw-step${step.done ? " is-done" : index === currentStep ? " is-current" : ""}`} aria-current={index === currentStep ? "step" : undefined}>
            <span className="tw-step-num" aria-hidden="true">
              {step.done ? <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg> : index + 1}
            </span>
            <span>{step.label}{step.done ? <span className="sr-only"> (done)</span> : null}</span>
          </li>
        ))}
      </ol>
      <div className="tw-next" role="status">
        <p><strong>{next.title}</strong><span className="muted">{next.text}</span></p>
        {next.cta ? <Link className="btn btn-primary" href={next.cta.href}>{next.cta.label}</Link> : null}
      </div>

      <nav className="tabs" aria-label="Task workspace">
        {tabs.map((item) => <Link key={item.id} className={tab === item.id ? "tab active" : "tab"} href={`/tasks/${id}?tab=${item.id}`} aria-current={tab === item.id ? "page" : undefined}>{item.label}{item.count ? <span className="tw-tab-count">{item.count}</span> : null}</Link>)}
      </nav>

      {tab === "brief" ? (
        <div className="stack">
          <section className="panel stack">
            <h3>Objective &amp; brief</h3>
            <p className="task-copy">{task.description || "The project lead has not added a brief yet."}</p>
            <h3>Expected deliverables</h3>
            <p className="task-copy">{task.expectedDeliverables || "No expected deliverables added yet."}</p>
            <h3>References &amp; inputs</h3>
            {task.referenceLinks.length ? (
              <ul>{task.referenceLinks.map((link, index) => <li key={`${index}-${link.url}`}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a></li>)}</ul>
            ) : <p className="muted">No reference files linked yet.</p>}
          </section>

          {briefOpen ? (
          <section className="panel stack" id="respond" aria-label="Brief acknowledgment">
            <h3>Your response to this brief</h3>
            {task.acknowledgedAt ? (
              <p className="badge badge-good">You acknowledged this brief on {formatDateTime(task.acknowledgedAt)}</p>
            ) : task.canAcknowledge ? (
              <form action={acknowledgeTaskBriefAction} className="stack">
                {taskId}
                <input type="hidden" name="acknowledged" value="yes" />
                <div><SubmitButton variant="success">I have read and understood the brief</SubmitButton></div>
              </form>
            ) : <p className="muted">The assigned team acknowledges the brief here.</p>}
            {canCall ? (
              <details className="disclosure">
                <summary>{task.acknowledgedAt || !task.canAcknowledge ? "I have questions · Schedule call" : "I have read and understood the brief, but I have questions"}</summary>
                <form action={scheduleTaskCallAction} className="stack task-call-form">
                  {taskId}
                  <label className="field"><span>Call date &amp; time</span><input className="input" type="datetime-local" name="callAt" required /></label>
                  <label className="field"><span>Questions / agenda</span><textarea className="textarea" name="questions" rows={3} maxLength={2000} /></label>
                  <p className="hint">Opens Google Calendar with the task team as guests. Add Google Meet, then save and send the invitation there.{task.canAcknowledge && !task.acknowledgedAt ? " This also confirms you have read the brief." : ""}</p>
                  <div><SubmitButton>Schedule call</SubmitButton></div>
                </form>
              </details>
            ) : null}
            {task.acknowledgements.length ? <p className="hint">Acknowledged by {task.acknowledgements.map((entry) => entry.name).join(", ")}</p> : null}
          </section>
          ) : task.acknowledgements.length ? (
            <p className="hint">Brief acknowledged by {task.acknowledgements.map((entry) => entry.name).join(", ")}</p>
          ) : null}

          <section className="panel stack" aria-label="Notes and comments">
            <h3>Notes &amp; comments</h3>
            {task.comments.slice(-3).map((comment) => <article key={comment.id} className="task-update"><strong>{comment.author}</strong><p className="hint">{formatDateTime(comment.createdAt)}</p><p className="task-copy">{comment.body}</p></article>)}
            {task.comments.length > 3 ? <p className="hint"><Link href={`/tasks/${id}?tab=updates`}>View all {task.comments.length} comments</Link></p> : null}
            <form action={commentOnWorkspaceAction} className="stack">
              {taskId}
              <input type="hidden" name="returnTab" value="brief" />
              <label className="field"><span>Add a note or comment</span><textarea className="textarea" name="body" rows={3} required maxLength={8000} /></label>
              <div><SubmitButton>Add comment</SubmitButton></div>
            </form>
          </section>

          {task.canUpdate ? (
            <form action={updateWorkspaceStatusAction} className="panel task-filters">
              {taskId}
              <label className="field"><span>Task status</span><select className="select" name="status" defaultValue={task.status}>{TASK_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}</select></label>
              <SubmitButton>Save status</SubmitButton>
            </form>
          ) : null}

          {task.canEditBrief ? (
            <details className="panel disclosure">
              <summary>Edit task brief</summary>
              <form action={saveTaskBriefAction} className="stack task-call-form">
                {taskId}
                <label className="field"><span>Objective &amp; brief</span><textarea className="textarea" name="description" rows={5} defaultValue={task.description} maxLength={8000} /></label>
                <label className="field"><span>Expected deliverables</span><textarea className="textarea" name="expectedDeliverables" rows={4} defaultValue={task.expectedDeliverables} maxLength={8000} /></label>
                <label className="field"><span>Reference files / brand guidelines</span><textarea className="textarea" name="referenceLinks" rows={4} defaultValue={task.referenceLinks.map((link) => `${link.label} | ${link.url}`).join("\n")} placeholder={"Brand guidelines | https://drive.google.com/...\nVisual references | https://..."} /><small>One Label | https://link per line. Use shared file or folder links (up to 20).</small></label>
                <div className="task-filters">
                  <label className="field"><span>Lead time (working days)</span><input className="input" type="number" name="leadTimeDays" min={0} step={1} defaultValue={task.leadTimeDays ?? ""} /></label>
                  <label className="field"><span>Reviewer</span><select className="select" name="reviewerId" defaultValue={task.reviewer?.id ?? ""}><option value="">Project lead</option>{task.members.map((member) => <option key={member.id} value={member.id}>{member.name}{member.title ? ` · ${member.title}` : ""}</option>)}</select></label>
                </div>
                <p className="hint">Changing the brief, deliverables, or references resets acknowledgment so the team can review the new version.</p>
                <div><SubmitButton>Save brief</SubmitButton></div>
              </form>
            </details>
          ) : null}
        </div>
      ) : null}

      {tab === "files" ? (
        <div className="stack">
          <section className="panel stack">
            <h3>Reference files</h3>
            {task.referenceLinks.length ? <ul>{task.referenceLinks.map((link, index) => <li key={`${index}-${link.url}`}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a></li>)}</ul> :             <p className="muted">No reference files linked yet. The project lead or task creator can add them under Edit task brief.</p>}
          </section>
          {task.canUpdate && task.canAcknowledge ? (
            <form action={submitTaskWorkAction} className="panel stack" id="submit">
              <h3>Submit your work</h3>
              {taskId}
              {!task.acknowledgedAt ? <p className="hint"><Link href={`/tasks/${id}`}>Read and acknowledge the brief</Link> before submitting work.</p> : null}
              <fieldset className="stack task-fieldset" disabled={!task.acknowledgedAt}>
                <label className="field"><span>Work file / folder link</span><input className="input" type="url" name="url" maxLength={2000} placeholder="https://drive.google.com/..." /></label>
                <label className="field"><span>Submission notes</span><textarea className="textarea" name="notes" rows={4} maxLength={8000} /></label>
                <p className="hint">Add a shared work link, notes, or both. Make sure the reviewer has access.</p>
                <div><SubmitButton>Submit work</SubmitButton></div>
              </fieldset>
            </form>
          ) : null}
          <section className="panel stack">
            <h3>Submitted work</h3>
            {task.submissions.length ? task.submissions.toReversed().map((entry, index) => (
              <article className="task-update stack" key={`${index}-${entry.createdAt}`}>
                <strong>{entry.author}</strong><time className="hint" dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
                {entry.url ? <a href={entry.url} target="_blank" rel="noopener noreferrer">Open submitted work ↗</a> : null}
                {entry.notes ? <p className="task-copy">{entry.notes}</p> : null}
              </article>
            )) : <p className="muted">No work submitted yet.</p>}
          </section>
        </div>
      ) : null}

      {tab === "updates" ? (
        <div className="stack">
          <section className="panel stack">
            <h3>Notes &amp; comments</h3>
            {task.comments.map((comment) => <article key={comment.id} className="task-update"><strong>{comment.author}</strong><p className="hint">{formatDateTime(comment.createdAt)}</p><p className="task-copy">{comment.body}</p></article>)}
            {!task.comments.length ? <p className="muted">No comments yet.</p> : null}
            <form action={commentOnWorkspaceAction} className="stack">
              {taskId}
              <label className="field"><span>Add a note or comment</span><textarea className="textarea" name="body" rows={3} required maxLength={8000} /></label>
              <div><SubmitButton>Add comment</SubmitButton></div>
            </form>
          </section>
          <section className="panel stack">
            <h3>Activity</h3>
            {task.activity.length ? task.activity.map((entry) => <article className="task-update" key={entry.id}><p>{entry.author} · {entry.detail}</p><time className="hint" dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time></article>) : <p className="muted">No updates yet.</p>}
          </section>
        </div>
      ) : null}
    </div>
  );
}
