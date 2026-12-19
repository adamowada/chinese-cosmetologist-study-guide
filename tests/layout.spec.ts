import { test, expect } from "@playwright/test";

for (const width of [320, 390, 768, 1440]) {
  test(`home and question fit at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator("main")).not.toHaveAttribute("inert");
    await expect(page.locator(".category")).toHaveCount(13);
    await page.screenshot({ path: info.outputPath("home.png"), fullPage: true });
    await page.getByRole("button", { name: "开始考试" }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.screenshot({ path: info.outputPath("paper.png"), fullPage: true });
    expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(width);
  });
}
