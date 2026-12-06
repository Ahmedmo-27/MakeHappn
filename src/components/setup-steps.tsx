"use client";

import { useSearchParams } from "next/navigation";
import { ModuleTabs, type ModuleTab } from "@/components/module-tabs";

/** The four setup steps. Once setup is finished they stay hidden until someone reopens it. */
export function SetupSteps({ tabs, complete }: { tabs: ModuleTab[]; complete: boolean }) {
  const editing = useSearchParams().get("edit") === "1";
  if (complete && !editing) return null;
  return (
    <ModuleTabs
      ariaLabel="Project setup steps"
      tabs={complete ? tabs.map((tab) => ({ ...tab, href: `${tab.href}?edit=1` })) : tabs}
    />
  );
}
