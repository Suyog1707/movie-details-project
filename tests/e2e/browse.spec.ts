import { expect, test } from "@playwright/test";
import { addTitles, openAccountPage, openTitle, signIn } from "./helpers";

test("a visitor can browse, filter, load more and search without an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Shows", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Shows" })).toBeVisible();
  await page.getByRole("link", { name: "Mystery" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mystery shows" })).toBeVisible();
  const cards = page.getByRole("main").locator("ul > li");
  const before = await cards.count();
  await page.getByRole("button", { name: "Show more" }).click();
  await expect.poll(() => cards.count()).toBeGreaterThan(before);
  await openTitle(page, "Northern Cartographer", "Show");
  await expect(page.getByRole("heading", { name: "1. Harbour at dusk" })).toBeVisible();
  await expect(page.getByText("Our server doesn't have this title yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Play Northern Cartographer" })).toHaveCount(0);
  await page.getByRole("button", { name: "Play trailer" }).click();
  await expect(page.locator('iframe[title="Northern Cartographer trailer"]')).toBeVisible();
  await page.getByRole("button", { name: "Close trailer" }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("an admin adds titles, and only those get a Play button", async ({ page }) => {
  await signIn(page, "demo_admin", "Asha Admin");
  await addTitles(page, "movie 1001\ntv 2001 1, 2:2\nmovie 999999\nnonsense");
  await expect(page.getByText("2 titles added.")).toBeVisible();
  await expect(page.getByText("movie 999999: not on TMDB")).toBeVisible();
  await expect(page.getByText("nonsense: not in the right format")).toBeVisible();

  await openTitle(page, "Salt Harbour", "Movie");
  await expect(page.getByRole("link", { name: "Play Salt Harbour" })).toBeVisible();

  await openTitle(page, "Salt Harbour", "Show");
  await page.getByLabel("Season").selectOption("2");
  const episodes = page.getByRole("listitem").filter({ hasText: "at dusk" });
  await expect(episodes).toHaveCount(4);
  await expect(episodes.getByRole("link")).toHaveCount(2);
});

test("a normal user cannot open the admin tools", async ({ page }) => {
  await signIn(page, "plain_viewer", "Vik Viewer");
  await page.getByRole("button", { name: "Your account" }).click();
  await expect(page.getByRole("link", { name: "Manage titles" })).toHaveCount(0);
  const response = await page.request.post("/api/admin/titles", {
    data: { text: "movie 1002" },
    headers: { origin: "http://localhost:3200" },
  });
  expect(response.status()).toBe(403);
});

test("watchlist, favorites and reviews are saved", async ({ page }) => {
  await signIn(page, "plain_viewer", "Vik Viewer");
  await openTitle(page, "Paper Orchard");
  await page.getByRole("button", { name: "Add to list" }).click();
  await expect(page.getByRole("button", { name: "In your list" })).toBeVisible();

  await page.getByLabel("Write a review").fill("Slow start, strong ending.");
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Slow start, strong ending." })).toBeVisible();
  await page.getByLabel("Edit your review").fill("Better the second time.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Better the second time." })).toBeVisible();
  await page.getByRole("button", { name: "Delete my review" }).click();
  await expect(page.getByText("No reviews yet.")).toBeVisible();

  await page.getByRole("button", { name: "Add to favorites" }).click();
  await expect(page.getByRole("button", { name: "In your favorites" })).toBeVisible();

  for (const list of ["Watchlist", "Favorites"]) {
    await openAccountPage(page, list);
    await expect(page.getByRole("link", { name: /Paper Orchard/ })).toBeVisible();
  }
  await page.getByRole("link", { name: /Paper Orchard/ }).click();
  await page.getByRole("button", { name: "In your favorites" }).click();
  await expect(page.getByRole("button", { name: "Add to favorites" })).toBeVisible();
  await openAccountPage(page, "Favorites");
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("other sites cannot send changes in a user's name", async ({ request }) => {
  const response = await request.post("/api/auth/logout", { headers: { origin: "https://evil.example" } });
  expect(response.status()).toBe(403);
});
