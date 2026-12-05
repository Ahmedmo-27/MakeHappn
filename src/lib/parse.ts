export function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function fieldList(formData: FormData, name: string): string[] {
  return formData
    .getAll(name)
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);
}

/** One "Label | https://link" per line. */
export function parseReferenceLinks(text: string): Array<{ label: string; url: string }> {
  return text.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const separator = line.indexOf("|");
    if (separator < 1) throw new Error("Use Label | https://link for each reference");
    return { label: line.slice(0, separator).trim(), url: line.slice(separator + 1).trim() };
  });
}

/** Whole working days, or null when the field is empty. */
export function parseLeadTime(value: string): number | null {
  if (!value) return null;
  const days = Number(value);
  if (!Number.isInteger(days) || days < 0) throw new Error("Lead time must be a whole number of working days");
  return days;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function assertEmail(value: string): string {
  const email = value.toLowerCase().trim();
  if (!EMAIL.test(email)) throw new Error("Enter a valid email address");
  return email;
}

export function assertName(value: string, label: string, max = 80): string {
  const name = value.trim();
  if (!name) throw new Error(`${label} is required`);
  if (name.length > max) throw new Error(`${label} must be ${max} characters or less`);
  return name;
}

export function assertPassword(value: string): string {
  if (value.length < 8) throw new Error("Password must be at least 8 characters");
  if (value.length > 200) throw new Error("Password is too long");
  return value;
}
