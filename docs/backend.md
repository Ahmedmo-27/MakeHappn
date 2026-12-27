# MakeHappen backend data

Schema reference for the Express API. Models live in `api/src/models`. MongoDB is opened only by that process.

A line in the diagrams is an ObjectId with a Mongoose `ref`. An embedded block is stored inside its parent and has no collection of its own. Examples: client contacts, proposal lines, deliverable versions and reviews, project milestones, the closeout checklist, workstreams, asset links, the quality checklist, and cost-sheet lines.

`committedTotalCost` and `actualTotalCost` on a project are written by the API after it recalculates them. Committed cost is the unbilled remainder of purchase orders that are not cancelled. Actual cost is the sum of supplier bills and expenses. They are not typed in by hand.

## People and sales

```mermaid
erDiagram
  Team ||--o| User : leader
  Team ||--o{ User : primaryTeam
  Team }o--o{ User : lanes
  User ||--o{ User : reportsTo
  User ||--o{ Client : relationshipOwner
  User ||--o{ Lead : owner
  Lead ||--o{ Proposal : proposals
  Lead |o--o| Project : convertedProject
  Lead ||--o{ FollowUp : followUps
  Client ||--o{ FollowUp : followUps
  Client ||--o{ Project : client
```

| Collection | Model | Parent | What matters |
|---|---|---|---|
| Team | `Team.ts` | — | Unique `name`. Optional `leaderId`. |
| User | `User.ts` | Team | Unique `email`. `role` is `owner`, `leader`, or `member`. `functionalRoles` come from the studio role list. `teamId` is the primary lane. `laneIds` is every lane the person sits on. `reportsToId` is the manager. `isVacant` marks an open seat. Employees can update their phone, short bio, and optional JPG/PNG/WebP profile image (up to 256 KB) from `/profile`; images are stored with the user record and shown in people and project team lists. |
| Client | `Client.ts` | User, optional | Embedded `contacts` (name, email, phone, primary flag). `status` is `lead`, `active`, or `inactive`. `paymentTermsDays`. Optional `relationshipOwnerId`. |
| Lead | `Lead.ts` | User | `stage` is `inquiry`, `contacted`, `discovery`, `proposal`, `on_hold`, `won`, or `lost`. Products, currency, estimated value, source, next action, follow-up date, and discovery notes. `convertedProjectId` is set when an approved proposal is confirmed. |
| Proposal | `StudioOps.ts` | Lead | `status` is `draft`, `internal_review`, `sent`, `under_discussion`, `approved`, `declined`, or `expired`. Scope in and out, assumptions, timeline, payment terms, finance margin check, and quotation `lines` are embedded. |
| FollowUp | `StudioOps.ts` | Lead or Client | Title, date, notes, and `done`. Either link may be empty. |
| Inquiry | `Inquiry.ts` | User, Project | Intake brief: brand, project, client name and contact, one product, scope, delivery date, budget, location, notes. `status` is `pending`, `approved`, `declined`, or `converted`. Holds the reporter (`submittedById`), optional scheduled call, assigned `projectLeadIds`, `declineReason`, and `convertedProjectId`. |

An inquiry must be approved or declined within one working day (Friday and Saturday are the weekend); past that, a pending inquiry is flagged as needing attention. Declining requires a reason and emails the reporter when SMTP is configured. Approving requires at least one project lead. Converting an approved inquiry creates the client if needed and a project at the first stage, led by the first assigned lead with the rest as team members. Inquiries record where they came from (`source`: social media, referral, existing client, or website). The review page has an "Approve and notify the project lead" button that approves the inquiry with its project leads, and a "Send apology to the client" button that declines it with a reason. Only owners and executives review inquiries. When leads are assigned (on approval, or later when a lead is added), each new lead gets an email with a "Start project planning" button (when SMTP is configured). An approved inquiry shows on the assigned lead's dashboard overview as a pop-up (once per browser session) and as a "Ready to plan" block, each with a "Start project planning" button. That button calls `POST /inquiries/:id/convert`, which an owner, an executive, or an assigned lead on that inquiry may call; it creates the project, opens its one-page setup, and emails the submitter. On decline the submitter gets an email with the reason and a "Send apology to the client" button.

Confirming a project requires a proposal whose status is `approved`. The lead then points at the new project and its stage becomes `won`. Client matching on conversion uses company name and contact email together.

## Project delivery

```mermaid
erDiagram
  Project ||--o{ Task : tasks
  Team ||--o{ Task : lane
  User ||--o{ Task : accountableOwner
  User }o--o{ Task : collaborators
  Task ||--o{ Task : dependsOn
  Task ||--o{ Task : mustBeReadyBefore
  Task ||--o{ Comment : comments
  User ||--o{ Comment : author
  Project ||--o{ Deliverable : deliverables
  Deliverable |o--o| ChangeRequest : revisionLimit
  Project ||--o{ ChangeRequest : changes
  User ||--o{ ChangeRequest : approver
  Project ||--o{ RiskIssue : risks
  User ||--o{ RiskIssue : owner
  Project ||--o{ Activity : decisions
  Task |o--o{ Activity : taskHistory
  User ||--o{ Activity : actor
  User ||--o{ Project : projectLead
  User }o--o{ Project : team
  Project ||--o| ProjectProposal : proposal
```

| Collection | Model | Parent | What matters |
|---|---|---|---|
| Project | `Project.ts` | Client, User | Unique `code` (`MH-YYYY-NNN`). `stage` is one of the 11 studio stages. `bypassedStages` cannot include stages 01–05 or 11. `status` is `not_started`, `planning`, `in_progress`, `waiting_for_client`, `at_risk`, `on_hold`, `delivered`, or `closed`. `health` is `on_track`, `at_risk`, or `blocked`. Money fields: quoted value, approved contract value, estimated cost, contingency, internal hours, external cost estimate, revision fees, and `fxRateToBase`. `depositReceived`, `budgetApproved`, and `confirmationNotes` are the stage 04 gate. Milestones, closeout, workstreams, asset links, and the quality checklist are embedded. `teamUserIds` is the flat project member list. The Team setup tab provides one ungrouped employee picker with each person's title and availability; team assignment is not required. The Project Board has one shared project section, and only project members can be selected as task owners or collaborators. Legacy `teamIds` and `teamAssignments` remain for existing records. `scopeItems` holds the scope chosen on the inquiry and edited on the setup page. After inquiry approval, the assigned project lead configures the numbered project in exactly four setup tabs: Overview & Scope, Team, Timeline & Phases, and Deliverables. `setupPhases` stores optional duration, owner and deliverables for the six fixed setup phases; unused phases use duration 0 and no owner. `startDate`, `deliveryDate`, and `kickoffAt` store the project timeline and kick-off. The timeline counts Sunday–Thursday workdays. Users carry `availability` (`available`, `busy`, `in_meeting`, `out_of_office`, `on_leave`) with a short note, and update it from their own `/profile` page. |
| Task | `Task.ts` | Project, optional Team | `teamId` is optional for project-level tasks on the shared project board; legacy and event tasks retain their team. `status` is `backlog`, `todo`, `in_progress`, `waiting`, `in_review`, `approved`, `blocked`, or `done`. Priority is `urgent`, `high`, `medium`, or `low`. Category is `deliverable_prerequisite`, `continuous_support`, or `operational_internal`. `isGatePrerequisite` blocks a stage advance while the task is open. `dependsOnTaskIds` and `mustBeReadyBefore` point at other tasks. `workstreamKey` is `delivery` or `communication` when the API creates the parallel documentation tasks. |
| Comment | `Comment.ts` | Task | Author and body. |
| ProjectProposal | `ProjectProposal.ts` | Project | One per project (unique `projectId`). `status` is `draft`, `sent`, `negotiating`, `approved`, or `declined`; allowed moves are `draft→sent`, `sent/negotiating→negotiating/approved/declined`, `negotiating→sent`, `declined→negotiating`, and `approved` is final. Embedded `revisions` each keep their own quotation lines (description, quantity, unit price), total, note, and author, so earlier prices survive negotiation. The proposal screen no longer offers a discount; `discountPercent` remains on older revisions and is carried forward unchanged so their totals don't change. A saved quotation is shown read-only with expandable sections (items, scope and payment terms, portfolio, versions, activity). **Client wants to negotiate** opens the quotation for editing; **Save and send to client** stores a new version and marks the proposal sent again, and every version stays in the history. A finished project setup (`isSetupComplete`) collapses into one overview page with no step tabs or Edit button; a quiet "Reopen setup" link brings the tabs back. Saving changes to a sent quotation adds a revision and sets `negotiating`. Also embeds optional `portfolio` links, an `events` activity log, `scopeSummary`, `paymentTerms`, `validUntil`, and the client's `decisionNote`. Saving keeps the project's `quotedValue` and `currency` in step with the current revision. Approving sets the project's `approvedContractValue` (and `paymentTerms`). A proposal never blocks project setup. Only the project lead, owner, and executives can edit it; they and finance can view it. |
| Deliverable | `Deliverable.ts` | Project | `status` is `draft`, `internal_review`, `sent_to_client`, `revision_required`, `approved`, or `final`. Versions and reviews are embedded. Only a review whose role is `client` sets `approved`. Other approvals set `internallyApproved`. `editedAfterApproval` is set when a new version is submitted after approval. |
| ChangeRequest | `ChangeRequest.ts` | Project | Unique `(projectId, code)`, shaped `CR-001`. Reason is `client_scope_addition`, `revision_limit_exceeded`, `site_condition`, or `budget_adjustment`. Status is `draft`, `submitted`, `client_approved`, or `client_rejected`. Stores the client approver name and evidence URL. Approval updates the contract value, estimated cost, and delivery date. |
| RiskIssue | `RiskIssue.ts` | Project | Severity is `critical`, `high`, `medium`, or `low`. Category is `timeline`, `budget`, `client_scope`, `fabrication_supplier`, `site_operations`, or `quality_craft`. Status is `open`, `mitigated`, or `resolved`. |
| Activity | `Activity.ts` | Project and optionally Task | `type` is `status`, `assignment`, `comment`, `edit`, or `decision`. `taskId` may be empty. Stage advances, owner overrides, and change-request approvals are `decision` rows. |

From the Deliverables setup tab, project leads can email all active project members (including the lead) a dashboard overview link. Kick-off scheduling opens a prefilled Google Calendar event with those members as guests; the organizer adds Google Meet and saves/sends the invitation in Calendar. Team notification email uses the API SMTP configuration.

Tasks & Briefs groups the existing My tasks, Team, This week, and Overdue lists by project, with project and task-owner filters. Each task opens `/tasks/:id` with Brief, Files, and Updates sections. The brief reuses `description` for the objective and adds `expectedDeliverables`, optional `leadTimeDays` (working days), a project-member `reviewerId` (defaulting to the project lead), and labeled HTTP(S) `referenceLinks` for shared files and brand guidelines. Reference files and work submissions are shared links, not binary uploads. Project leads, leadership, and the member who created the task (`createdById`) edit the brief; any project member can create a task from the project board's **Tasks** tab, filling in its objective, expected deliverables, reference links, lead time, and reviewer at creation. changes to its objective, deliverables, or references clear acknowledgments. Owners and collaborators choose either "I have read and understood the brief" or "I have read and understood the brief, but I have questions" (which acknowledges the brief and opens Schedule call) before submitting work links or notes, stored in `briefAcknowledgements` and `workSubmissions`. Notes and comments are available directly on the Brief tab. The task list sorts overdue work first, shows deadlines as plain wording (for example "Due tomorrow"), and lets a task's accountable owner move it forward in one click (Start, then Send for review); the same permission check as the task page applies. Dependencies can be linked to other tasks in the same project. Comments reuse `Comment`, and status changes and submissions appear in `Activity`. Workspace endpoints check project visibility and task-team permissions; the task list is limited to accessible projects. Schedule call opens Google Calendar with the owner, reviewer, collaborators, and requester as guests; the organizer adds Google Meet and sends invitations there.

Stage advance moves only to the next stage that is not in `bypassedStages`. Open gate-prerequisite tasks block it. Leaving stage 04 needs a deposit or written confirmation. Leaving stages 06, 07, and 08 needs an approved deliverable. Leaving stage 08 also needs `budgetApproved`. Closeout sets `closed` only when the checklist is complete and there are no unpaid invoices, open purchase orders, or unpaid supplier bills.

The business flow is: any team member submits an inquiry; the owner approves it, which creates the project and assigns its lead; the lead sets the project up while the client proposal (quotation and optional portfolio) is drafted, sent, negotiated through revisions, and approved or declined. Finance → Sales (owner, executives, and the finance role) lists each project's quoted and approved price, invoiced and collected amounts, expenses, and margin, using the proposal prices and the existing invoice, supplier bill, and expense records. Totals are shown per currency and are never added across currencies.

## Money and the network

```mermaid
erDiagram
  Project ||--o{ PurchaseOrder : orders
  CollectiveMember ||--o{ PurchaseOrder : supplier
  PurchaseOrder ||--o{ SupplierBill : bills
  Project ||--o{ SupplierQuote : quotes
  CollectiveMember ||--o{ SupplierQuote : quotedBy
  SupplierQuote |o--o| PurchaseOrder : selectedAs
  Project ||--o{ Invoice : invoices
  Project ||--o{ Expense : expenses
  Project ||--|| CostSheet : costSheet
  Project ||--o{ Engagement : engagements
  CollectiveMember ||--o{ Engagement : member
  User ||--o{ CollectiveMember : relationshipOwner
```

| Collection | Model | Parent | What matters |
|---|---|---|---|
| CollectiveMember | `CollectiveMember.ts` | User, optional | `type` is `maker`, `partner`, `contractor`, `supplier`, `venue`, `freelancer`, `brand_talent`, or `service_provider`. `status` is `active`, `vetted`, or `on_hold`. |
| PurchaseOrder | `PurchaseOrder.ts` | Project, CollectiveMember | Unique `poNumber`. `status` is `draft`, `issued`, `partially_billed`, `fully_billed`, or `cancelled`. `billedAmount` is the sum of bills recorded against it. |
| SupplierBill | `SupplierBill.ts` | PurchaseOrder | `status` is `received`, `approved`, or `paid`. `paidAt` is set when the bill is marked paid. |
| SupplierQuote | `Planning.ts` | Project, CollectiveMember | Compared before a purchase order exists. `selected` and `purchaseOrderId` are set when the quote is chosen. |
| Invoice | `Invoice.ts` | Project | Unique `(projectId, invoiceNumber)`. `status` is `not_invoiced`, `invoiced`, `partially_paid`, `paid`, or `overdue`. `amountPaid` supports a partial payment. `isDeposit` marks the stage 04 deposit. A planned milestone is an invoice left at `not_invoiced`. |
| Expense | `StudioOps.ts` | Project, optional | Category, description, amount, and date. Included in actual cost. This is spend that has no purchase order. |
| CostSheet | `Planning.ts` | Project | One document per project (`projectId` is unique). Embedded lines with estimated, committed, and actual amounts. `locked` rejects later edits. |
| Engagement | `Planning.ts` | Project, CollectiveMember | Role, agreed fee, and `status` of `proposed`, `confirmed`, or `complete`. Past work for a member is a query on this collection. |
| ProjectTemplate | `Planning.ts` | — | Product, default skipped stages, and embedded task and deliverable presets. Applying a template copies those onto a project. The template is not linked afterward. |

Currencies are `USD`, `AED`, `SAR`, and `EGP`. Reports keep each currency in its own total. `fxRateToBase` on the project is the rate captured for a base-currency figure. Amounts in different currencies are not added together.

## Studio operations

These collections are not on the project spine. They live in `StudioOps.ts` except where noted.

| Collection | Hangs from | What matters |
|---|---|---|
| QuarterlyGoal | User, optional | Year, quarter, title, target, and progress. |
| SalesTarget | — | Label, year, quarter, and amount. |
| MarketingItem | — | `kind` is `calendar`, `content`, `campaign`, `case_study`, `asset`, `pr`, or `website`. |
| LeaveRequest | User | Start, end, reason. `status` is `requested`, `approved`, or `declined`. |
| PerformanceReview | User | Period, notes, and a rating from 1 to 5. |
| ProductionUpdate | Project | `area` is `fabrication`, `installation`, or `handover`, plus a percent complete. |
| FounderDecision | — | `status` is `open` or `decided`, with an outcome. |

### Marketing workflow

`/marketing` has a project intake queue, communication workspaces, an approval queue, and independent marketing projects. The previous `MarketingItem` list, category filters, and creation form remain under **Marketing library & existing items**.

Non-closed studio projects automatically appear as in-app intake notifications until a communication workspace is started. Intake is idempotent: the `MarketingWorkspace` collection has a partial unique index on non-null `projectId`. Independent workspaces have no project link. Each workspace stores its communication owner, format (campaign series, single post, case study, or other), platform, and communication plan.

`MarketingContent` stores individual pieces with caption/concept copy, platform, optional planned publishing date and HTTP(S) asset link. Content progresses from draft to pending review, then approved or changes requested. Only the owner/executives review content; marketing (`content_documentation`), the communication owner, and project leads edit plans/content. Project members can view their project's workspace. Marketing and leadership can see all project intake/workspaces; other users see accessible projects and their own independent workspaces.

Submission requires a saved communication plan and caption, and sets a review deadline one working day later using the existing Sunday–Thursday calendar (Friday/Saturday excluded). Pending content past that deadline displays **Needs your attention** in its workspace and approval queue. Reviews require feedback when requesting changes. Editing approved content clears its approval and requires resubmission; pending and published content are locked. Marking approved content published records the event in the dashboard only, not on social platforms. A persistent content history retains submission, feedback, approval, and publication events.

Authenticated API routes: `GET /marketing/overview`, `POST /marketing/intake`, `POST /marketing/workspaces`, `GET/PATCH /marketing/workspaces/:id`, `POST /marketing/workspaces/:id/content`, `PATCH /marketing/workspaces/:id/content/:contentId`, and `POST /marketing/workspaces/:id/content/:contentId/review`. Intake notifications and review queues are in-app; no marketing emails are sent by this workflow.

### Project finance requests

Each project has a **Finances** tab (`/projects/:id/finances`) where people submit three kinds of request, stored in `FinanceRequest` (`FinanceRequest.ts`): `supplier_quotation`, `supplier_payment` (pay a supplier), and `petty_cash` (an expense without an invoice). The client quotation is the existing Proposal tab, which the Finances tab links to.

Anyone on the project can submit petty cash and sees only their own requests. Supplier quotations and payment requests are submitted by the project lead, executives, the founder, or finance, who also see every request on the project. The founder, executives, and finance (`finance_operations`) review requests: approve, or decline with a reason. A quotation ends there. Petty cash and supplier payments also carry settlement. Once approved, **Mark as settled** records what was paid: everything still pending, a percentage of the request, or a specific amount. A part payment leaves the request **Partly settled** with the remainder shown as pending, and **Settle more** records the next payment. Each payment becomes its own `Expense` on the project, which is included in actual cost, and is kept in the request's `settlements` history. `settled` turns true only when the full amount has been paid. Requests use the project's currency.

The tab also has a **Client payments** section for the project lead, executives, the founder, and finance. Finance, executives, and the founder issue client invoices there. Invoices are issued against the quotation the client approved: approving a proposal sets the project's `approvedContractValue`, which is the money to collect. Until a quotation is approved no invoice can be issued, and the total invoiced can never exceed the approved value (the older **Commercials → Invoices** form follows the same rule). An invoice is a percentage of the contract or a fixed amount. The section shows the approved quotation, invoiced, collected, **Still to collect** (approved quotation minus collected), and not yet invoiced, and warns if existing invoices exceed the quotation. **Finance → Receivables** lists every project with an approved quotation and what is still to collect. Collections work the same way as settlements: full, a percentage of the invoice, or an amount. A part payment makes the invoice `partially_paid`, and each payment is stored in the invoice's `payments` history. The old **Commercials → Invoices** page uses the same payment control.

Authenticated API routes: `GET/POST /projects/:id/finance-requests`, `GET /ops/finance-requests` (the finance inbox of pending and unsettled requests), `POST /finance-requests/:id/review`, `POST /finance-requests/:id/settle` (`mode` of `full`, `percent`, or `amount`), `GET /projects/:id/client-collections`, `POST /projects/:id/client-invoices`, and `POST /invoices/:id/collect`. The inbox is also shown at the top of **Finance → Expenses**.

## Retired collections

`Event` and `EventType` remain in `api/src/models/Event.ts` and `api/src/models/EventType.ts` so old documents still validate. The product no longer has event screens. Tasks and activity rows may still carry an `eventId` from that period. New work is stored on projects.

```mermaid
erDiagram
  EventType ||--o{ Event : type
  Team ||--o{ Event : assignedTeams
  Event ||--o{ Task : legacyTasks
  Event ||--o{ Activity : legacyActivity
```

| Collection | Model | What matters |
|---|---|---|
| EventType | `EventType.ts` | Unique `name`. |
| Event | `Event.ts` | Name, start, end, `typeId`, `teamIds`, and `notifiedTeamIds`. |
