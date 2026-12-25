import { expect, type Page, test } from "@playwright/test";
import { addTitles, openAccountPage, openTitle, signIn } from "./helpers";

const video = (page: Page) => page.frameLocator('iframe[src*="localhost:4300"]').locator("video");
const position = (page: Page) => video(page).evaluate((element: HTMLVideoElement) => element.currentTime);

test.beforeEach(async ({ page }) => {
  await signIn(page, "watch_admin", "Wren Admin");
  await addTitles(page, "movie 1001\ntv 2001 1, 2:2");
  await expect(page.getByText("2 titles added.")).toBeVisible();
});

test("a film plays, remembers the position, and resumes from the home page", async ({ page }) => {
  await openTitle(page, "Salt Harbour");
  await page.getByRole("link", { name: "Play Salt Harbour" }).click();
  await expect.poll(() => position(page)).toBeGreaterThan(0.5);
  await video(page).evaluate((element: HTMLVideoElement) => {
    element.currentTime = 200;
  });
  await expect.poll(() => position(page)).toBeGreaterThan(200);
  const saved = page.waitForResponse((r) => r.url().includes("/api/progress/movie/1001") && r.request().method() === "PUT");
  await video(page).evaluate((element: HTMLVideoElement) => element.pause());
  expect((await saved).ok()).toBe(true);

  await page.getByRole("link", { name: "CineVerse home" }).click();
  await page.getByRole("region", { name: "Continue watching" }).getByRole("link", { name: /Salt Harbour.*min left/ }).click();
  await expect.poll(() => position(page)).toBeGreaterThan(199);

  await openAccountPage(page, "History");
  await page.getByRole("button", { name: "Remove Salt Harbour from history" }).click();
  await expect(page.getByText("You haven't watched anything yet")).toBeVisible();
});

test("the next episode follows, across seasons, and stops at the last one we have", async ({ page }) => {
  await openTitle(page, "Salt Harbour", "Show");
  await page.getByRole("link", { name: "Meridian at dusk" }).click();
  await expect(page.getByText("Season 1, episode 6")).toBeVisible();
  await expect.poll(() => position(page)).toBeGreaterThan(0);
  await video(page).evaluate((element: HTMLVideoElement) => {
    element.currentTime = element.duration - 0.5;
  });
  await expect(page.getByText("Up next: Season 2, episode 1")).toBeVisible();
  await page.getByRole("button", { name: "Play now" }).click();
  await expect(page.getByText("Season 2, episode 1")).toBeVisible();
  await expect(page.locator('iframe[src*="/tv/2001/2/1"]')).toBeVisible();
  await page.getByRole("link", { name: "Next episode" }).click();
  await expect(page.getByText("Season 2, episode 2")).toBeVisible();
  await expect(page.getByRole("link", { name: "Next episode" })).toHaveCount(0);
});
