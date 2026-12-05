# Landing drift: what `check:landing-sync` reports, and what to do about it

`npm run check:landing-sync` compares this app against `glass-waitlist-v1` (or
`glass-marketing`) under a shared path and requires byte identity unless a
difference is explicitly allowlisted.

**Current status (2026-11-30):** the check passes — 132 shared files are checked, 107 are identical
and 25 are allowlisted differences. Real visual/content drift is 0.

## What was ported

- Root shell: `src/components/Navbar.jsx`, `src/components/Footer.jsx`.
- Page entries: v1 `src/pages/index.jsx` behavior into `src/pages/OrganizationsHome.jsx`
  (title, hash-scroll, `PageGlow`, security wrapper), plus `src/pages/MembersHome.jsx`.
- Hero: v1 video hero, `cldVideoUrl()` in `src/lib/cloudinary.js`, and the members
  `PhoneHeroDemo` with all `src/assets/hero/phone-demo/*` screens.
- Security: `src/components/Security.jsx`, `src/components/organizations/OrganizationSecurity.jsx`,
  `src/components/SecurityCards.jsx`, and `public/profile-2.svg` replace the old
  `SecurityFeatures.jsx` implementation on both landing pages.
- Shared sections: `src/components/WhyGlass.jsx` FAQ copy and `src/components/UseCases.jsx`
  CTA placement.
- Glow: `src/components/common/PageGlow.jsx` replaces the two inline glow copies so both
  pages use v1's `glass/solution-glow` public ID.
- CSS: only the `.legal-prose` rules were synced; the rest of `src/index.css` remains
  app-specific.

The gate now also covers root landing components, both page entries, hero assets, problem and
solution assets, `public/hiw`, and the `.legal-prose` CSS block. `var(--color-ink)` is normalized
to `#000000` for that CSS comparison because both resolve to Figma's text dark.

## Allowlisted differences (25)

These are permanent by design. Each entry in `INTENTIONALLY_DIVERGENT` in
`scripts/check-landing-sync.mjs` carries its full reason.

| Group                          | Files                                                                                        | Why                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Deployment/config              | `vercel.json`, `eslint.config.js`, `src/utils/deviceRedirect.js`, `src/utils/monitoring.js`  | CSP/redirects, plugin skew, origin fallback, Sentry major skew.                                             |
| Legal SEO shell                | `PrivacyPolicy`, `TermsOfService`, `RefundPolicy`, `AcceptableUsePolicy`                     | Marketing needs `useSeoMeta`; the app needs its own page shell.                                             |
| App routing/auth               | `MembersCTA`, `MembersHowItWorks`, `MembersHowItWorksSection`, `MembersProblem`              | Cross-origin `goToApp()` vs in-app navigation, fallback-seeding differences, and app lint-safe alt wording. |
| App-owned component versions   | `BrandedSpinner`, `CloudImage`, `Button`, `LandingCta`, `VariableProximity`, `cloudinary.js` | Newer app pipelines and dashboard roles/sizes. `cldVideoUrl` is now shared.                                 |
| Design-token normalization     | `WhyGlass`, `UseCases`, `SecurityCards`, `PhoneHeroDemo`                                     | v1's retired near-identical navies are mapped to the Figma navy `#001f6e` per `docs/design-system.md`.      |
| App-specific rendering details | `Navbar`, `OrganizationHowItWorks`, `ProblemSection`                                         | Lint-safe fallback initialization and unused-import removal; rendered output matches.                       |

`docs/design-system.md` is still deliberately outside the gate: the app fork carries dashboard
sections the marketing file does not have. It needs a periodic manual read.

## Maintenance

1. Change landing UI in v1 first, then port to this repo.
2. Run `npm run check:landing-sync` with `glass-waitlist-v1` checked out next to this repo.
3. If a difference is permanent, add a narrow `INTENTIONALLY_DIVERGENT` entry with a reason.
   The script exits `2` when an allowance goes stale, so it cannot quietly rot.
4. Do not allowlist a missed port. "The app has a newer component pipeline" is a reason;
   "we never got around to it" is not.
