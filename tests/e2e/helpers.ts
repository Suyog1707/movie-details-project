import { expect, type Page } from "@playwright/test";

const PASSWORD = "browser-test-pass";

const created = new Set<string>();

async function logIn(page: Page, userName: string) {
  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  await page.getByLabel("Username").fill(userName);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
}

/** Creates an account through the form, or logs in when it already exists. */
export async function signIn(page: Page, userName: string, displayName: string) {
  const menu = page.getByRole("button", { name: "Your account" });
  await page.goto("/");
  await page.getByRole("link", { name: "Log in", exact: true }).click();
  if (created.has(userName)) {
    await logIn(page, userName);
  } else {
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Create your account" })).toBeVisible();
    await page.getByLabel("Username").fill(userName);
    await page.getByLabel("Display name").fill(displayName);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    const taken = page.getByText("That username is taken.");
    await expect(menu.or(taken)).toBeVisible({ timeout: 15_000 });
    if (await taken.isVisible()) {
      await page.getByRole("main").getByRole("link", { name: "Log in" }).click();
      await logIn(page, userName);
    }
  }
  await expect(menu).toBeVisible({ timeout: 15_000 });
  created.add(userName);
}

export async function openAccountPage(page: Page, name: string, heading = name) {
  await page.getByRole("button", { name: "Your account" }).click();
  await page.locator("#account-menu").getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

/** Opens a title the way a visitor would: through the search page. */
export async function openTitle(page: Page, title: string, type: "Movie" | "Show" = "Movie") {
  await page.getByRole("link", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search movies and shows" }).fill(title);
  await page.getByRole("main").getByRole("link", { name: new RegExp(`${title}.*${type}`) }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

export async function addTitles(page: Page, lines: string) {
  await openAccountPage(page, "Manage titles");
  await page.getByLabel("Add titles, one per line").fill(lines);
  await page.getByRole("button", { name: "Add titles" }).click();
}
