import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createIndependentMarketingAction } from "@/app/actions/marketing";
import { Banner, PageFallback } from "@/components/banner";
import { SubmitButton } from "@/components/submit-button";
import { readMessage } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";

export default function NewMarketingProjectPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Suspense fallback={<PageFallback label="Loading marketing project" />}><NewProject searchParams={searchParams} /></Suspense>;
}

async function NewProject({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [, params] = await Promise.all([getCurrentUser(), searchParams]);
  const flash = readMessage(params);
  return (
    <div className="page stack marketing-workspace">
      <Banner {...flash} />
      <Link href="/marketing">Back to marketing</Link>
      <header className="page-header"><div><p className="kicker">Independent initiative</p><h1>New marketing project</h1><p className="lede">Create a studio campaign without a client project. Add its plan and content next.</p></div></header>
      <form action={createIndependentMarketingAction} className="panel stack form-card">
        <label className="field"><span>Project name</span><input name="name" className="input" maxLength={160} required placeholder="e.g. Studio stories - December" /></label>
        <div><SubmitButton>Create marketing project</SubmitButton></div>
      </form>
    </div>
  );
}
