export const ROLES = ["owner", "leader", "member"] as const;
export type Role = (typeof ROLES)[number];

export const TASK_STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "waiting",
  "in_review",
  "approved",
  "blocked",
  "done",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const BOARD_STATUSES = [
  "todo",
  "in_progress",
  "waiting",
  "in_review",
  "approved",
  "blocked",
  "done",
] as const;
export type BoardStatus = (typeof BOARD_STATUSES)[number];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: "Backlog",
  todo: "To Do",
  in_progress: "In Progress",
  waiting: "Waiting",
  in_review: "In Review",
  approved: "Approved",
  blocked: "Blocked",
  done: "Done",
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUSES as readonly string[]).includes(value);
}

export function isBoardStatus(value: string): value is BoardStatus {
  return (BOARD_STATUSES as readonly string[]).includes(value);
}

export function roleLabel(role: Role): string {
  if (role === "owner") return "Owner";
  if (role === "leader") return "Team leader";
  return "Member";
}

/* =========================================================================
   CANONICAL MAKEHAPPEN STUDIO DOMAIN DEFINITIONS
   Authoritative operating briefs:
   - MakeHappn [Dashboard].pdf
   - Makehappn [Dashboard 2].pdf
   - MH [WORKFLOW & OPERATING STRUCTURE].pdf
   ========================================================================= */

export const PROJECT_STAGES = [
  "01_lead_inquiry",
  "02_qualification_discovery",
  "03_scope_proposal_quotation",
  "04_project_confirmation_handover",
  "05_kickoff_project_planning",
  "06_creative_concept_development",
  "07_design_development_refinement",
  "08_planning_pre_production",
  "09_production_execution",
  "10_delivery_live_operations",
  "11_financial_project_close",
] as const;
export type ProjectStage = (typeof PROJECT_STAGES)[number];

export const NON_BYPASSABLE_STAGES: readonly ProjectStage[] = [
  "01_lead_inquiry",
  "02_qualification_discovery",
  "03_scope_proposal_quotation",
  "04_project_confirmation_handover",
  "05_kickoff_project_planning",
  "11_financial_project_close",
] as const;

export const MACRO_PHASES = [
  {
    id: "01_brief",
    number: "01",
    title: "Client & Creative Brief",
    summary: "Understand the ask, shape the vision, and set the budget & timeline together.",
    leads: "Sama & Sara M.",
    stages: ["01_lead_inquiry", "02_qualification_discovery", "03_scope_proposal_quotation", "04_project_confirmation_handover"],
  },
  {
    id: "02_design",
    number: "02",
    title: "Design Development",
    summary: "Turn the brief into visual and spatial design — 2D and 3D in lockstep.",
    leads: "Nadine, Sohila & Hamdy",
    stages: ["05_kickoff_project_planning", "06_creative_concept_development", "07_design_development_refinement"],
  },
  {
    id: "03_production",
    number: "03",
    title: "Delivery & Production",
    summary: "Fabricate, coordinate, and execute on-site until the project is handed over.",
    leads: "Sara M., Mai & Production Intern",
    stages: ["08_planning_pre_production", "09_production_execution", "10_delivery_live_operations"],
  },
  {
    id: "04_close",
    number: "04",
    title: "Close",
    summary: "Reconcile delivery, money, and the project review. Communication runs in parallel on every stage.",
    leads: "Founder & Finance",
    stages: ["11_financial_project_close"],
  },
] as const;

export const STAGE_LABELS: Record<
  ProjectStage,
  {
    number: string;
    title: string;
    short: string;
    macroPhase: string;
    whatHappens: string;
    expectedOutput: string;
  }
> = {
  "01_lead_inquiry": {
    number: "01",
    title: "Lead / Inquiry",
    short: "Lead",
    macroPhase: "01 · Client & Creative Brief",
    whatHappens: "A potential client, existing client or referral presents an opportunity. Sales records client needs, source, timeline and follow-up date.",
    expectedOutput: "Lead created; lead owner assigned; next action and follow-up date recorded.",
  },
  "02_qualification_discovery": {
    number: "02",
    title: "Qualification & Discovery",
    short: "Discovery",
    macroPhase: "01 · Client & Creative Brief",
    whatHappens: "Assess opportunity fit; clarify objectives, audience, deliverables, budget range, timing, location and decision-makers.",
    expectedOutput: "Discovery notes and a usable client brief. Missing information and assumptions are visible.",
  },
  "03_scope_proposal_quotation": {
    number: "03",
    title: "Scope, Proposal & Quotation",
    short: "Proposal",
    macroPhase: "01 · Client & Creative Brief",
    whatHappens: "Define relevant MakeHappn products, scope, effort, costs and timing. Finance verifies commercial model and margin.",
    expectedOutput: "Proposal, scope of work, deliverables, timeline, assumptions, quotation and payment terms.",
  },
  "04_project_confirmation_handover": {
    number: "04",
    title: "Project Confirmation & Handover",
    short: "Confirmation",
    macroPhase: "01 · Client & Creative Brief",
    whatHappens: "Client approves contract and initial milestone. Sales transfers client context and commitments to delivery team.",
    expectedOutput: "Confirmed project record, approved scope, contract or written approval, initial payment milestone and internal handover.",
  },
  "05_kickoff_project_planning": {
    number: "05",
    title: "Kick-off & Project Planning",
    short: "Kick-off",
    macroPhase: "02 · Design Development",
    whatHappens: "Turn approved scope into a delivery plan. Assign workstreams, accountable owners, milestones, dependencies and risk list.",
    expectedOutput: "Project plan, task list, owners, timeline, milestones, communication rhythm and risk list.",
  },
  "06_creative_concept_development": {
    number: "06",
    title: "Creative Development",
    short: "Concept",
    macroPhase: "02 · Design Development",
    whatHappens: "Creative team interprets approved brief and develops concept or creative direction. Client approval gate.",
    expectedOutput: "Concept presentation, experience direction, creative rationale and client approval.",
  },
  "07_design_development_refinement": {
    number: "07",
    title: "Design Development",
    short: "Design",
    macroPhase: "02 · Design Development",
    whatHappens: "Develop approved direction into visual, spatial, brand and technical materials (2D and 3D in lockstep).",
    expectedOutput: "Approved design files, layouts, renders, artwork, specifications and production-ready information.",
  },
  "08_planning_pre_production": {
    number: "08",
    title: "Planning & Pre-Production",
    short: "Pre-Prod",
    macroPhase: "03 · Delivery & Production",
    whatHappens: "Check feasibility, lock cost sheet, gather supplier quotes, confirm availability and finalize schedules.",
    expectedOutput: "Locked or approved cost sheet, supplier/partner confirmations, production schedule, procurement plan and quality checklist.",
  },
  "09_production_execution": {
    number: "09",
    title: "Production & Execution",
    short: "Production",
    macroPhase: "03 · Delivery & Production",
    whatHappens: "Manage fabrication, purchasing, printing, logistics, and installation. Track progress against production plan and log issues.",
    expectedOutput: "Completed items, progress updates, quality checks, installation readiness and updated actual costs.",
  },
  "10_delivery_live_operations": {
    number: "10",
    title: "Delivery / Live Operations",
    short: "Delivery",
    macroPhase: "03 · Delivery & Production",
    whatHappens: "Deliver final output or manage live experience: setup, event-day ops, client walkthrough, handover and final quality checks.",
    expectedOutput: "Delivered project, client handover or event completion, documentation and outstanding-item list.",
  },
  "11_financial_project_close": {
    number: "11",
    title: "Financial & Project Close",
    short: "Closeout",
    macroPhase: "04 · Close",
    whatHappens: "Reconcile final costs, follow up on client payments, close supplier payments, organize files and review studio performance.",
    expectedOutput: "Final cost and revenue, actual profit, payment status, final documentation and project review.",
  },
};

export const PROJECT_STATUSES = [
  "not_started",
  "in_progress",
  "waiting_for_client",
  "at_risk",
  "delivered",
  "closed",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  waiting_for_client: "Waiting for client",
  at_risk: "At risk",
  delivered: "Delivered",
  closed: "Completed",
};

export const STUDIO_PRODUCTS = [
  "curation",
  "design_development",
  "brand_design",
  "brand_communication",
  "production",
  "turnkey_experience",
] as const;
export type StudioProduct = (typeof STUDIO_PRODUCTS)[number];

export const STUDIO_PRODUCT_LABELS: Record<StudioProduct, string> = {
  curation: "Curation",
  design_development: "Design Development",
  brand_design: "Brand Design",
  brand_communication: "Brand Communication",
  production: "Production",
  turnkey_experience: "Turnkey Experience",
};

export const STUDIO_LANES = ["vision_design", "project_delivery", "communication"] as const;
export type StudioLane = (typeof STUDIO_LANES)[number];

/** Older records may still store this duplicate lane id. */
export const LEGACY_STUDIO_LANES = ["communication_engagement"] as const;

export const STUDIO_LANE_LABELS: Record<StudioLane, string> = {
  vision_design: "Vision & Design",
  project_delivery: "Project & Delivery",
  communication: "Communication",
};

export const FUNCTIONAL_ROLES = [
  "founder_executive",
  "creative_lead",
  "project_delivery_lead",
  "identity_designer_2d",
  "spatial_designer_3d",
  "art_director",
  "production_manager",
  "site_operations",
  "content_documentation",
  "finance_operations",
  "studio_support",
] as const;
export type FunctionalRole = (typeof FUNCTIONAL_ROLES)[number];

export const FUNCTIONAL_ROLE_LABELS: Record<FunctionalRole, string> = {
  founder_executive: "Founder & Managing Director",
  creative_lead: "Creative Lead",
  project_delivery_lead: "Project & Delivery Lead",
  identity_designer_2d: "Senior Graphic Designer",
  spatial_designer_3d: "Spatial / 3D Visualizer",
  art_director: "Art Director / Senior 3D Designer",
  production_manager: "Design & Production Executive",
  site_operations: "Site Operations",
  content_documentation: "Social Media Specialist",
  finance_operations: "Finance & Legal",
  studio_support: "Production Support (Intern)",
};

export const CURRENCIES = ["USD", "AED", "SAR", "EGP"] as const;
export type StudioCurrency = (typeof CURRENCIES)[number];

export function isProjectStage(value: string): value is ProjectStage {
  return (PROJECT_STAGES as readonly string[]).includes(value);
}

export function isProjectStatus(value: string): value is ProjectStatus {
  return (PROJECT_STATUSES as readonly string[]).includes(value);
}

export function isStudioProduct(value: string): value is StudioProduct {
  return (STUDIO_PRODUCTS as readonly string[]).includes(value);
}

export function isStudioLane(value: string): value is StudioLane {
  return (STUDIO_LANES as readonly string[]).includes(value);
}

export function normalizeStudioLane(value: string): StudioLane | null {
  if (value === "communication_engagement") return "communication";
  return isStudioLane(value) ? value : null;
}

export function isFunctionalRole(value: string): value is FunctionalRole {
  return (FUNCTIONAL_ROLES as readonly string[]).includes(value);
}


export const INQUIRY_PRODUCTS = [
  "turnkey_experience",
  "brand_identity",
  "production",
  "pop_shop",
  "retail_space",
] as const;
export type InquiryProduct = (typeof INQUIRY_PRODUCTS)[number];

export const INQUIRY_PRODUCT_LABELS: Record<InquiryProduct, string> = {
  turnkey_experience: "Turnkey Experience",
  brand_identity: "Brand Identity",
  production: "Production",
  pop_shop: "Pop Shop",
  retail_space: "Retail Space",
};

/** Studio products a converted inquiry starts its project with. */
export const INQUIRY_PRODUCT_TO_STUDIO: Record<InquiryProduct, StudioProduct> = {
  turnkey_experience: "turnkey_experience",
  brand_identity: "brand_design",
  production: "production",
  pop_shop: "turnkey_experience",
  retail_space: "turnkey_experience",
};

/** What a client brief can cover. Existing inquiries keep whatever scope they were saved with. */
export const INQUIRY_SCOPES = [
  "Concept & Creative Direction",
  "Brand Identity Development",
  "Artwork Development",
  "Brand Communication",
  "Spatial: Art Direction",
  "Spatial: Layout Development",
  "3D & Visualization",
  "Fabrication & Production",
  "Installation & Delivery",
  "Operations",
] as const;

/** Capitalises the first letter of each word and lowercases the rest, e.g. "THE MIND SPACE" becomes "The Mind Space". */
export function toTitleCase(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(/([\s&/-])/)
    .map((part) => (part.length > 0 ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
    .join("");
}

/** Contacts are an email or a phone number, so only trim spaces and lowercase emails. */
export function tidyContact(value: string) {
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed.includes("@") ? trimmed.replace(/\s/g, "").toLowerCase() : trimmed;
}

export const INQUIRY_SOURCES = ["social_media", "referral", "existing_client", "website"] as const;
export type InquirySource = (typeof INQUIRY_SOURCES)[number];

export const INQUIRY_SOURCE_LABELS: Record<InquirySource, string> = {
  social_media: "Social media",
  referral: "Referral",
  existing_client: "Existing client",
  website: "Website",
};

export function isInquirySource(value: string): value is InquirySource {
  return (INQUIRY_SOURCES as readonly string[]).includes(value);
}

export const INQUIRY_STATUSES = ["pending", "approved", "declined", "converted"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  pending: "Waiting approval",
  approved: "Approved",
  declined: "Declined",
  converted: "Active project",
};

export function isInquiryProduct(value: string): value is InquiryProduct {
  return (INQUIRY_PRODUCTS as readonly string[]).includes(value);
}

/** Working days run Sunday to Thursday; Friday and Saturday are the weekend. */
export function isWorkingDay(date: Date): boolean {
  const day = date.getUTCDay();
  return day !== 5 && day !== 6;
}

export function addWorkingDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    if (isWorkingDay(result)) remaining -= 1;
  }
  return result;
}

/** An inquiry must be approved or declined within one working day of submission. */
export function inquiryDecisionDue(submittedAt: Date | string): Date {
  return addWorkingDays(new Date(submittedAt), 1);
}

export function marketingReviewDue(submittedAt: Date | string): Date {
  return addWorkingDays(new Date(submittedAt), 1);
}

export function inquiryNeedsAttention(
  inquiry: { status: string; createdAt: Date | string },
  now: Date = new Date(),
): boolean {
  return inquiry.status === "pending" && now.getTime() > inquiryDecisionDue(inquiry.createdAt).getTime();
}

export const INQUIRY_ATTENTION_LABEL = "Needs your attention";

export function inquiryStatusLabel(
  inquiry: { status: InquiryStatus; createdAt: Date | string },
  now: Date = new Date(),
): string {
  return inquiryNeedsAttention(inquiry, now) ? INQUIRY_ATTENTION_LABEL : INQUIRY_STATUS_LABELS[inquiry.status];
}

export type InquiryChannel = "email" | "whatsapp";

/** Email when the client contact holds an address, WhatsApp otherwise. */
export function inquiryChannel(contact: string): InquiryChannel {
  return contact.includes("@") ? "email" : "whatsapp";
}

/** Placeholder decline response until the studio shares its template. */
export function buildDeclineResponse(input: {
  channel: InquiryChannel;
  clientName: string;
  brandName: string;
  projectName: string;
  reason: string;
}): { subject: string; body: string } {
  const subject = `Your inquiry: ${input.projectName}`;
  const lines = [
    `Hello ${input.clientName},`,
    "",
    `Thank you for reaching out to MakeHappn about ${input.projectName} for ${input.brandName}.`,
    "After reviewing the brief, we are unable to take this project forward at the moment.",
  ];
  if (input.reason) lines.push("", input.reason);
  lines.push("", "We appreciate your interest and would be glad to stay in touch.", "", "Best regards,", "MakeHappn");
  return { subject, body: lines.join("\n") };
}

export const AVAILABILITY_STATUSES = ["available", "busy", "in_meeting", "out_of_office", "on_leave"] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const PROJECT_SETUP_PHASES = [
  "Discovery and alignment",
  "Creative and curation",
  "Branding – Artwork development",
  "Spatial design & 3D",
  "Production & Delivery",
  "Installation & Operation",
] as const;
export type ProjectSetupPhaseName = (typeof PROJECT_SETUP_PHASES)[number];

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  available: "Available",
  busy: "Busy",
  in_meeting: "In a meeting",
  out_of_office: "Out of office",
  on_leave: "On leave",
};

export function isAvailabilityStatus(value: string): value is AvailabilityStatus {
  return (AVAILABILITY_STATUSES as readonly string[]).includes(value);
}

/** Client proposal (quotation + portfolio) lifecycle. Negotiation never blocks project setup. */
export const PROJECT_PROPOSAL_STATUSES = ["draft", "sent", "negotiating", "approved", "declined"] as const;
export type ProjectProposalStatus = (typeof PROJECT_PROPOSAL_STATUSES)[number];

export const PROJECT_PROPOSAL_STATUS_LABELS: Record<ProjectProposalStatus, string> = {
  draft: "Draft",
  sent: "Sent to client",
  negotiating: "Negotiating",
  approved: "Approved",
  declined: "Declined",
};

/** Which statuses a proposal can move to from each status. */
export const PROJECT_PROPOSAL_TRANSITIONS: Record<ProjectProposalStatus, readonly ProjectProposalStatus[]> = {
  draft: ["sent"],
  sent: ["negotiating", "approved", "declined"],
  negotiating: ["sent", "approved", "declined"],
  approved: [],
  declined: ["negotiating"],
};

export function isProjectProposalStatus(value: string): value is ProjectProposalStatus {
  return (PROJECT_PROPOSAL_STATUSES as readonly string[]).includes(value);
}

export const COMMUNICATION_FORMATS = ["campaign", "single_post", "case_study", "other"] as const;
export type CommunicationFormat = (typeof COMMUNICATION_FORMATS)[number];
export const COMMUNICATION_FORMAT_LABELS: Record<CommunicationFormat, string> = {
  campaign: "Campaign series - multiple content pieces",
  single_post: "Single project post",
  case_study: "Website feature / case study",
  other: "Other communication",
};

export const MARKETING_PLATFORMS = ["Instagram", "Facebook", "LinkedIn", "TikTok", "YouTube", "Website", "Email", "Other"] as const;
export type MarketingPlatform = (typeof MARKETING_PLATFORMS)[number];
export const CONTENT_STATUSES = ["draft", "pending_review", "changes_requested", "approved", "published"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  draft: "Draft",
  pending_review: "Pending approval",
  changes_requested: "Changes requested",
  approved: "Approved",
  published: "Published",
};

export function marketingNeedsAttention(
  content: { status: string; reviewDueAt: Date | string | null },
  now = new Date(),
) {
  return content.status === "pending_review" && content.reviewDueAt !== null &&
    now.getTime() > new Date(content.reviewDueAt).getTime();
}

export interface MarketingPlanInput {
  format: CommunicationFormat;
  platform: MarketingPlatform;
  communicationPlan: string;
}

export interface MarketingContentInput {
  title: string;
  caption: string;
  assetUrl: string;
  platform: MarketingPlatform;
  plannedFor: string | null;
  intent: "draft" | "submit";
}

export interface MarketingSourceProject {
  id: string;
  code: string;
  name: string;
  status: string;
}

export interface MarketingWorkspaceRecord extends MarketingPlanInput {
  id: string;
  name: string;
  ownerName: string;
  project: MarketingSourceProject | null;
  createdAt: string;
}

export interface MarketingContentRecord {
  id: string;
  workspaceId: string;
  title: string;
  caption: string;
  assetUrl: string;
  platform: MarketingPlatform;
  plannedFor: string | null;
  status: ContentStatus;
  submittedAt: string | null;
  reviewDueAt: string | null;
  needsAttention: boolean;
  reviewNote: string;
  events: Array<{ action: string; byName: string; note: string; at: string }>;
}

export interface MarketingOverview {
  intake: MarketingSourceProject[];
  workspaces: Array<MarketingWorkspaceRecord & { contentCount: number; pendingCount: number }>;
  reviews: Array<MarketingContentRecord & { workspaceName: string }>;
  canReview: boolean;
}

export interface MarketingWorkspaceDetail {
  workspace: MarketingWorkspaceRecord;
  content: MarketingContentRecord[];
  canEdit: boolean;
  canReview: boolean;
}

export const FINANCE_REQUEST_KINDS = ["supplier_quotation", "supplier_payment", "petty_cash"] as const;
export type FinanceRequestKind = (typeof FINANCE_REQUEST_KINDS)[number];
export const FINANCE_REQUEST_KIND_LABELS: Record<FinanceRequestKind, string> = {
  supplier_quotation: "Supplier quotation",
  supplier_payment: "Pay supplier request",
  petty_cash: "Expense request (petty cash, no invoice)",
};
export const FINANCE_REQUEST_STATUSES = ["pending", "approved", "declined"] as const;
export type FinanceRequestStatus = (typeof FINANCE_REQUEST_STATUSES)[number];
export const FINANCE_REQUEST_STATUS_LABELS: Record<FinanceRequestStatus, string> = {
  pending: "Pending review",
  approved: "Approved",
  declined: "Declined",
};

export function isFinanceRequestKind(value: unknown): value is FinanceRequestKind {
  return typeof value === "string" && (FINANCE_REQUEST_KINDS as readonly string[]).includes(value);
}

/** Only requests that spend money are settled; a quotation is just approved or declined. */
export function financeRequestNeedsSettlement(kind: FinanceRequestKind) {
  return kind !== "supplier_quotation";
}

export const PAYMENT_MODES = ["full", "percent", "amount"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export interface PaymentEntry {
  amount: number;
  at: string;
  byName: string;
}

export interface ClientInvoiceRecord {
  id: string;
  invoiceNumber: string;
  title: string;
  amount: number;
  percentage: number | null;
  collected: number;
  remaining: number;
  status: string;
  dueDate: string | null;
  payments: PaymentEntry[];
}

export interface ClientCollections {
  currency: StudioCurrency;
  contractValue: number;
  quotationApproved: boolean;
  invoiced: number;
  collected: number;
  pending: number;
  stillToCollect: number;
  notYetInvoiced: number;
  overInvoiced: number;
  invoices: ClientInvoiceRecord[];
  canManage: boolean;
}

export interface FinanceRequestRecord {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  kind: FinanceRequestKind;
  title: string;
  supplierName: string;
  amount: number;
  currency: StudioCurrency;
  linkUrl: string;
  notes: string;
  status: FinanceRequestStatus;
  settled: boolean;
  settledAt: string | null;
  settledAmount: number;
  remainingAmount: number;
  payments: PaymentEntry[];
  requestedById: string;
  requestedByName: string;
  requestedAt: string;
  reviewNote: string;
  reviewedByName: string;
  reviewedAt: string | null;
  canReview: boolean;
}

export interface ProjectFinanceOverview {
  requests: FinanceRequestRecord[];
  canReview: boolean;
  canSubmitSupplier: boolean;
  seesAll: boolean;
  currency: StudioCurrency;
  totals: {
    pettyCashSettled: number;
    pettyCashUnsettled: number;
    supplierPaymentsSettled: number;
    supplierPaymentsUnsettled: number;
    pendingReview: number;
    supplierQuotations: number;
  };
}