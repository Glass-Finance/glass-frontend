# Payments

## Current behavior

Member upcoming payments, next payment due, and total outstanding use only the
member’s obligations from `GET /finance/obligations/me`. Active community payment
links without an obligation are not treated as amounts owed: the member may be
exempt or outside the plan’s audience. A plan appears as due only after the backend
returns an unpaid obligation for that member. This applies to the member overview,
Upcoming Payments, and the admin dashboard’s personal payments section.

Payment API wrappers live primarily in `src/api/members.js` and `src/api/payments.js`. React Query mutations initiate payment-link payments, then invalidate obligation and transaction queries. Payment pages handle the processor redirect and call the backend verification endpoint using the returned reference. Saved payment authorizations support auto-pay flows.

Payment initiation sends an `idempotencyKey`, amount, obligation information, and payment metadata. Member and admin payment UI components create a UUID for the active payment attempt and reuse it for retries within that mounted flow.

The live OpenAPI spec (`/v3/api-docs/springdocDefault`) confirms the backend **requires** `idempotencyKey` on `InitializePaymentRequest` (`required: ["idempotencyKey"]`) and **persists** it (`TransactionResponse.idempotencyKey`). **Backend confirmed (2026-09-23):** a repeated key returns the original result (or a conflict) and never initializes a second charge — double-charge via retry is not possible end-to-end given the client reuses one key per attempt (see ADR-004).

### Client-side retry (`src/api/client.js`)

The API client replays a request automatically **only when it never got a response at all** — offline, DNS failure, connection reset, or a timeout. That is the one shape where the client genuinely does not know the outcome; the key makes the replay the same intent rather than a second charge.

A 4xx/5xx **response** is never auto-retried, for two reasons. The server reached a verdict and reported it, and that verdict belongs to the member — the payment screens surface the message inline and leave the button usable so the member chooses to retry on the same mounted flow (`e2e/payment-idempotency.spec.js` pins this). And it is actively unsafe here: the backend commits the `Transaction` row _before_ it calls Paystack, so a 5xx leaves an `INITIATED` transaction with no gateway payload behind it. Replaying that key returns the existing transaction — 201, no `authorizationUrl`, status `INITIATED` — which the payment screens read as "charged immediately against a saved method" and report as **"Payment sent"**. A silent replay would turn a visible failure into a false success.

The browser does not directly implement settlement, ledger, or processor-side authorization. Those behaviors belong to the backend and processor integration.

### Plan terms: amount mode, visibility, audience

A payment plan's terms (`amountMode`, `visibility`, `audience`, `memberIds`) are editable in both plan modals — `CreatePlanModal` (wizard step 2) and `EditPlanModal`. The rules come from the backend **service** (`CollectionPaymentSupport.validatePaymentTypeAmount`), not from `UpsertPaymentLinkRequest`: the DTO marks `amountMode` `@NotNull` and leaves `amount` un-annotated, which misleadingly suggests amount is always optional.

- **`amountMode` is constrained by plan type.** `RECURRING` accepts `FIXED` and nothing else; `ONE_TIME` accepts all four (`FIXED`, `MINIMUM`, `SUGGESTED`, `VARIABLE`). The selector only ever offers the allowed set, and `resolveAmountMode` clamps at submit time for the wizard path that can otherwise carry a stale choice (pick `VARIABLE` on a one-time plan → go Back → switch to Recurring).
- **Amount is required for `FIXED`/`MINIMUM`/`SUGGESTED`, optional for `VARIABLE`.** A blank `VARIABLE` amount is a real state: the service maps a null amount to `0` via `resolvedAmountMinor`. On the edit path the payload sends an explicit `amount: 0` rather than omitting it, because the PATCH handler substitutes the _stored_ amount when `amount` is absent — omitting it would make "clear the amount" a silent no-op.
- A server-configured collection minimum additionally applies to the three non-variable modes. That value lives in backend system config, is deliberately not duplicated client-side, and surfaces as a 400.
- **`audience: SELECTED_MEMBERS` sends `memberIds`**, which are **community-member record ids** (`member.id`), not user ids — the backend resolves them with `findAllByCommunity_IdAndIdIn` and 400s on anything it can't find. A `SELECTED_MEMBERS` plan with an empty selection is blocked client-side: the PATCH path rejects it server-side, but the **create path does not** and would silently produce a plan that bills nobody.
- `visibility: PRIVATE` requires a non-empty audience server-side (`validatePrivateAudience`).
- `audience: GROUP` is **not** offered: it needs the community-groups endpoints, which this app has no surface for, and the backend rejects a GROUP audience with no `groupIds`.
- `shapePlan` in `usePaymentPlans` passes all four through; the edit modal hydrates from them. Omitting a field on PATCH leaves the stored value alone, so the modal re-sends the current terms on every save.

### Plan lifecycle: end, delete, and the removed archive

glass-backend #120 (merged 2026-11-18, `BREAKING CHANGE`) removed payment-link **archive**. What replaced it, and how the dashboard maps onto it:

- **Drafts can be deleted, permanently.** `DELETE /communities/{id}/payment-links/{id}` (`deletePaymentLink` → `usePaymentPlans().deleteDraft`) only accepts a `DRAFT` with no payment or billing history; any other status, or a draft with history, is a 400. `PlanOverflowMenu` offers **Delete Draft** (with a confirmation) on drafts only and lets the backend's message explain the history case.
- **Live plans end with expire.** `ACTIVE`/`PAUSED` plans keep **End Plan** (`PATCH …/expire`), which now also cancels the plan's open obligations asynchronously.
- **`ARCHIVED` is gone; `DELETED` is terminal.** Every archived link was migrated to `DELETED`. The status enum is now `DRAFT`, `ACTIVATING`, `ACTIVE`, `ACTIVATION_FAILED`, `PAUSED`, `EXPIRED`, `DELETED`. A `DELETED` plan can't be updated, so its menu offers neither Edit nor Duplicate; it shows as "Inactive", as archived plans did.
- **Metrics are always included.** The `includeMetrics` query option was removed from the payment-link list endpoints; per-link metrics come back by default.
- **Admin obligations filter on five statuses.** `GET /admin/obligations` returns and filters only `DUE`, `PAID`, `OVERDUE`, `WAIVED` and `CANCELLED`; any other `status` value is a 400.

`npm run audit:endpoints -- --strict` caught only the first of these (a removed route). Status values and query options are invisible to it, so a backend `BREAKING CHANGE` note is worth reading in full, not just until CI goes green.

## Platform-admin amount units and community commissions

Admin transaction, settlement, payment-link (including collected metrics), obligation,
balance, and reconciliation amounts are already returned in major currency units.
The platform-admin formatter displays them directly with two decimal places; it must
not divide these response fields by 100.

Community commission overrides use a separate contract. `CommunityResponse` returns
`commissionSchedule` as a JSON string (null means platform default), and the commission
PATCH accepts `{ schedule: <object> }` or `{ schedule: null }` to clear it. There are no
top-level `commissionRate` or `commissionCapMinor` response fields. The editor uses JSON
while the pricing structure is still being decided: it checks for valid JSON objects,
preserves schedule properties and values without unit conversion, and leaves pricing-rule
validation to the backend. Its code editor highlights JSON syntax, marks parse errors,
and formats valid JSON after a typing pause or with the Format button. Incomplete JSON
is left untouched. Verified against the live OpenAPI schema and backend
`CommunityCoreServiceImpl` on 2026-10-22.

## Residual follow-up

Run `npm run probe:idempotency` once with production credentials to capture a live PASS artifact. Client-side reuse is covered by unit + E2E tests (`e2e/payment-idempotency.spec.js`).
