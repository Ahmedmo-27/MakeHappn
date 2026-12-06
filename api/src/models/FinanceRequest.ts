import mongoose, { type Model, Schema, type Types } from "mongoose";
import { CURRENCIES, FINANCE_REQUEST_KINDS, FINANCE_REQUEST_STATUSES } from "@/lib/domain";
import type { FinanceRequestKind, FinanceRequestStatus, StudioCurrency } from "@/lib/domain";

export interface IFinanceRequest {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  kind: FinanceRequestKind;
  title: string;
  supplierName: string;
  amount: number;
  currency: StudioCurrency;
  linkUrl: string;
  notes: string;
  status: FinanceRequestStatus;
  settled: boolean;
  settledAt: Date | null;
  settledById: Types.ObjectId | null;
  settledAmount: number;
  settlements: Array<{ amount: number; at: Date; byId: Types.ObjectId; byName: string; expenseId: Types.ObjectId }>;
  requestedById: Types.ObjectId;
  requestedByName: string;
  reviewNote: string;
  reviewedById: Types.ObjectId | null;
  reviewedByName: string;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const financeRequestSchema = new Schema<IFinanceRequest>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    kind: { type: String, enum: FINANCE_REQUEST_KINDS, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    supplierName: { type: String, default: "", trim: true, maxlength: 120 },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: CURRENCIES, default: "EGP" },
    linkUrl: { type: String, default: "", trim: true, maxlength: 2000 },
    notes: { type: String, default: "", trim: true, maxlength: 2000 },
    status: { type: String, enum: FINANCE_REQUEST_STATUSES, default: "pending", index: true },
    settled: { type: Boolean, default: false },
    settledAt: { type: Date, default: null },
    settledById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    settledAmount: { type: Number, default: 0, min: 0 },
    settlements: [
      {
        amount: { type: Number, required: true, min: 0 },
        at: { type: Date, default: Date.now },
        byId: { type: Schema.Types.ObjectId, ref: "User" },
        byName: { type: String, default: "" },
        expenseId: { type: Schema.Types.ObjectId, ref: "Expense" },
        _id: false,
      },
    ],
    requestedById: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    requestedByName: { type: String, default: "", trim: true },
    reviewNote: { type: String, default: "", trim: true, maxlength: 1000 },
    reviewedById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedByName: { type: String, default: "", trim: true },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const FinanceRequest: Model<IFinanceRequest> =
  (mongoose.models.FinanceRequest as Model<IFinanceRequest> | undefined) ??
  mongoose.model<IFinanceRequest>("FinanceRequest", financeRequestSchema);
