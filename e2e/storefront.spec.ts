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

test("the lookbook shows a look's story and sends shoppers to the rails", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: FRONT_LOOK })).toBeVisible();

  await page.getByRole("button", { name: "See the look" }).click();
  const panel = page.getByRole("complementary", { name: FRONT_LOOK });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("A pale fleece hoodie over rib bike shorts.")).toBeVisible();
  await expect(panel.getByRole("radiogroup")).toHaveCount(0);

  await panel.getByRole("link", { name: "Browse the rails" }).click();
  await expect(page).toHaveURL(/\/shop$/);
  await expect(page.getByRole("heading", { level: 2, name: /^Dresses/ })).toBeVisible();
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

test("a product page switches colors and adds the chosen size to a bag that is kept", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/product/everyday-tee");
  await expect(page.getByRole("heading", { level: 1, name: "Everyday Tee" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose a size" })).toBeDisabled();

  await page.getByRole("radiogroup", { name: "Color" }).getByRole("radio", { name: "Sky" }).click();
  await page.getByRole("radiogroup", { name: "Size" }).getByRole("radio", { name: "L", exact: true }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();

  const bag = page.getByRole("dialog", { name: /bag/i });
  await expect(bag.getByText("Sky · L")).toBeVisible();
  await expect(bag.getByText("$32").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByRole("button", { name: "Open bag, 1 item" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("pages fit the screen without sideways scrolling", async ({ page }) => {
  for (const path of ["/", "/shop", "/product/everyday-tee"]) {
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
  await page.getByRole("link", { name: "Everyday Tee, $32" }).click();
  await expect(page).toHaveURL(/\/product\/everyday-tee$/);
  await expect(page.getByRole("img", { name: "Everyday Tee in White, front" })).toBeVisible();
  await page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name: "back" }).click();
  await expect(page.getByRole("img", { name: "Everyday Tee in White, back" })).toBeVisible();
});

test("each rail is sorted into sections that its links slide to", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/shop");
  await page
    .getByRole("navigation", { name: "Rails" })
    .getByRole("link", { name: /^Trousers & skirts/ })
    .click();
  await expect(page).toHaveURL(/#rail-bottoms$/);
  await expect(page.getByRole("heading", { level: 2, name: /^Trousers & skirts/ })).toBeInViewport();

  const rail = page.getByRole("region", { name: "Trousers & skirts", exact: true });
  await expect(rail.getByRole("list", { name: "Jeans" }).getByRole("link")).toHaveCount(2);
  const shorts = rail.getByRole("link", { name: "Ripped Denim Short, $58" });
  await rail
    .getByRole("navigation", { name: "Trousers & skirts sections" })
    .getByRole("button", { name: "Shorts 1" })
    .click();
  await expect(shorts).toBeInViewport();
  await rail.getByRole("button", { name: "Jeans 2" }).click();
  await expect(rail.getByRole("link", { name: "Light Wash Straight Jean, $98" })).toBeInViewport();
  expect(errors).toEqual([]);
});

test("shorts hang higher on the rail than full-length trousers", async ({ page }) => {
  await page.goto("/shop");
  const shorts = await page.getByRole("link", { name: "Ripped Denim Short, $58" }).boundingBox();
  const trousers = await page.getByRole("link", { name: "Bow Hem Trouser, $128" }).boundingBox();
  if (!shorts || !trousers) throw new Error("The bottoms rail is not on the page");
  expect(shorts.height).toBeLessThan(trousers.height * 0.6);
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
