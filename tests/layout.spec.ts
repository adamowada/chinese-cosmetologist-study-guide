import { test, expect } from "@playwright/test";

for (const width of [320, 390, 768, 1440]) {
  test(`home and question fit at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator("main")).not.toHaveAttribute("inert");
    await expect(page.locator(".category")).toHaveCount(8);
    await page.screenshot({ path: info.outputPath("home.png"), fullPage: true });
    await page.getByRole("button", { name: "自定義練習" }).click();
    await expect(page.getByRole("button", { name: "開始練習" })).toBeInViewport();
    await page.screenshot({ path: info.outputPath("setup.png") });
    await page.getByRole("button", { name: /題目範圍/ }).click();
    await expect(page.getByRole("button", { name: "完成" })).toBeInViewport();
    await page.screenshot({ path: info.outputPath("categories.png") });
    await page.getByRole("button", { name: "完成" }).click();
    await page.getByRole("button", { name: "關閉" }).click();
    await page.getByRole("button", { name: "開始模擬考" }).click();
    await page.getByRole("button", { name: "開始作答 · A 卷" }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.screenshot({ path: info.outputPath("paper.png"), fullPage: true });
    expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(width);
  });
}
