import { SubmitButton } from "@/components/submit-button";
import { reviewMarketingContentAction, saveMarketingContentAction } from "@/app/actions/marketing";
import { CONTENT_STATUS_LABELS, MARKETING_PLATFORMS, type MarketingContentRecord, type MarketingPlatform } from "@/lib/domain";
import { formatDate, formatDateTime } from "@/lib/format";

export function MarketingStatus({ content }: { content: Pick<MarketingContentRecord, "status" | "needsAttention"> }) {
  const badge = content.needsAttention || content.status === "changes_requested" ? "badge-danger"
    : content.status === "approved" || content.status === "published" ? "badge-good"
    : content.status === "pending_review" ? "badge-review" : "";
  return <span className={`badge ${badge}`}>{content.needsAttention ? "Needs your attention" : CONTENT_STATUS_LABELS[content.status]}</span>;
}

export function MarketingContentForm({
  workspaceId, platform, content,
}: {
  workspaceId: string;
  platform: MarketingPlatform;
  content?: MarketingContentRecord;
}) {
  return (
    <form action={saveMarketingContentAction} className="stack marketing-form">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      {content ? <input type="hidden" name="contentId" value={content.id} /> : null}
      <label className="field"><span>Content title</span><input className="input" name="title" defaultValue={content?.title} maxLength={160} required /></label>
      <label className="field"><span>Caption / concept copy</span><textarea className="textarea" name="caption" rows={5} defaultValue={content?.caption} maxLength={8000} /></label>
      <div className="marketing-fields">
        <label className="field"><span>Platform</span><select className="select" name="platform" defaultValue={content?.platform ?? platform}>{MARKETING_PLATFORMS.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="field"><span>Planned publishing date</span><input className="input" type="date" name="plannedFor" defaultValue={content?.plannedFor?.slice(0, 10)} /></label>
      </div>
      <label className="field"><span>Creative asset / folder link</span><input className="input" type="url" name="assetUrl" defaultValue={content?.assetUrl} placeholder="https://drive.google.com/..." maxLength={2000} /><small>Use a shared HTTP(S) link the reviewer can access.</small></label>
      {content?.status === "approved" ? <p className="hint">Saving a revision clears approval. Submit it again before publishing.</p> : null}
      <div className="marketing-actions">
        <SubmitButton variant="ghost" name="intent" value="draft">Save draft</SubmitButton>
        <SubmitButton name="intent" value="submit">Submit content for approval</SubmitButton>
      </div>
      <p className="hint">Submission requires a saved communication plan and caption. Leadership reviews within 1 working day (Sunday-Thursday).</p>
    </form>
  );
}

export function MarketingContentCard({
  content, canEdit, canReview,
}: {
  content: MarketingContentRecord;
  canEdit: boolean;
  canReview: boolean;
}) {
  return (
    <article className="panel stack marketing-content" id={`content-${content.id}`}>
      <div className="marketing-heading"><div><p className="kicker">{content.platform}</p><h3>{content.title}</h3></div><MarketingStatus content={content} /></div>
      <p className="marketing-copy">{content.caption || "No caption added yet."}</p>
      {content.assetUrl ? <p><a href={content.assetUrl} target="_blank" rel="noopener noreferrer">Open creative assets ↗</a></p> : null}
      {content.plannedFor ? <p className="hint">Planned publishing: {formatDate(content.plannedFor)}</p> : null}
      {content.status === "pending_review" && content.reviewDueAt ? (
        <p className={content.needsAttention ? "banner banner-error" : "hint"}>Review due {formatDateTime(content.reviewDueAt)} · 1 working day</p>
      ) : null}
      {content.reviewNote ? <div className="marketing-feedback"><strong>Review feedback</strong><p className="marketing-copy">{content.reviewNote}</p></div> : null}
      {canReview && content.status === "pending_review" ? (
        <form action={reviewMarketingContentAction} className="stack marketing-form">
          <input type="hidden" name="workspaceId" value={content.workspaceId} />
          <input type="hidden" name="contentId" value={content.id} />
          <label className="field"><span>Review feedback (required when requesting changes)</span><textarea className="textarea" name="note" rows={3} maxLength={2000} /></label>
          <div className="marketing-actions">
            <SubmitButton variant="success" name="status" value="approved">Approve content</SubmitButton>
            <SubmitButton variant="ghost" name="status" value="changes_requested">Request changes</SubmitButton>
          </div>
        </form>
      ) : null}
      {canEdit && content.status === "approved" ? (
        <form action={reviewMarketingContentAction} className="stack">
          <input type="hidden" name="workspaceId" value={content.workspaceId} />
          <input type="hidden" name="contentId" value={content.id} />
          <input type="hidden" name="status" value="published" />
          <div><SubmitButton>Mark as published</SubmitButton></div>
          <p className="hint">Records publishing in the dashboard; it does not post to social platforms.</p>
        </form>
      ) : null}
      {canEdit && content.status !== "pending_review" && content.status !== "published" ? (
        <details className="disclosure">
          <summary>{content.status === "approved" ? "Revise approved content" : "Edit content"}</summary>
          <MarketingContentForm workspaceId={content.workspaceId} platform={content.platform} content={content} />
        </details>
      ) : null}
      <details className="disclosure">
        <summary>Content history</summary>
        <ol className="marketing-history">{content.events.map((event, index) => (
          <li key={index}><strong>{event.action}</strong><p className="hint">{event.byName} · {formatDateTime(event.at)}</p>{event.note ? <p className="marketing-copy">{event.note}</p> : null}</li>
        ))}</ol>
      </details>
    </article>
  );
}
