"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** On the setup page this opens the one-page form; elsewhere it opens the full project form. */
export function EditProjectButton({ projectId, setupComplete }: { projectId: string; setupComplete: boolean }) {
  const pathname = usePathname();
  const editing = useSearchParams().get("edit") === "1";
  const base = `/projects/${projectId}/setup`;

  if (pathname === base) {
    if (editing || !setupComplete) return null;
    return <Link className="btn btn-ghost" href={`${base}?edit=1`}>Edit setup</Link>;
  }
  return <Link className="btn btn-ghost" href={`/projects/${projectId}/edit`}>Edit project</Link>;
}
