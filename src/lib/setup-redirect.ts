import "server-only";
import { redirect } from "next/navigation";

/** A finished setup lives on one overview page; send old step URLs there and keep any notice or error. */
export function leaveFinishedSetup(projectId: string, query: Record<string, string | string[] | undefined>): never {
  const params = new URLSearchParams();
  for (const key of ["notice", "error"]) {
    const value = query[key];
    if (typeof value === "string") params.set(key, value);
  }
  const qs = params.toString();
  redirect(`/projects/${projectId}/setup${qs ? `?${qs}` : ""}`);
}
