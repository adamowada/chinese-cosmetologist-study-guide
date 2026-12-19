import { test, expect } from "@playwright/test";
import { byId, categories, forms } from "../lib/bank";

for (const [width, height] of [[320,568],[390,844],[844,390],[768,1024],[1024,768],[1366,768],[1440,900]]) {
  test.describe(`${width}px`, () => {
    const touch = width <= 1024;
    test.use({viewport:{width,height}, isMobile: touch, hasTouch: touch});
    test("home, setup, paper and review fit", async ({ page }, info) => {
      const button = (name:string) => page.getByRole("button",{name,exact:true});
      const click = (name:string) => touch ? button(name).tap() : button(name).click();
      const snap = async (name:string) => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await page.screenshot({path:info.outputPath(name+".png")});
      };
      const errors: string[] = [];
      page.on("pageerror", err => errors.push(err.message));
      await page.goto("/");
      await expect(page.locator("main")).not.toHaveAttribute("inert");
      await expect(page.locator(".navigation button")).toHaveCount(4);
      await expect(page.locator(".category strong")).toHaveText(categories.map(c=>c.title));
      await expect(page.locator("body")).not.toContainText(/試測題|原題庫|專項練習/);
      await snap("home");
      await click("自訂練習");
      await expect(button("開始練習")).toBeInViewport({ratio:1});
      await snap("setup");
      await page.getByRole("button",{name:/分類.*全部分類/}).click();
      await expect(page.locator(".section-options span")).toHaveText(categories.map(c=>c.title));
      await expect(button("完成")).toBeInViewport({ratio:1});
      await snap("categories");
      await click("完成");
      await click("關閉");
      await click("開始模擬考");
      await expect(page.getByRole("combobox")).toHaveValue("A");
      await snap("exam");
      await click("開始考試");
      await expect(page.getByRole("timer")).toBeVisible();
      await expect(page.locator(".grid-panel")).toHaveCount(width>=960 ? 1 : 0);
      await expect(page.locator(".question .tag")).toHaveCount(0);
      await expect(button("下一題")).toBeInViewport({ratio:1});
      await expect(page.getByRole("radio").last()).toBeInViewport({ratio:1});
      const last = await page.getByRole("radio").last().boundingBox();
      const next = await button("下一題").boundingBox();
      expect(last!.y + last!.height).toBeLessThanOrEqual(next!.y);
      await snap("paper");
      const first = byId.get(forms[0].questionIds[0])!;
      await page.getByRole("radio").nth(first.answer % first.options.length).click();
      await click("標記");
      await click("下一題");
      await click("交卷");
      await click("確認提交");
      await expect(button("重練錯題")).toBeInViewport({ratio:1});
      await expect(page.locator(".review-item")).toHaveCount(1);
      await expect(page.locator(".analysis")).not.toHaveAttribute("open","");
      await snap("result");
      await click("返回首頁");
      await click("開始模擬考");
      await expect(page.getByRole("combobox")).toHaveValue("B");
      expect(errors).toEqual([]);
    });
  });
}

test("tablet rotation keeps the visible answer grid on the current question", async ({page})=>{
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  await page.setViewportSize({width:768,height:1024});
  await page.goto("/");
  await button("開始模擬考").click();
  await button("開始考試").click();
  await button("答題卡").click();
  await button("第 107 題，未答").click();
  await page.getByRole("radio").first().click();
  await button("答題卡").click();
  await page.setViewportSize({width:1024,height:768});
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".numbers")).toHaveCount(1);
  await expect(button("第 107 題，已答")).toBeInViewport();
  await button("下一題").click();
  await page.setViewportSize({width:768,height:1024});
  await button("答題卡").click();
  await expect(button("第 108 題，未答")).toHaveAttribute("aria-current","step");
  await expect(button("第 107 題，已答")).toBeInViewport();
});
