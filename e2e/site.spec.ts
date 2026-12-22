import { devices, expect, Page, test } from "@playwright/test";

const PATHS = [
  "/", "/about", "/resume", "/scratch", "/scratch/snake", "/scratch/movies",
  "/scratch/haiku", "/scratch/haiku/i-smell-gas-in-here",
];

const visit = {
  ip: "192.0.2.1", country: "US", region: "California", city: "Burbank", path: "/about",
  referrer: "", userAgent: "Mozilla/5.0", ts: "2026-12-20T10:00:00.000Z", network: "ISP", bot: "",
};

// Answers every API call and returns the list of them, as "METHOD /path?query".
async function fakeApi(page: Page) {
  const calls: string[] = [];
  await page.context().route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    calls.push(`${route.request().method()} ${url.pathname}${url.search}`);
    switch (url.pathname) {
      case "/api/letterboxd":
        return route.fulfill({ json: [{ title: "Heat", year: "1995", watchedDate: "2026-12-01", posterUrl: "/icon.svg", rating: 4.5, link: "/" }] });
      case "/api/admin/visits":
        return route.fulfill({ json: { items: [visit], total: 1, page: 1, per: 100 } });
      case "/api/snek/games":
        return route.fulfill({ json: { token: "token" } });
      case "/api/snek/scores":
        return route.fulfill({ json: { keyboard: [], touch: [] } });
      default:
        return route.fulfill({ status: 204 });
    }
  });
  return calls;
}

test("pages load without errors, with a heading and their own link preview", async ({ page }) => {
  await fakeApi(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  for (const path of PATHS) {
    // The gym placard on /about comes from another site.
    await page.route("https://opfitness.app/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" }));
    await page.goto(path);
    await expect(page.locator("main h1")).toHaveCount(1);
    const url = `https://justinharrison.dev${path === "/" ? "" : path}`;
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", url);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", url);
  }
  expect(errors).toEqual([]);
});

test("hashed files are cached for good, pages are not", async ({ page, request }) => {
  await fakeApi(page);
  await page.goto("/about");
  const script = await page.locator('script[src^="/_next/static/"]').first().getAttribute("src");
  expect((await request.get(script!)).headers()["cache-control"]).toContain("immutable");
  expect((await request.get("/about")).headers()["cache-control"]).toContain("max-age=0");
});

test("the admin token moves out of the address and never reaches the visit log", async ({ page, context }) => {
  const calls = await fakeApi(page);
  await page.goto("/admin/visits?token=SECRET");
  await expect(page.getByRole("cell", { name: "192.0.2.1" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/visits#token=SECRET$/);
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "about" }).click({ modifiers: ["ControlOrMeta"] });
  await (await opened).waitForLoadState();
  await expect.poll(() => calls.filter((c) => c.startsWith("GET /api/visit?")).length).toBe(1);
  expect(calls.join("\n")).not.toContain("SECRET");
});

test("holding R restarts Snek-VG once, and hiding the tab pauses it", async ({ page }) => {
  const calls = await fakeApi(page);
  await page.goto("/scratch/snake");
  await expect(page.getByText("Controls", { exact: true })).toBeVisible();
  await page.keyboard.press("d");
  for (let i = 0; i < 10; i++) await page.keyboard.down("r");
  await page.keyboard.up("r");
  await expect.poll(() => calls.filter((c) => c === "POST /api/snek/games").length).toBe(2);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByText("Pause", { exact: true })).toBeVisible();
});

test.describe("on a phone", () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- can't be set inside a describe
  const { defaultBrowserType, ...phone } = devices["iPhone 13"];
  test.use(phone);

  test("the menu works from the keyboard", async ({ page }) => {
    await fakeApi(page);
    await page.goto("/about");
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    const home = page.getByRole("link", { name: "home" });
    await expect(home).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(home).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  });

  test("a slow swipe steers Snek-VG and only holding still restarts it", async ({ page }) => {
    const calls = await fakeApi(page);
    const games = () => calls.filter((c) => c === "POST /api/snek/games").length;
    await page.goto("/scratch/snake");
    await expect(page.getByText("Controls", { exact: true })).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });

    await touch("touchStart", 100, 300);
    for (let i = 1; i <= 8; i++) {
      await touch("touchMove", 100 + i * 20, 300);
      await page.waitForTimeout(100);
    }
    await touch("touchEnd");
    expect(games()).toBe(1);

    await touch("touchStart", 200, 300);
    await expect.poll(games).toBe(2);
    await touch("touchEnd");
  });
});
