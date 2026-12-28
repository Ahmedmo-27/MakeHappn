"use client";

import { useRouter } from "next/navigation";

export type StatusFilterOption = { value: string; label: string; count: number };

/** Dropdown at the top right of the project list. Picking a status reloads the page with only that group, opened. */
export function ProjectStatusFilter({ options, value }: { options: StatusFilterOption[]; value: string }) {
  const router = useRouter();
  return (
    <label className="status-filter">
      <span className="sr-only">Filter projects by status</span>
      <select
        className="select"
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          router.replace(next ? `/projects?status=${next}` : "/projects", { scroll: false });
        }}
      >
        <option value="">All statuses</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label} ({option.count})
          </option>
        ))}
      </select>
    </label>
  );
}
