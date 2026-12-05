import { Types } from "mongoose";
import { HttpError } from "@/http";

export type TaskBriefInput = {
  description: string;
  expectedDeliverables: string;
  referenceLinks: Array<{ label: string; url: string }>;
  leadTimeDays: number | null;
  reviewerId: string | null;
};

export function checkedUrl(value: string) {
  if (value.length > 2000) throw new HttpError(400, "A file link must be 2000 characters or less");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, "Enter a complete https:// or http:// file link");
  }
  if (!["https:", "http:"].includes(url.protocol)) {
    throw new HttpError(400, "File links must use https:// or http://");
  }
  return url.href;
}

/** Validates and normalizes a task brief against the project's member list. */
export function cleanBrief(input: TaskBriefInput, memberIds: string[]) {
  if (input.description.length > 8000 || input.expectedDeliverables.length > 8000) {
    throw new HttpError(400, "Brief fields must be 8000 characters or less");
  }
  if (input.leadTimeDays !== null && (!Number.isInteger(input.leadTimeDays) || input.leadTimeDays < 0)) {
    throw new HttpError(400, "Lead time must be a whole number of working days");
  }
  if (input.referenceLinks.length > 20) throw new HttpError(400, "Add at most 20 reference links");
  const referenceLinks = input.referenceLinks.map((link) => {
    if (!link.label.trim() || link.label.length > 160) throw new HttpError(400, "Each reference needs a label of up to 160 characters");
    return { label: link.label.trim(), url: checkedUrl(link.url.trim()) };
  });
  if (input.reviewerId && !memberIds.includes(input.reviewerId)) {
    throw new HttpError(400, "Choose a reviewer from this project");
  }
  return {
    description: input.description.trim(),
    expectedDeliverables: input.expectedDeliverables.trim(),
    referenceLinks,
    leadTimeDays: input.leadTimeDays,
    reviewerId: input.reviewerId ? new Types.ObjectId(input.reviewerId) : null,
  };
}
