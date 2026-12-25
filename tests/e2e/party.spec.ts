import { type Browser, expect, type Page, test } from "@playwright/test";
import { addTitles, openTitle, signIn } from "./helpers";

const MAX_OFF = 1.5;
const video = (page: Page) => page.frameLocator('iframe[src*="localhost:4300"]').locator("video");
async function read(page: Page): Promise<{ time: number; paused: boolean }> {
  try {
    return await video(page).evaluate((element: HTMLVideoElement) => ({ time: element.currentTime, paused: element.paused }));
  } catch (error) {
    // Without commands the site reloads the player to follow the host. Read the new one then.
    if (!String(error).includes("detached")) throw error;
    return read(page);
  }
}
const jump = (page: Page, time: number) =>
  video(page).evaluate((element: HTMLVideoElement, to) => {
    element.currentTime = to;
  }, time);
/** A real click on the picture, which is how Chrome's own player toggles play and pause. */
const clickVideo = (page: Page) => video(page).click({ position: { x: 120, y: 90 } });

async function difference(a: Page, b: Page) {
  const [first, second] = await Promise.all([read(a), read(b)]);
  return Math.abs(first.time - second.time);
}
const inSync = (a: Page, b: Page) =>
  expect.poll(() => difference(a, b), { timeout: 15_000 }).toBeLessThan(MAX_OFF);
const playing = (page: Page) => expect.poll(async () => (await read(page)).paused, { timeout: 15_000 }).toBe(false);

async function people(browser: Browser) {
  const [host, friend] = await Promise.all(
    [0, 1].map(async () => (await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] })).newPage()),
  );
  await Promise.all([signIn(host!, "demo_admin", "Asha Admin"), signIn(friend!, "farid_friend", "Farid Friend")]);
  await addTitles(host!, "movie 1001\ntv 2001 1, 2:2");
  await expect(host!.getByText("2 titles added.")).toBeVisible();
  return { host: host!, friend: friend! };
}

async function startParty(host: Page, friend: Page, kind: "Movie" | "Show" = "Movie") {
  await openTitle(host, "Salt Harbour", kind);
  await host.getByRole("button", { name: "Watch party" }).click();
  await host.getByRole("button", { name: "Create party" }).click();
  await expect(host.getByText("You're the host.")).toBeVisible();
  await host.getByRole("button", { name: "Copy invite link" }).click();
  await expect(host.getByText("Link copied")).toBeVisible();
  // Opening the link a friend sent is the one place where a person starts from an address.
  await friend.goto(await host.evaluate(() => navigator.clipboard.readText()));
  await friend.getByRole("button", { name: "Join" }).click();
  await expect(host.getByRole("button", { name: "People, 2 watching" })).toBeVisible();
}
const openPeople = (page: Page) => page.getByRole("button", { name: /^People/ }).click();

for (const mode of ["on", "off"] as const) {
  test.describe(`player commands ${mode}`, () => {
    test.beforeAll(async ({ request }) => {
      await request.get(`http://localhost:4300/__mode?commands=${mode}`);
    });
    test.afterAll(async ({ request }) => {
      await request.get("http://localhost:4300/__mode?commands=on");
    });

    test("everyone follows the host, and a member's own pause works as agreed", async ({ browser }) => {
      test.setTimeout(150_000);
      const { host, friend } = await people(browser);
      await startParty(host, friend);
      const hostPaused = friend.getByText("Host paused").first();
      await expect(hostPaused).toBeVisible();

      await test.step("host plays, jumps, pauses", async () => {
        await clickVideo(host);
        await playing(friend);
        await inSync(host, friend);
        await jump(host, 200);
        await expect.poll(async () => (await read(friend)).time, { timeout: 15_000 }).toBeGreaterThan(198);
        await inSync(host, friend);
        await clickVideo(host);
        await expect(hostPaused).toBeVisible();
        if (mode === "on") {
          await expect.poll(async () => (await read(friend)).paused).toBe(true);
          expect(await difference(host, friend)).toBeLessThan(0.6);
        }
        await clickVideo(host);
        await playing(friend);
        await inSync(host, friend);
      });

      await test.step("friend pauses: only their video stops, and play goes to where the host is", async () => {
        await clickVideo(friend);
        await expect(friend.getByText("You paused. Play to rejoin the host.")).toBeVisible();
        const stoppedAt = (await read(friend)).time;
        await host.waitForTimeout(8000);
        expect((await read(host)).paused).toBe(false);
        expect(await read(friend)).toMatchObject({ paused: true, time: stoppedAt });
        expect(await difference(host, friend)).toBeGreaterThan(6);
        await clickVideo(friend);
        await playing(friend);
        await inSync(host, friend);
        await expect(friend.getByText("Playing together with Asha Admin")).toBeVisible();
      });

      await test.step("host changes while the friend is paused do not start the friend's video", async () => {
        await clickVideo(friend);
        await expect(friend.getByText("You paused.")).toBeVisible();
        await jump(host, 400);
        await friend.waitForTimeout(1500);
        expect((await read(friend)).paused).toBe(true);
        await clickVideo(host);
        await expect.poll(async () => (await read(host)).paused).toBe(true);
        await friend.waitForTimeout(500);
        await expect(friend.getByText("You paused.")).toBeVisible();
      });

      await test.step("friend plays while the host is paused: waits at the host's position", async () => {
        await clickVideo(friend);
        await expect(hostPaused).toBeVisible();
        if (mode === "on") {
          await expect.poll(async () => (await read(friend)).paused).toBe(true);
          await expect.poll(() => difference(host, friend)).toBeLessThan(0.6);
        }
        await clickVideo(host);
        await playing(friend);
        await inSync(host, friend);
      });

      await test.step("friend drags their seek bar: it snaps back", async () => {
        await jump(friend, 20);
        await expect.poll(async () => (await read(friend)).time, { timeout: 15_000 }).toBeGreaterThan(390);
        await inSync(host, friend);
        expect((await read(host)).time).toBeGreaterThan(390);
      });
      await Promise.all([host.context().close(), friend.context().close()]);
    });
  });
}

test("chat, episodes, hand over, remove and end", async ({ browser }) => {
  test.setTimeout(120_000);
  const { host, friend } = await people(browser);
  await startParty(host, friend, "Show");

  await friend.getByRole("textbox", { name: "Message" }).fill("Popcorn is ready");
  await friend.getByRole("button", { name: "Send message" }).click();
  await expect(host.getByRole("log").getByText("Popcorn is ready")).toBeVisible();

  await expect(friend.getByRole("button", { name: "End party" })).toHaveCount(0);
  await expect(friend.getByRole("combobox", { name: "Episode" })).toHaveCount(0);
  await host.getByRole("button", { name: "Next episode" }).click();
  await expect(friend.getByText("Season 1, episode 2")).toBeVisible();
  await expect(friend.locator('iframe[src*="/tv/2001/1/2"]')).toBeVisible();
  await playing(friend);
  await inSync(host, friend);

  await clickVideo(friend);
  await expect(friend.getByText("You paused.")).toBeVisible();
  await host.getByRole("combobox", { name: "Season" }).selectOption({ value: "2" });
  await host.getByRole("combobox", { name: "Episode" }).selectOption({ value: "2" });
  await expect(friend.locator('iframe[src*="/tv/2001/1/2"]')).toBeVisible();
  await host.getByRole("button", { name: "Play episode" }).click();
  await expect(friend.locator('iframe[src*="/tv/2001/2/2"]')).toBeVisible();
  await friend.waitForTimeout(2000);
  expect((await read(friend)).paused).toBe(true);
  await clickVideo(friend);
  await inSync(host, friend);

  await openPeople(host);
  await host.getByRole("button", { name: "Make Farid Friend the host" }).click();
  await host.getByRole("button", { name: "Hand over?" }).click();
  await host.getByRole("button", { name: "Close" }).click();
  await expect(friend.getByText("You're the host.")).toBeVisible();
  await playing(friend);
  await jump(friend, 300);
  await expect.poll(async () => (await read(host)).time, { timeout: 15_000 }).toBeGreaterThan(298);
  await inSync(host, friend);

  await openPeople(friend);
  await friend.getByRole("button", { name: "Make Asha Admin the host" }).click();
  await friend.getByRole("button", { name: "Hand over?" }).click();
  await friend.getByRole("button", { name: "Close" }).click();
  await openPeople(host);
  await host.getByRole("button", { name: "Remove Farid Friend" }).click();
  await host.getByRole("button", { name: "Remove?" }).click();
  await expect(friend.getByRole("heading", { name: "The host removed you" })).toBeVisible();

  await host.getByRole("button", { name: "End party" }).click();
  await host.getByRole("button", { name: "End for everyone?" }).click();
  await expect(host.getByRole("heading", { name: "The party has ended" })).toBeVisible();
  await Promise.all([host.context().close(), friend.context().close()]);
});

test("an open room is listed, a private one asks for its password, and a reload rejoins", async ({ browser }) => {
  test.setTimeout(90_000);
  const { host, friend } = await people(browser);
  await friend.getByRole("link", { name: "Party", exact: true }).click();
  await expect(friend.getByRole("heading", { level: 2, name: "Rooms" })).toBeVisible();

  await openTitle(host, "Salt Harbour");
  await host.getByRole("button", { name: "Watch party" }).click();
  await host.getByLabel("Room name").fill("Friday film");
  await host.getByRole("button", { name: "Create party" }).click();
  await clickVideo(host);
  await playing(host);
  await friend.getByRole("link", { name: "Home", exact: true }).click();
  await friend.getByRole("link", { name: "Party", exact: true }).click();
  await friend.getByRole("link", { name: /Friday film.*Hosted by Asha Admin.*1 person/ }).click();
  await friend.getByRole("button", { name: "Join" }).click();
  await playing(friend);
  await inSync(host, friend);

  await host.reload();
  await host.getByRole("button", { name: "Join" }).click();
  await expect(host.getByText("You're the host.")).toBeVisible();
  await playing(host);
  await inSync(host, friend);

  await friend.getByRole("button", { name: "Leave room" }).click();
  await friend.getByRole("button", { name: "Leave", exact: true }).click();
  await friend.getByRole("button", { name: "Create room" }).click();
  await friend.getByLabel("Search for a movie or show").fill("Salt Harbour");
  await friend.getByRole("button", { name: /Salt Harbour.*Movie/ }).click();
  await friend.getByLabel("Room name").fill("Secret club");
  await friend.getByRole("checkbox", { name: /Make room private/ }).check();
  await friend.getByLabel("Room password").fill("open sesame");
  await friend.getByRole("button", { name: "Create party" }).click();
  await expect(friend.getByText("You're the host.")).toBeVisible();

  await host.getByRole("button", { name: "Leave room" }).click();
  await host.getByRole("button", { name: "Leave", exact: true }).click();
  await host.getByRole("link", { name: /Secret club/ }).click();
  await host.getByLabel("Room password").fill("wrong words");
  await host.getByRole("button", { name: "Join" }).click();
  await expect(host.getByText("That password is wrong.")).toBeVisible();
  await host.getByRole("button", { name: "Try again" }).click();
  await host.getByLabel("Room password").fill("open sesame");
  await host.getByRole("button", { name: "Join" }).click();
  await expect(host.getByRole("button", { name: "People, 2 watching" })).toBeVisible();

  // The host leaves for good: the other one takes over, then changes what is on.
  await friend.getByRole("button", { name: "Leave room" }).click();
  await friend.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(host.getByText("You're the host.")).toBeVisible();
  await host.getByRole("button", { name: "Change video" }).click();
  await host.getByLabel("Search for a movie or show").fill("Salt Harbour");
  await host.getByRole("button", { name: /Salt Harbour.*Show/ }).click();
  await expect(host.locator('iframe[src*="/tv/2001/1/1"]')).toBeVisible();
  await Promise.all([host.context().close(), friend.context().close()]);
});
