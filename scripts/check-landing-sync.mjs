#!/usr/bin/env node
// scripts/check-landing-sync.mjs
//
// The marketing site (../glass-waitlist-v1) and this app deliberately keep
// separate copies of the shared landing/legal components — documented in
// README as a hand-porting rule. This script makes the drift visible: any
// file that exists in BOTH repos under a shared path must be byte-identical,
// UNLESS it is listed in INTENTIONALLY_DIVERGENT below.
//
// Why the list exists: a byte-identical rule cannot express "these two files
// are supposed to differ". The first version of this script had no list, so
// it could never pass — the app-only deployment concerns (cross-domain
// redirects, the marketing origin fallback, SEO vs page-title) are real and
// permanent, not drift. A gate that can never go green is a gate people learn
// to ignore, which defeats the point.
//
// The list is deliberately narrow and each entry OWES A REASON, the same rule
// PENDING_BACKEND_LIST in endpoint-audit.mjs follows. Adding an entry to make
// this check quiet is the failure mode to guard against: an entry is only
// legitimate if the difference is permanent by design. A missed port is not.
//
// Local/dev use:  npm run check:landing-sync
// CI: the sibling repo isn't checked out in this repository's workflow, so
// the script exits 0 with a SKIP notice unless the sibling is present at
// ../glass-waitlist-v1 (clone it next to this repo to run locally, or add a
// second checkout step to CI later).
//
// Exit codes: 0 = in sync (or only allowlisted differences), 1 = unexpected
// drift, 2 = the allowlist itself is wrong (stale/misspelled entry).

import { readFileSync, existsSync, statSync, readdirSync } from "fs";
import { execFileSync } from "child_process";
import { join, dirname, relative, sep } from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = join(here, "..");

// The sibling marketing repo was renamed from `glass-waitlist-v1` to
// `glass-marketing` on GitHub. Resolve either name so the gate still runs
// for checkouts made before or after the rename.
const SIBLING_NAMES = ["glass-marketing", "glass-waitlist-v1"];
const siblingRoot = SIBLING_NAMES.map((n) => join(appRoot, "..", n)).find((p) => existsSync(p));

// Shared subtrees that are intentionally duplicated across the two repos.
const SHARED_ROOTS = [
  join("src", "components", "organizations"),
  join("src", "components", "members"),
  join("src", "components", "howItWorks"),
  join("src", "components", "legal"),
  join("src", "components", "ui"),
  join("src", "components", "common"),
  join("src", "components", "Navbar.jsx"),
  join("src", "components", "Footer.jsx"),
  join("src", "components", "WhyGlass.jsx"),
  join("src", "components", "UseCases.jsx"),
  join("src", "components", "Security.jsx"),
  join("src", "components", "SecurityCards.jsx"),
  join("src", "pages", "legal"),
  join("src", "lib"),
  join("src", "utils"),
  join("src", "assets", "hero"),
  join("src", "assets", "problem"),
  join("src", "assets", "solution"),
  join("src", "assets", "Glass.webp"),
  join("public", "hiw"),
  join("public", "profile-2.svg"),
  "vercel.json",
  "eslint.config.js",
  ".prettierrc",
];

const SHARED_FILE_PAIRS = [
  [join("src", "pages", "index.jsx"), join("src", "pages", "OrganizationsHome.jsx")],
  [join("src", "pages", "MembersHome.jsx"), join("src", "pages", "MembersHome.jsx")],
];

// Files that legitimately differ, and why the difference is permanent.
// Keys are repo-relative, POSIX-separated. A key that no longer differs is an
// error (exit 2): the exemption has outlived its reason and must be removed,
// otherwise it silently stops covering anything.
//
// NOTE: docs/design-system.md is a known fork and is deliberately NOT in
// SHARED_ROOTS. It renumbers sections (the app carries a 9.8 for dashboard
// settings rows that do not exist on the marketing site), so it can never be
// byte-identical. It is covered by its own in-file warning block instead.
const INTENTIONALLY_DIVERGENT = {
  "vercel.json":
    "Deployment headers differ by design: the marketing site redirects /sign-in, /invite, " +
    "etc. to app.glasspay.app and carries a report-only CSP; the app carries the enforcing " +
    "CSP with sha256 hashes. Same file name, different job.",

  "eslint.config.js":
    "Plugin major skew: react-refresh 0.4.x here vs 0.5.x in the marketing repo, and the " +
    "option names differ (allowConstantExport/customHOCs vs allowCompoundComponents/extraHOCs) " +
    "so a byte-copy fails schema validation. This repo also carries the pendo global and the " +
    "Node-tooling override for playwright/vite configs, which the marketing repo does not have.",

  "src/utils/deviceRedirect.js":
    "APP_ORIGIN's fallback is deployment-specific: here it falls back to window.location.origin " +
    "so local single-domain dev and invite links resolve; on the marketing site it is pinned to " +
    "https://app.glasspay.app because that deployment must always cross-origin hop. The " +
    "marketing copy also owns MARKETING_ORIGIN, which this repo does not need.",

  "src/utils/monitoring.js":
    "Sentry SDK major skew: @sentry/core 10.x here vs 11.x in the marketing repo. The v11 " +
    "dataCollection block carries urlQueryParams/databaseQueryData/graphQL, which v10 silently " +
    "drops on init, so the marketing copy ports only the five keys its SDK applies. Copying " +
    "the app's block verbatim would list a control that does nothing.",

  "src/pages/legal/PrivacyPolicy.jsx":
    "The marketing site is indexed by search engines and needs per-route canonical/OG metadata " +
    "(useSeoMeta); the app only needs a document title (usePageTitle). Same copy, different shell.",

  "src/pages/legal/TermsOfService.jsx":
    "Same as PrivacyPolicy.jsx — useSeoMeta here, usePageTitle in the app.",

  "src/pages/legal/RefundPolicy.jsx":
    "Same as PrivacyPolicy.jsx — useSeoMeta here, usePageTitle in the app.",

  "src/pages/legal/AcceptableUsePolicy.jsx":
    "Same as PrivacyPolicy.jsx — useSeoMeta here, usePageTitle in the app.",

  "src/components/members/MembersCTA.jsx":
    "Navigation target differs by deployment: the marketing site must hop cross-origin via " +
    "goToApp() (with an isRedirecting flag for the gap before the browser leaves), the app " +
    "navigates in-app to /member/join.",

  "src/components/members/MembersHowItWorks.jsx":
    "Same v1 section component, different CTA target: the app keeps member registration at " +
    "/member/join; the marketing site uses goToApp('/sign-up'). Visual output is identical.",

  "src/components/members/MembersHowItWorksSection.jsx":
    "The app accepts onCtaClick to keep member registration at /member/join and seeds the " +
    "no-IntersectionObserver branch from initial state; v1 hardcodes goToApp('/sign-up') and " +
    "calls setState inside the effect. Rendered output is identical.",

  "src/components/members/MembersProblem.jsx":
    "Alt wording only: v1 says 'Photo gallery full of screenshots', which trips this repo's " +
    "jsx-a11y/img-redundant-alt rule. The image and animation are unchanged.",

  "src/components/organizations/OrganizationHowItWorks.jsx":
    "The app formats v1's no-IntersectionObserver fallback and seeds it from initial state; " +
    "v1 has unformatted inline setState calls that fail format:check and set-state-in-effect " +
    "here. Behaviour and rendered output are identical.",

  "src/components/organizations/ProblemSection.jsx":
    "v1 keeps unused Clock3/Eye imports for a commented-out callout block; the app removes them " +
    "because no-unused-vars is error-level here. Rendered output is identical.",

  "src/components/Navbar.jsx":
    "v1 imports ChevronDown without using it; the app removes it because no-unused-vars is " +
    "error-level here. Rendered output is identical.",

  "src/components/common/BrandedSpinner.jsx":
    "App spinner is newer and uses CloudImage with the app's blur-free pipeline; v1's copy is the " +
    "older plain-img variant written for its pre-migration CloudImage. Same rendered logo.",

  "src/components/common/CloudImage.jsx":
    "App CloudImage is newer: objectFit/imgRef support and no LQIP crossfade. v1's older version " +
    "is what its own BrandedSpinner/LegalPageLayout were written against, so it stays there.",

  "src/lib/cloudinary.js":
    "App cloudinary is blur-free: its tests assert the retired blur option is inert. cldVideoUrl " +
    "is now ported for the shared hero, so the remaining difference is the retired blur/format " +
    "helpers that v1 still exports and the app deliberately omits.",

  "src/components/ui/Button.jsx":
    "App Button owns the dashboard design-system roles/sizes (including sm-tight/sm-tighter used " +
    "by AddColumnModal); v1's older five-size copy would break those call sites.",

  "src/components/ui/LandingCta.jsx":
    "The app keeps its docs/design-system.md §2.2b comment; the v1 copy says DESIGN-SYSTEM.md. " +
    "The radius prop is ported, so rendered CTAs match.",

  "src/components/ui/VariableProximity.jsx":
    "App copy keeps the explanatory comment above the rAF loop; v1 removed it. Lint and output " +
    "are otherwise identical.",

  "src/components/WhyGlass.jsx":
    "The app normalizes v1's retired near-identical navies (#1c2b8a/#0f1d6e) to the Figma navy " +
    "#001f6e required by docs/design-system.md. Copy and layout are otherwise identical.",

  "src/components/UseCases.jsx":
    "Same design-token normalization as WhyGlass.jsx: retired v1 navies map to #001f6e here. " +
    "CTA placement and layout are otherwise identical.",

  "src/components/SecurityCards.jsx":
    "The app maps v1's retired #0a1a6e navy to the Figma navy #001f6e. The card animation and " +
    "copy are otherwise identical.",

  "src/components/members/PhoneHeroDemo.jsx":
    "The app maps v1's retired #1c2b8a navy to the Figma navy #001f6e inside the phone mock. " +
    "The screens and animation are otherwise identical.",
};

function walk(root, dir, out = []) {
  if (!existsSync(root)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      walk(root, full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

// Best-effort: which side last touched this path? Helps the porter know which
// direction to copy. Never fatal — a shallow clone or no git is not an error.
function lastTouched(repoRoot, relPath) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", relPath], {
      cwd: repoRoot,
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

if (!siblingRoot) {
  console.log(
    `SKIP: sibling repo not found at ${SIBLING_NAMES.map((n) => join(appRoot, "..", n)).join(" or ")} — ` +
      `clone the marketing repo next to this repo (or add a CI checkout) to run the landing-sync check.`,
  );
  process.exit(0);
}

const drift = [];
const allowed = [];
const listProblems = [];
let compared = 0;

for (const shared of SHARED_ROOTS) {
  const appPath = join(appRoot, shared);
  const mkPath = join(siblingRoot, shared);

  const appIsFile = existsSync(appPath) && statSync(appPath).isFile();
  const mkIsFile = existsSync(mkPath) && statSync(mkPath).isFile();

  if (appIsFile && mkIsFile) {
    compared += 1;
    const label = shared.split(sep).join("/");
    if (sha256(appPath) === sha256(mkPath)) {
      if (INTENTIONALLY_DIVERGENT[label]) {
        listProblems.push(`${label} — listed as intentionally divergent but the files match`);
      }
    } else if (INTENTIONALLY_DIVERGENT[label]) {
      allowed.push(label);
    } else {
      drift.push(label);
    }
    continue;
  }

  if (existsSync(appPath) && statSync(appPath).isDirectory()) {
    for (const file of walk(appRoot, appPath)) {
      const rel = relative(appRoot, file);
      const other = join(siblingRoot, rel);
      if (!existsSync(other) || !statSync(other).isFile()) continue; // repo-specific file
      compared += 1;
      const label = rel.split(sep).join("/");
      if (sha256(file) === sha256(other)) {
        if (INTENTIONALLY_DIVERGENT[label]) {
          listProblems.push(`${label} — listed as intentionally divergent but the files match`);
        }
      } else if (INTENTIONALLY_DIVERGENT[label]) {
        allowed.push(label);
      } else {
        drift.push(label);
      }
    }
  }
}

for (const [v1Rel, appRel] of SHARED_FILE_PAIRS) {
  const appPath = join(appRoot, appRel);
  const mkPath = join(siblingRoot, v1Rel);
  if (!existsSync(appPath) || !existsSync(mkPath)) continue;
  compared += 1;
  const label = appRel.split(sep).join("/");
  if (sha256(appPath) === sha256(mkPath)) {
    if (INTENTIONALLY_DIVERGENT[label]) {
      listProblems.push(`${label} — listed as intentionally divergent but the files match`);
    }
  } else if (INTENTIONALLY_DIVERGENT[label]) {
    allowed.push(label);
  } else {
    drift.push(label);
  }
}

function legalProseRules(css) {
  const rules = css.match(/\.legal-prose[^{}]*\{[^{}]*\}/g) ?? [];
  return rules
    .map((rule) =>
      rule
        .replace(/var\(--color-ink\)/g, "#000000")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .join("\n");
}

const appCssPath = join(appRoot, "src", "index.css");
const mkCssPath = join(siblingRoot, "src", "index.css");
if (existsSync(appCssPath) && existsSync(mkCssPath)) {
  compared += 1;
  if (
    legalProseRules(readFileSync(appCssPath, "utf8")) !==
    legalProseRules(readFileSync(mkCssPath, "utf8"))
  ) {
    drift.push("src/index.css#legal-prose");
  }
}

// An allowlist entry that names a path neither repo has is almost certainly a
// typo or a rename nobody followed up. Catch it here rather than letting it
// rot into a no-op exemption.
const seen = new Set([...drift, ...allowed]);
for (const key of Object.keys(INTENTIONALLY_DIVERGENT)) {
  if (!seen.has(key)) {
    const existsSomewhere = existsSync(join(appRoot, key)) && existsSync(join(siblingRoot, key));
    listProblems.push(
      existsSomewhere
        ? `${key} — allowlist entry matches nothing (files are in sync)`
        : `${key} — allowlist entry names a path that does not exist in either repo`,
    );
  }
}

// ── Report ───────────────────────────────────────────────────────────────────
if (allowed.length > 0) {
  console.log(`Allowlisted differences (${allowed.length}) — expected, by design:\n`);
  for (const f of allowed.sort()) {
    console.log(`  ~ ${f}`);
  }
  console.log();
}

if (listProblems.length > 0) {
  console.error("FAIL: the intentional-divergence list itself is out of date:\n");
  for (const p of listProblems) console.error(`  ! ${p}`);
  console.error(
    "\nRemove entries that no longer differ, and fix any that name a missing path. " +
      "A stale exemption hides future drift.",
  );
  process.exit(2);
}

if (drift.length > 0) {
  console.error(`FAIL: ${drift.length} file(s) drifted between the two repos:\n`);
  for (const f of drift.sort()) {
    const appDate = lastTouched(appRoot, f);
    const mkDate = lastTouched(siblingRoot, f);
    let hint = "";
    if (appDate && mkDate && appDate !== mkDate) {
      hint =
        appDate > mkDate
          ? "  (app newer — port app → v1)"
          : "  (v1 newer — check if this belongs in the allowlist)";
    }
    console.error(`  ✗ ${f}${hint}`);
  }
  console.error(
    "\nPort the newer copy to the other repo (see README 'two-repo' rule), or — if the " +
      "difference is permanent by design — add it to INTENTIONALLY_DIVERGENT with a reason.",
  );
  process.exit(1);
}

console.log(`OK: ${compared} shared file(s) checked; ${allowed.length} allowlisted difference(s).`);
