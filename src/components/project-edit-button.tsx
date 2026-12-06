"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** On the setup tabs this switches the tab into edit mode; elsewhere it opens the full project form. */
export function EditProjectButton({ projectId, setupComplete }: { projectId: string; setupComplete: boolean }) {
  const pathname = usePathname();
  const editing = useSearchParams().get("edit") === "1";
  const base = `/projects/${projectId}/setup`;
  const onSetupTab = pathname === base || pathname.startsWith(`${base}/`);

  if (onSetupTab && (editing || setupComplete)) return null;
  return (
    <Link className="btn btn-ghost" href={onSetupTab ? `${pathname}?edit=1` : `/projects/${projectId}/edit`}>
      Edit project
    </Link>
  );
}
