# Landing drift: what `check:landing-sync` reports, and what to do about it

`npm run check:landing-sync` compares every file present in **both** this repo and
`glass-waitlist-v1` under a shared path and requires them to be byte-identical.

**Current status (2026-11-29):** the check passes — 35 shared files are identical and 22 are
allowlisted differences. The detailed breakdown below is the historical measurement that
motivated the sync, not the current output.

Two buckets, and the difference matters:

- **Allowlisted** (22 files now, 13 at the time of the original measurement) — permanently
  different by design. Listed in `INTENTIONALLY_DIVERGENT` in
  `scripts/check-landing-sync.mjs`, each with its reason. Do not "fix" these by copying; they
  are correct as they are.
- **Real drift** (0 now, 20 at the time of the original measurement) — genuine unported
  changes or missed migrations.

Originally measured against both repos' `origin/main` on 2026-10-19.

## Bucket A — historical real drift, grouped by cause

### A1. Design-token migration not ported (9 files)

The app replaced raw hex with `var(--color-*)` tokens. The marketing site still carries the
pre-migration hex. For most of these files that is a consistency problem only, but **five of
the nine also contain hex values that are not on the sanctioned palette at all**, including
one of the six retired navies — which does contradict the marketing repo's own
`docs/design-system.md`. See "How bad is it, precisely" below for the per-file breakdown.

| File                                                      | app tokens | v1 tokens | app hex | v1 hex |
| --------------------------------------------------------- | ---------- | --------- | ------- | ------ |
| `organizations/dashboard-overlay/TopBar.jsx`              | 19         | 0         | 1       | 20     |
| `organizations/dashboard-overlay/StatsRow.jsx`            | 18         | 0         | 2       | 20     |
| `organizations/dashboard-overlay/RecentActivityPanel.jsx` | 15         | 0         | 3       | 18     |
| `organizations/dashboard-overlay/PaymentPlansPanel.jsx`   | 13         | 0         | 2       | 15     |
| `organizations/dashboard-overlay/NavRail.jsx`             | 10         | 0         | 0       | 10     |
| `organizations/dashboard-overlay/SidebarNav.jsx`          | 10         | 0         | 3       | 13     |
| `organizations/dashboard-overlay/DashboardOverlay.jsx`    | 8          | 0         | 3       | 6      |
| `organizations/dashboard-overlay/constants.js`            | 4          | 0         | 1       | 5      |
| `members/MembersProblem.jsx`                              | 5          | 0         | 17      | 31     |

### How bad is it, precisely

"Raw hex" and "off-palette" are different problems, and conflating them overstates this.
Resolving every raw hex in the nine files against the app's palette (70 `--color-*` definitions
that collapse to 59 distinct values):

| Verdict                                                             | Files                                                                                     |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Every raw hex is a sanctioned value — only the _reference_ is wrong | 4 (`TopBar`, `NavRail`, `PaymentPlansPanel`, `constants`)                                 |
| Contain at least one value that is **not** in the palette           | 5 (`StatsRow`, `RecentActivityPanel`, `SidebarNav`, `DashboardOverlay`, `MembersProblem`) |

So for four files this is a **refactor with zero visual change** — `#9ca3af` raw renders
identically to `var(--color-ink-faint)`, which resolves to `#9ca3af`. (`#9ca3af` is a Tailwind
gray _and_ the sanctioned value of that token; an earlier draft of this file called it
off-palette, which was wrong.)

The five files with genuine violations, by value:

| Value                                                                                    | Where                                           | Note                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#0f1d6e`                                                                                | `DashboardOverlay`, `MembersProblem`            | **One of the six retired "near-identical navies."** `design-system.md` §9 states Figma has exactly one navy, `#001f6e`; `--color-brand-ink`/`--color-brand-deep` are both that. The app replaced this occurrence. |
| `#b45309`, `#e85d04`, `#ecfdf5`, `#fff4ee`                                               | `StatsRow`, `SidebarNav`, `RecentActivityPanel` | Tailwind `amber-700`, `orange-600`, `emerald-50`, `orange-50` — not Figma values.                                                                                                                                 |
| `#3a3a3a`                                                                                | `DashboardOverlay`                              | ad-hoc gray                                                                                                                                                                                                       |
| `#c4c9e0`, `#eef0f8`, `#f7f8fc`, `#f3f4f8`, `#ecedf3`, `#e4e5ec`, `#e4e7f9`, `#0c1020d0` | various                                         | near-white surfaces not on the scale; `#0c1020d0` is an 8-digit hex with an alpha channel                                                                                                                         |

**Direction: app → marketing site.** Add the token set to the marketing `src/index.css`
first — 10 of the 17 tokens these files reference are missing there (`--color-ink`,
`--color-ink-strong`, `--color-ink-muted`, `--color-ink-faint`, `--color-white`,
`--color-accent-gold`, `--color-accent-indigo`, `--color-accent-purple`,
`--color-danger-bright`, `--color-success-strong`) — then port.

### A2. `CloudImage` migration not ported (6 files)

The app moved from hand-built `{ src, srcSet }` objects (`cldUrl` + a width ladder at every
call site) to a `<CloudImage publicId width>` component. The marketing site is pre-migration
and still calls `cldUrl`/`cldSrcSet` inline.

- `src/lib/cloudinary.js` — still exports the `blur` option the app removed, and lacks the
  app's `widthsFor()` / `WIDTH_STEPS` exports.
- `src/components/common/CloudImage.jsx` — still the old blurred-placeholder version; the app
  dropped the placeholder fetch and crossfade.
- `src/components/common/BrandedSpinner.jsx`
- `src/components/legal/LegalPageLayout.jsx`
- `src/components/organizations/OurSolution.jsx`
- `src/components/members/MembersSolution.jsx`

**Direction: app → marketing site.** Note `CloudAspectImage.jsx` is app-only and a port will
need it too (it is not currently a shared path, so the checker does not see it).

### A3. Smaller unported changes (5 files)

| File                                              | What is behind                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/ui/Button.jsx`                    | Missing the `sm-tight` size (app added it 2026-10-12 for the dashboard button-sizing sweep). v1 documents "five sizes" where the app documents six. **Decide first:** `sm-tight` is documented as being for dashboard/page-header CTAs; the marketing site has page-level CTAs, so it may be wanted — but it is a design decision, not a mechanical port. |
| `src/components/organizations/ProblemSection.jsx` | v1 carries 149 raw hex vs the app's 144, plus the marketing-only keyboard affordances on the step list. Port the token changes; **keep** the `tabIndex`/`onKeyDown` (the app has no such affordance).                                                                                                                                                     |
| `src/components/common/SolutionSection.jsx`       | v1 has 6 raw hex vs the app's 3 — pre-migration leftovers.                                                                                                                                                                                                                                                                                                |
| `src/components/common/CTASection.jsx`            | Doc-comment drift only (the app added a header describing `buttonHoverVariant`).                                                                                                                                                                                                                                                                          |
| `src/components/ui/VariableProximity.jsx`         | Doc-comment drift only (the app added an explanatory comment above the rAF loop).                                                                                                                                                                                                                                                                         |

## Bucket B — historical allowlist, do not "fix"

| File                                                                                  | Why it can never match                                                                                                                                                                      |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vercel.json`                                                                         | Marketing redirects `/sign-in`, `/invite`… to `app.glasspay.app` and carries a report-only CSP; the app carries the endpoint-audit rewrite and the enforcing CSP with hashes.               |
| `eslint.config.js`                                                                    | `react-refresh` 0.4.x vs 0.5.x — the option names differ, so a byte-copy fails schema validation. The app also has the `pendo` global and a Node-tooling override the marketing repo lacks. |
| `src/utils/deviceRedirect.js`                                                         | `APP_ORIGIN` falls back to `window.location.origin` here (single-domain dev, invite links resolve) and is pinned to `https://app.glasspay.app` there.                                       |
| `src/utils/monitoring.js`                                                             | `@sentry/core` 10.x vs 11.x. The v11 `dataCollection` block carries three keys v10 silently drops, so the marketing copy ports only the five its SDK applies.                               |
| `src/pages/legal/{PrivacyPolicy,TermsOfService,RefundPolicy,AcceptableUsePolicy}.jsx` | Marketing needs per-route canonical/OG metadata (`useSeoMeta`); the app only sets a title (`usePageTitle`).                                                                                 |
| `src/components/members/MembersCTA.jsx`                                               | `goToApp()` cross-origin hop (+ `isRedirecting`) vs in-app `navigate()`.                                                                                                                    |
| `src/components/members/MembersHero.jsx`                                              | Marketing runs its own `PhoneHeroDemo`; the app uses `CloudAspectImage` and routes directly to responsive member registration.                                                              |
| `src/components/members/MembersHowItWorks.jsx`                                        | Marketing renders `members/MembersHowItWorksSection`; the app renders the shared `howItWorks/HowItWorksSection`.                                                                            |
| `src/components/organizations/GetStarted.jsx`                                         | Same split — `organizations/OrganizationHowItWorks` vs `howItWorks/HowItWorksSection`.                                                                                                      |
| `src/components/organizations/Hero.jsx`                                               | Forced by layout: `Reveal.jsx` sits at `components/Reveal.jsx` in marketing and `components/organizations/Reveal.jsx` here, so the import path must differ.                                 |

## Known gap: `docs/design-system.md` is not checked

It is deliberately **not** in the script's `SHARED_ROOTS`. It is an adapted fork, not a
mirror: the app carries a §9.8 for dashboard settings rows that do not exist on the marketing
site, which is why the footer watermark is §9.7 there and §9.9 here. A byte-identity rule
could never pass for it. It is covered by a warning block inside the document instead — so it
has no automated guard at all, and its drift is invisible to this check. Worth a periodic
manual read if the marketing site keeps diverging.

## Historical suggested order

1. **A1 + A2 together** — define the `--color-*` tokens in the marketing `src/index.css`, then
   port the token migration and the `CloudImage` migration. Both are prerequisites for
   clearing the bulk of the list.
2. **A3 comment-only files** (`CTASection`, `VariableProximity`) — trivial, clear the noise.
3. **`Button.jsx` `sm-tight`** — get a design decision first; it is not a mechanical port.
4. **Re-run `npm run check:landing-sync`** with the sibling checked out next to this repo. It
   exited 1 until the above was ported; that was the intended signal.
