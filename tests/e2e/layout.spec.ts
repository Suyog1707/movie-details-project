import { expect, type Page, test } from "@playwright/test";
import { addTitles, openAccountPage, openTitle, signIn } from "./helpers";

const nav = (page: Page, name: string) => page.getByRole("link", { name, exact: true }).first().click();

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`every page fits and can be reached by clicking at ${width} px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 850 });

    const check = async (name: string) => {
      await page.waitForLoadState("networkidle", { timeout: 1500 }).catch(() => {});
      const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(sizes[0], `${name} is wider than the screen`).toBeLessThanOrEqual(sizes[1]!);
      if (process.env.LAYOUT_REPORT) await (await import(process.env.LAYOUT_REPORT)).report(page, name, width);
    };

    await signIn(page, "demo_admin", "Asha Admin");
    await addTitles(page, "movie 1001\ntv 2001");
    await expect(page.getByText("titles added.")).toBeVisible();
    await check("admin");
    for (const name of ["Movies", "Shows", "Anime", "Party", "Search", "Home"]) {
      await nav(page, name);
      await expect(page.getByRole("link", { name, exact: true }).first()).toHaveAttribute("aria-current", "page");
      await check(name);
    }
    for (const [name, heading] of [["Watchlist"], ["Favorites"], ["History"], ["Profile", "Asha Admin"]] as const) {
      await openAccountPage(page, name, heading);
      await check(name);
    }
    await openTitle(page, "Salt Harbour", "Show");
    await check("title");
    await page.getByRole("button", { name: "Watch party" }).click();
    await page.getByRole("button", { name: "Create party" }).click();
    await expect(page.getByText("You're the host.")).toBeVisible();
    await check("party room");
    await page.getByRole("button", { name: "Leave room" }).click();
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Watch party" })).toBeVisible();
    await page.getByRole("button", { name: "Your account" }).click();
    await page.getByRole("button", { name: "Log out" }).click();
    await page.getByRole("banner").getByRole("link", { name: "Log in" }).click();
    await check("login");
  });
}
