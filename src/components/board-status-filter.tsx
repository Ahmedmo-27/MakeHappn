"use client";

import { useRouter } from "next/navigation";

export function BoardStatusFilter({
  value,
  options,
}: {
  value: string;
  options: { value: string; label: string; href: string }[];
}) {
  const router = useRouter();
  return (
    <div className="pb-status-filter">
      <label htmlFor="board-status-filter">Status</label>
      <select
        id="board-status-filter"
        className="select"
        value={value}
        onChange={(event) => {
          const next = options.find((option) => option.value === event.target.value);
          if (next) router.push(next.href);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
