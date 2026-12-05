"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  variant = "primary",
  className,
  style,
  name,
  value,
}: {
  children: React.ReactNode;
  variant?: "primary" | "ghost" | "danger" | "success";
  className?: string;
  style?: React.CSSProperties;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  const defaultClass = `btn btn-${variant}`;
  return (
    <button className={className ?? defaultClass} style={style} name={name} value={value} disabled={pending} aria-busy={pending}>
      {pending ? "Saving…" : children}
    </button>
  );
}
