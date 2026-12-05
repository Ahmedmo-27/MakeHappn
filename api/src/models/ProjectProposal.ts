import mongoose, { type Model, Schema, type Types } from "mongoose";
import { CURRENCIES, PROJECT_PROPOSAL_STATUSES, type ProjectProposalStatus, type StudioCurrency } from "@/lib/domain";

export interface IProposalLine {
  description: string;
  quantity: number;
  unitAmount: number;
}

/** Every negotiation round keeps its own quotation so earlier prices are never lost. */
export interface IProposalRevision {
  number: number;
  lines: IProposalLine[];
  discountPercent: number;
  total: number;
  note: string;
  createdById?: Types.ObjectId | null;
  createdByName: string;
  createdAt: Date;
}

export interface IPortfolioItem {
  title: string;
  url: string;
  note: string;
}

export interface IProposalEvent {
  action: string;
  note: string;
  byName: string;
  at: Date;
}

export interface IProjectProposal {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  status: ProjectProposalStatus;
  currency: StudioCurrency;
  scopeSummary: string;
  paymentTerms: string;
  validUntil?: Date | null;
  portfolio: IPortfolioItem[];
  revisions: IProposalRevision[];
  events: IProposalEvent[];
  sentAt?: Date | null;
  decidedAt?: Date | null;
  decisionNote: string;
  createdAt: Date;
  updatedAt: Date;
}

const lineSchema = new Schema<IProposalLine>(
  {
    description: { type: String, required: true, trim: true, maxlength: 300 },
    quantity: { type: Number, default: 1, min: 0 },
    unitAmount: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const revisionSchema = new Schema<IProposalRevision>(
  {
    number: { type: Number, required: true, min: 1 },
    lines: [lineSchema],
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    total: { type: Number, default: 0, min: 0 },
    note: { type: String, default: "", trim: true, maxlength: 500 },
    createdById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdByName: { type: String, default: "", trim: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const projectProposalSchema = new Schema<IProjectProposal>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, unique: true, index: true },
    status: { type: String, enum: PROJECT_PROPOSAL_STATUSES, default: "draft", index: true },
    currency: { type: String, enum: CURRENCIES, default: "USD" },
    scopeSummary: { type: String, default: "", trim: true, maxlength: 3000 },
    paymentTerms: { type: String, default: "", trim: true, maxlength: 1000 },
    validUntil: { type: Date, default: null },
    portfolio: [
      {
        title: { type: String, required: true, trim: true, maxlength: 120 },
        url: { type: String, default: "", trim: true, maxlength: 500 },
        note: { type: String, default: "", trim: true, maxlength: 500 },
        _id: false,
      },
    ],
    revisions: [revisionSchema],
    events: [
      {
        action: { type: String, required: true },
        note: { type: String, default: "" },
        byName: { type: String, default: "" },
        at: { type: Date, default: () => new Date() },
        _id: false,
      },
    ],
    sentAt: { type: Date, default: null },
    decidedAt: { type: Date, default: null },
    decisionNote: { type: String, default: "", trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

export const ProjectProposal: Model<IProjectProposal> =
  (mongoose.models.ProjectProposal as Model<IProjectProposal> | undefined) ??
  mongoose.model<IProjectProposal>("ProjectProposal", projectProposalSchema);
