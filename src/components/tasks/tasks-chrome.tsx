"use client";

import { usePathname } from "next/navigation";
import { ModuleTabs } from "@/components/module-tabs";

const tabs = [
  { href: "/tasks", label: "My tasks", exact: true },
  { href: "/tasks/team", label: "Team" },
  { href: "/tasks/week", label: "This week" },
  { href: "/tasks/overdue", label: "Overdue" },
];

/** Page title and view tabs for the task lists. A single task opens straight to its own header. */
export function TasksChrome() {
  const pathname = usePathname();
  if (!tabs.some((tab) => tab.href === pathname)) return null;

  return (
    <>
      <header className="page-header">
        <div>
          <p className="kicker">Daily execution</p>
          <h1>Tasks &amp; Briefs</h1>
        </div>
      </header>
      <ModuleTabs tabs={tabs} ariaLabel="Task views" style={{ marginBottom: "1.5rem" }} />
    </>
  );
}
