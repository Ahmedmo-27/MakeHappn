import mongoose, { type Model, Schema, type Types } from "mongoose";
import {
  COMMUNICATION_FORMATS,
  CONTENT_STATUSES,
  MARKETING_PLATFORMS,
  type CommunicationFormat,
  type ContentStatus,
  type MarketingPlatform,
} from "@/lib/domain";

export interface IMarketingWorkspace {
  _id: Types.ObjectId;
  projectId: Types.ObjectId | null;
  name: string;
  ownerId: Types.ObjectId;
  ownerName: string;
  format: CommunicationFormat;
  platform: MarketingPlatform;
  communicationPlan: string;
  createdAt: Date;
  updatedAt: Date;
}

const workspaceSchema = new Schema<IMarketingWorkspace>({
  projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  ownerName: { type: String, required: true },
  format: { type: String, enum: COMMUNICATION_FORMATS, default: "campaign" },
  platform: { type: String, enum: MARKETING_PLATFORMS, default: "Instagram" },
  communicationPlan: { type: String, default: "", maxlength: 8000 },
}, { timestamps: true, optimisticConcurrency: true });

workspaceSchema.index({ projectId: 1 }, { unique: true, partialFilterExpression: { projectId: { $type: "objectId" } } });

export interface IMarketingContent {
  _id: Types.ObjectId;
  workspaceId: Types.ObjectId;
  title: string;
  caption: string;
  assetUrl: string;
  platform: MarketingPlatform;
  plannedFor: Date | null;
  status: ContentStatus;
  submittedAt: Date | null;
  reviewDueAt: Date | null;
  reviewNote: string;
  events: Array<{ action: string; byName: string; note: string; at: Date }>;
  createdAt: Date;
  updatedAt: Date;
}

const contentSchema = new Schema<IMarketingContent>({
  workspaceId: { type: Schema.Types.ObjectId, ref: "MarketingWorkspace", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  caption: { type: String, default: "", maxlength: 8000 },
  assetUrl: { type: String, default: "", maxlength: 2000 },
  platform: { type: String, enum: MARKETING_PLATFORMS, required: true },
  plannedFor: { type: Date, default: null },
  status: { type: String, enum: CONTENT_STATUSES, default: "draft", index: true },
  submittedAt: { type: Date, default: null },
  reviewDueAt: { type: Date, default: null },
  reviewNote: { type: String, default: "" },
  events: { type: [new Schema({
    action: { type: String, required: true },
    byName: { type: String, required: true },
    note: { type: String, default: "" },
    at: { type: Date, required: true },
  }, { _id: false })], default: [] },
}, { timestamps: true, optimisticConcurrency: true });

export const MarketingWorkspace: Model<IMarketingWorkspace> =
  (mongoose.models.MarketingWorkspace as Model<IMarketingWorkspace> | undefined) ??
  mongoose.model<IMarketingWorkspace>("MarketingWorkspace", workspaceSchema);

export const MarketingContent: Model<IMarketingContent> =
  (mongoose.models.MarketingContent as Model<IMarketingContent> | undefined) ??
  mongoose.model<IMarketingContent>("MarketingContent", contentSchema);
