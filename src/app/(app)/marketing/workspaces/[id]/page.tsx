import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { saveMarketingPlanAction } from "@/app/actions/marketing";
import { Banner, PageFallback } from "@/components/banner";
import { MarketingContentCard, MarketingContentForm } from "@/components/marketing-content";
import { SubmitButton } from "@/components/submit-button";
import { COMMUNICATION_FORMATS, COMMUNICATION_FORMAT_LABELS, MARKETING_PLATFORMS } from "@/lib/domain";
import { readMessage } from "@/lib/format";
import { getMarketingWorkspace } from "@/services/marketing";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function MarketingWorkspacePage(props: Props) {
  return <Suspense fallback={<PageFallback label="Loading marketing workspace" />}><Workspace {...props} /></Suspense>;
}

async function Workspace({ params, searchParams }: Props) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const data = await getMarketingWorkspace(id);
  const { workspace } = data;
  const flash = readMessage(query);
  return (
    <div className="page page-wide stack marketing-workspace">
      <Banner {...flash} />
      <div className="marketing-heading"><Link href="/marketing">Back to marketing</Link>{workspace.project ? <Link href={`/projects/${workspace.project.id}/setup`}>Project overview</Link> : <span className="badge">Independent marketing project</span>}</div>
      <header className="page-header"><div><p className="kicker">{workspace.project?.code ?? "Studio initiative"} · Marketing</p><h1>{workspace.name}</h1><p className="lede">Communication owner: {workspace.ownerName}</p></div></header>
      <section className="panel stack" aria-label="Communication plan">
        <h2>Communication plan</h2>
        {data.canEdit ? (
          <form action={saveMarketingPlanAction} className="stack">
            <input type="hidden" name="workspaceId" value={workspace.id} />
            <fieldset className="marketing-format">
              <legend>Choose communication format</legend>
              {COMMUNICATION_FORMATS.map((format) => (
                <label key={format}><input type="radio" name="format" value={format} defaultChecked={workspace.format === format} required />{COMMUNICATION_FORMAT_LABELS[format]}</label>
              ))}
            </fieldset>
            <label className="field"><span>Platform</span><select name="platform" className="select" defaultValue={workspace.platform}>{MARKETING_PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}</select></label>
            <label className="field"><span>Communication plan</span><textarea className="textarea" name="communicationPlan" rows={4} maxLength={8000} defaultValue={workspace.communicationPlan} required placeholder="What story should we tell, to whom, and through which content?" /></label>
            <div><SubmitButton>Save communication plan</SubmitButton></div>
          </form>
        ) : (
          <><p className="hint">{COMMUNICATION_FORMAT_LABELS[workspace.format]} · {workspace.platform}</p><p className="marketing-copy">{workspace.communicationPlan || "The communication owner has not added a plan yet."}</p></>
        )}
      </section>
      <section className="stack" aria-label="Content pieces">
        <div className="marketing-heading"><h2>Content pieces</h2><span className="badge">{data.content.length} {data.content.length === 1 ? "piece" : "pieces"}</span></div>
        <p className="hint">Draft content, submit it to studio leadership, and keep feedback in one place. Review SLA: 1 working day.</p>
        {data.canEdit ? <details className="panel disclosure" open={!data.content.length}><summary>+ Add content piece</summary><MarketingContentForm workspaceId={workspace.id} platform={workspace.platform} /></details> : null}
        {!data.content.length ? <div className="empty"><p>No content pieces yet.</p></div> : null}
        {data.content.map((content) => <MarketingContentCard key={content.id} content={content} canEdit={data.canEdit} canReview={data.canReview} />)}
      </section>
    </div>
  );
}
