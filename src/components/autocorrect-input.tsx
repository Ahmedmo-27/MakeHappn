"use client";

import { useState } from "react";
import { tidyContact, toTitleCase } from "@/lib/domain";

/** Text field that tidies what you typed once you leave it. Names and places become "Title Case"; contacts only lose stray spaces. */
export function AutoCorrectInput({
  kind = "title",
  required = false,
  ...props
}: {
  id: string;
  name: string;
  kind?: "title" | "contact";
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
}) {
  const [value, setValue] = useState("");
  const fix = kind === "contact" ? tidyContact : toTitleCase;
  return (
    <input
      {...props}
      type="text"
      required={required}
      className="input"
      autoComplete="off"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => setValue((current) => fix(current))}
    />
  );
}
