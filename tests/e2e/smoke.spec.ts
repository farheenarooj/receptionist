import { expect, test } from "@playwright/test";

test("public page renders with chat panel on desktop and launcher on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("AI assistant", { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByRole("button", { name: "Chat" })).toBeVisible();
});
