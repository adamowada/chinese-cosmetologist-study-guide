import { test, expect, type Page } from "@playwright/test";
import { byId, sections, questions } from "../lib/bank";
import { STORAGE_KEY, type Progress } from "../lib/quiz";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function saved(page: Page): Promise<Progress> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY);
}

test("exam keeps choices hidden, restores navigation and grades a manual submission", async ({ page }) => {
  await page.goto("/");
  await button(page, "分類練習").click();
  await button(page, "開始考試").click();
  await expect(page.getByRole("timer")).toBeVisible();
  const paper = (await saved(page)).active!;
  expect(new Set(paper.ids).size).toBe(110);
  const first = byId.get(paper.ids[0])!;
  const second = byId.get(paper.ids[1])!;
  await expect(page.locator(".option [lang]")).toHaveText(first.options);
  await expect(button(page, "上一題")).toBeDisabled();
  await page.locator(".option").nth(first.answer - 1).click();
  await button(page, "標記複查").click();
  await button(page, "下一題").click();
  await page.locator(".option").nth(second.answer % second.options.length).click();
  await expect(page.locator(".incorrect,.correct,.feedback")).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  await page.reload();
  await expect(page.locator(".question h2")).toHaveText(second.question);
  expect((await saved(page)).active!.deadline).toBe(paper.deadline);
  await button(page, "上一題").click();
  await expect(button(page, "已標記")).toBeVisible();
  await expect(page.locator(".option[aria-checked=true] [lang]")).toHaveText(first.options[first.answer - 1]);
  await button(page, "第 110 題，未答").click();
  await expect(page.locator(".question h2")).toHaveText(byId.get(paper.ids[109])!.question);
  await button(page, "交卷").last().click();
  await expect(page.getByRole("dialog")).toContainText("108 題未作答");
  await button(page, "確認提交").click();
  await expect(page.locator(".summary")).toContainText("答對 1 題　答錯 1 題　未答 108 題");
  await button(page, "答錯").click();
  await expect(page.locator(".review-item")).toHaveCount(1);
  await expect(page.locator(".review-item .text-good")).toContainText(second.options[second.answer - 1]);
  await button(page, "標記").click();
  await expect(page.locator(".review-item h3")).toHaveText(first.question);
  await button(page, "未答").click();
  await expect(button(page, "練習未答題")).toBeVisible();
  await button(page, "答錯").click();
  await button(page, "重練錯題").click();
  await expect(page.getByRole("timer")).toHaveCount(0);
  expect((await saved(page)).active!.ids).toEqual([second.id]);
});

test("deadline triggers automatic submission even inside the confirmation dialog", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await button(page, "分類練習").click();
  await button(page, "開始考試").click();
  await page.locator(".option").first().click();
  await button(page, "交卷").click();
  await page.clock.fastForward(90 * 60_000);
  await expect(page.locator(".summary")).toContainText("時間到，已自動交卷");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const data = await saved(page);
  expect(data.active).toBeNull();
  expect(data.history).toHaveLength(1);
  expect(Object.keys(data.history[0].answers)).toHaveLength(1);
});

test("mobile exit, resume and grid stay on the same question", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await button(page, "分類練習").click();
  await button(page, "開始考試").click();
  await button(page, "答題卡").click();
  await button(page, "第 109 題，未答").click();
  await page.locator(".option").first().click();
  const data = await saved(page);
  await button(page, "退出").click();
  await button(page, "確認退出").click();
  await button(page, "分類練習").click();
  await button(page, "重新考試").click();
  await button(page, "取消").click();
  await button(page, "繼續考試").click();
  expect((await saved(page)).active).toEqual(data.active);
  await button(page, "答題卡").click();
  await expect(button(page, "第 109 題，已答")).toBeInViewport();
});

test("expired local progress is submitted once upon reopening", async ({ page }) => {
  await page.goto("/");
  await button(page, "分類練習").click();
  await button(page, "開始考試").click();
  await expect(page.getByRole("timer")).toBeVisible();
  const data = await saved(page);
  await page.clock.setFixedTime(data.active!.deadline! + 1000);
  await page.reload();
  await expect(page.locator(".summary")).toContainText("時間到，已自動交卷");
  await page.reload();
  await button(page, "練習記錄").click();
  await expect(page.locator(".history-item")).toHaveCount(1);
});

test("mobile category grid, note, wrong book, retry and history", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const q = questions.find((item) => item.note && !item.id.endsWith(".1"))!;
  const section = sections.find((s) => s.id === q.section)!;
  const n = section.ids.indexOf(q.id) + 1;
  await button(page, "分類練習").click();
  await page.locator(".category").filter({ hasText: section.title }).click();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await button(page, "答題卡").click();
  await page.getByRole("dialog").getByRole("button", { name: `第 ${n} 題，未答`, exact: true }).click();
  await page.locator(".option").nth(q.answer % q.options.length).click();
  await expect(page.locator(".feedback")).toContainText(q.note!);
  await button(page, "結束練習").first().click();
  await button(page, "確認提交").click();
  await expect(page.locator(".review-item").nth(n - 1)).toContainText(q.note!);
  await button(page, "錯題本").click();
  await expect(page.locator(".review-item")).toHaveCount(1);
  await button(page, "重練錯題").click();
  await page.locator(".option").nth(q.answer - 1).click();
  await button(page, "結束練習").last().click();
  await button(page, "確認提交").click();
  await expect(page.locator(".summary")).toContainText("100 分");
  await page.reload();
  await button(page, "錯題本").click();
  await expect(page.locator(".empty")).toContainText("暫無錯題");
  await button(page, "練習記錄").click();
  await expect(page.locator(".history-item")).toHaveCount(2);
  await page.locator(".history-item").last().click();
  await button(page, "答錯").click();
  await expect(page.locator(".review-item h3")).toHaveText(q.question);
});
