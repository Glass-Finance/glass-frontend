import { test, expect } from "@playwright/test";
import { ADMIN_PERSONA, createScenario, installNetworkMock, preparePage, ok } from "./support.js";

// Community-setup onboarding on a phone (Figma "iPhone 16 - 108" to "- 118").
// These pin the phone layout only; desktop keeps its sidebar, step label and
// dialogs, which the unit suite and the desktop pages already cover.

const PHONE = { width: 393, height: 852 };

const PERSONA = {
  ...ADMIN_PERSONA,
  user: { ...ADMIN_PERSONA.user, role: "USER", isPlatformAdmin: false, isAdmin: true },
  profile: { ...ADMIN_PERSONA.profile, platformRole: "USER" },
};

test.describe("onboarding on a phone", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    const scenario = createScenario();
    scenario.persona = PERSONA;
    scenario.overrides.push({
      match: (url) => url.pathname === "/api/v1/finance/banks",
      handle: async (route) => {
        await ok(route, []);
        return true;
      },
    });
    await installNetworkMock(page, scenario);
    await preparePage(page, PERSONA);
  });

  test("the first two steps drop the step label and keep Continue without Skip", async ({
    page,
  }) => {
    for (const path of ["choose-path", "paying-member"]) {
      await page.goto(`/onboarding/${path}`);
      await expect(page.getByRole("button", { name: "Go back" })).toBeVisible();
      await expect(page.getByText(/^Step \d of \d$/)).toBeHidden();
      // The frames' instruction line above the cards (phone only).
      await expect(page.getByText("Choose the type of plan you want to create")).toBeVisible();

      // Skip button has been removed from ChoosePath and PayingMember per onboarding-fix.
      await expect(page.getByRole("button", { name: "Skip" })).toHaveCount(0);

      // Continue button is still present and full-width.
      const cont = await page.getByRole("button", { name: "Continue" }).boundingBox();
      expect(cont).not.toBeNull();
      expect(cont.width).toBeGreaterThan(0);
    }
  });

  test("the community setup screens show the three-step stepper", async ({ page }) => {
    const steps = [
      { path: "organization-profile", active: "Organization Profile" },
      { path: "payment-profile", active: "Payment Profile" },
      { path: "members", active: "Members" },
    ];

    for (const { path, active } of steps) {
      await page.goto(`/onboarding/${path}`);
      const stepper = page.getByRole("list", { name: "Setup progress" });
      await expect(stepper).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("button", { name: "Go back" })).toBeVisible();
      await expect(stepper.getByText("Organization Profile")).toBeVisible();
      await expect(stepper.getByText("Payment Profile")).toBeVisible();
      await expect(stepper.getByText("Members")).toBeVisible();
      await expect(stepper.locator('[aria-current="step"]')).toHaveText(active);
    }
  });

  test("creating the community from the members step shows the live screen", async ({ page }) => {
    await page.goto("/onboarding/members");
    await page.getByRole("button", { name: "Create Your Community" }).click();
    await expect(page.getByText("Your Community Is Now Live")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy Community Link" })).toBeVisible();
  });
});
