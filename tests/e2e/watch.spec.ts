import { expect, test } from "@playwright/test";
import { addTitles, openTitle, signIn } from "./helpers";

const PLAYER = "http://localhost:4300";

test.beforeEach(async ({ page }) => {
  await signIn(page, "watch_admin", "Wren Admin");
  await addTitles(page, "movie 1001\ntv 2001 1, 2:2");
  await expect(page.getByText("2 titles added.")).toBeVisible();
});

test("Play opens a film in the player", async ({ page }) => {
  await openTitle(page, "Salt Harbour");
  await page.getByRole("link", { name: "Play Salt Harbour" }).click();
  await expect(page).toHaveURL(`${PLAYER}/movie/1001?color=2E3135&autoplay=true`);
});

test("Play and the episode list open an episode in the player", async ({ page }) => {
  await openTitle(page, "Salt Harbour", "Show");
  await page.getByRole("link", { name: "Play Salt Harbour" }).click();
  await expect(page).toHaveURL(`${PLAYER}/tv/2001/1/1?color=2E3135&autoplay=true&nextEpisode=true&episodeSelector=true&autoplayNextEpisode=true`);
  await page.goBack();
  await page.getByRole("link", { name: "Meridian at dusk" }).click();
  await expect(page).toHaveURL(`${PLAYER}/tv/2001/1/6?color=2E3135&autoplay=true&nextEpisode=true&episodeSelector=true&autoplayNextEpisode=true`);
});
