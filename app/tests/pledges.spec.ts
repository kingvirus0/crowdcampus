import { expect, test } from "@playwright/test";

const project = "/projects/solar-irrigation-futminna";
test.use({ reducedMotion: "reduce" });

test("demo pledges survive refresh, stay with their project and can be withdrawn", async ({ page }) => {
  await page.goto(project);
  const section = page.getByRole("region", { name: "Offer resources" });
  const picker = section.getByRole("combobox", { name: "Resource to pledge" });
  const save = section.getByRole("button", { name: "Save pledge" });
  const pledges = section.getByRole("list", { name: "Your saved pledges" });
  const funding = page.locator("aside");
  const before = await funding.innerText();
  const writes: string[] = [];
  page.on("request", request => {
    if (!["GET", "HEAD"].includes(request.method())) writes.push(request.url());
  });
  await expect(section).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(section.getByRole("textbox")).toHaveCount(0);

  await picker.selectOption({ label: "$50 in API credits" });
  await save.click();
  await expect(pledges).toContainText("$50 in API credits");
  expect(await funding.innerText()).toBe(before);
  await page.reload();
  await expect(pledges).toContainText("$50 in API credits");

  await page.goto("/projects/yoruba-asr-unilag");
  await expect(picker).toBeEnabled();
  await expect(pledges.getByRole("listitem")).toHaveCount(0);
  await picker.selectOption({ label: "Software subscription (1 month)" });
  await save.click();
  await expect(pledges).toContainText("Software subscription (1 month)");

  await page.goto(project);
  await expect(pledges.getByRole("listitem")).toHaveCount(1);
  await pledges.getByRole("button", { name: "Remove $50 in API credits" }).click();
  await page.reload();
  await expect(picker).toBeEnabled();
  await expect(pledges.getByRole("listitem")).toHaveCount(0);
  await page.goto("/projects/yoruba-asr-unilag");
  await expect(pledges).toContainText("Software subscription (1 month)");
  expect(writes).toEqual([]);
});

test("the mobile form does not claim to save a pledge when storage is blocked", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Storage unavailable", "SecurityError"); };
  });
  await page.goto(project);
  const section = page.getByRole("region", { name: "Offer resources" });
  await expect(section).toBeVisible();
  await section.getByRole("combobox").selectOption({ label: "Software subscription (1 month)" });
  await section.getByRole("button", { name: "Save pledge" }).click();
  await expect(section.getByRole("status")).toContainText(/not saved/i);
  await expect(section.getByRole("listitem")).toHaveCount(0);
});

test("two tabs can pledge different resources to the same project without losing either", async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([page.goto(project), other.goto(project)]);
  await page.getByRole("combobox").selectOption({ label: "$25 in API credits" });
  await other.getByRole("combobox").selectOption({ label: "Software subscription (3 months)" });
  await page.getByRole("button", { name: "Save pledge" }).click();
  await other.getByRole("button", { name: "Save pledge" }).click();
  await page.reload();
  const list = page.getByRole("list", { name: "Your saved pledges" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await other.getByRole("button", { name: "Remove Software subscription (3 months)" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("$25 in API credits");
});

test("an unreadable pledge store is not shown as an editable empty list", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException("Storage unavailable", "SecurityError"); };
  });
  await page.goto(project);
  const section = page.getByRole("region", { name: "Offer resources" });
  await expect(section.getByRole("status")).toContainText(/could not load/i);
  await expect(section.getByRole("combobox")).toBeDisabled();
});

test("previously saved subscription terms remain visible and removable after the rename", async ({ page }) => {
  await page.goto(project);
  await page.evaluate(() => {
    const prefix = "crowdcampus:pledges:v1:solar-irrigation-futminna:";
    for (const id of ["provider-1", "provider-3", "credits-25"]) localStorage.setItem(prefix + id, "1");
  });
  await page.reload();
  const list = page.getByRole("list", { name: "Your saved pledges" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await list.getByRole("button", { name: "Remove Software subscription (1 month)" }).click();
  await page.reload();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list).toContainText("Software subscription (3 months)");
  await expect(list).toContainText("$25 in API credits");
});
