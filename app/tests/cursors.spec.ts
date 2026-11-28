import { expect, test } from "@playwright/test";

test("the intro builders still draw with cursors but have no name tags", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Replay the build/ }).click();
  const builders = page.locator(".sb-layer:not(.sb-leaving) .sb-cursor");
  await expect(builders.locator("svg")).toHaveCount(6);
  expect((await builders.allTextContents()).filter(Boolean)).toEqual([]);
});

test("all ten unlabeled cursors follow the mouse", async ({ page }) => {
  await page.goto("/");
  const crew = page.locator(".sf-layer.sf-on .sf-cursor");
  await expect(crew.locator("svg")).toHaveCount(10, { timeout: 20000 });
  await page.mouse.move(220, 200);
  await expect.poll(() => crew.evaluateAll(nodes => nodes.filter(node => {
    const { x, y } = node.getBoundingClientRect();
    return Math.hypot(x - 220, y - 200) < 190;
  }).length)).toBe(10);
  expect((await crew.allTextContents()).filter(Boolean)).toEqual([]);
  await page.keyboard.press("Escape");
  const toggle = page.getByRole("button", { name: "Toggle cursor crew" });
  await toggle.click();
  await expect(crew).toHaveCount(0);
  await toggle.click();
  await expect(crew).toHaveCount(10);
});
