import { expect, test, type Page } from "@playwright/test";

const FRONT_LOOK = "Cloud";

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("browse the lineup, open a look and add it to the bag", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: FRONT_LOOK })).toBeVisible();

  await page.getByRole("button", { name: "Shop this look" }).click();
  const panel = page.getByRole("complementary", { name: FRONT_LOOK });
  await expect(panel).toBeVisible();
  await panel.getByRole("radiogroup", { name: "Fleece Hoodie size" }).getByRole("radio", { name: "M" }).click();
  await panel
    .getByRole("radiogroup", { name: "Rib Bike Short size" })
    .getByRole("radio", { name: "S", exact: true })
    .click();
  await panel.getByRole("button", { name: "Add the whole look" }).click();

  const bag = page.getByRole("dialog", { name: /bag/i });
  await expect(bag.getByText("Fleece Hoodie")).toBeVisible();
  await expect(bag.getByText("$122")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open bag, 2 items" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "Open bag, 2 items" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("dragging the lineup brings another model to the front", async ({ page }) => {
  await page.goto("/");
  const stage = page.getByRole("group", { name: /lineup of looks/i });
  const box = await stage.boundingBox();
  if (!box) throw new Error("The lineup stage is not on screen");

  const y = box.y + box.height * 0.3;
  await page.mouse.move(box.x + box.width * 0.65, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.45, y, { steps: 15 });
  await page.mouse.up();

  await expect(page.getByText(/^0[5-7] \/ 07$/)).toBeVisible();
});

test("a product page switches colors and adds the chosen size", async ({ page }) => {
  await page.goto("/product/heavy-tee");
  await expect(page.getByRole("heading", { level: 1, name: "Heavyweight Tee" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose a size" })).toBeDisabled();

  await page.getByRole("radiogroup", { name: "Color" }).getByRole("radio", { name: "Navy" }).click();
  await page.getByRole("radiogroup", { name: "Size" }).getByRole("radio", { name: "L", exact: true }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();

  await expect(page.getByRole("dialog", { name: /bag/i }).getByText("Navy · L")).toBeVisible();
});

test("pages fit the screen without sideways scrolling", async ({ page }) => {
  for (const path of ["/", "/shop", "/product/heavy-tee"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("an unknown product shows the not-found page", async ({ page }) => {
  await page.goto("/product/does-not-exist");
  await expect(page.getByRole("heading", { level: 1, name: "Nobody's standing here." })).toBeVisible();
});

test("picking a garment off the rail opens it on its hanger", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("link", { name: "Fleece Hoodie, $88" }).click();
  await expect(page).toHaveURL(/\/product\/fleece-hoodie$/);
  await expect(page.getByRole("img", { name: "Fleece Hoodie in Cloud, front" })).toBeVisible();
  await page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name: "back" }).click();
  await expect(page.getByRole("img", { name: "Fleece Hoodie in Cloud, back" })).toBeVisible();
});

test("dresses hang on their own rail and recolor on their own hanger", async ({ page }) => {
  await page.goto("/shop");
  await expect(page.getByRole("heading", { level: 2, name: /^Dresses/ })).toBeVisible();
  await page.getByRole("link", { name: "Crimson Day Dress, $148" }).click();
  await expect(page).toHaveURL(/\/product\/crimson-day-dress$/);
  await expect(page.getByText("Dresses", { exact: true })).toBeVisible();
  await page.getByRole("radiogroup", { name: "Color" }).getByRole("radio", { name: "Emerald" }).click();
  await expect(page.getByRole("img", { name: "Crimson Day Dress in Emerald, front" })).toBeVisible();
});
