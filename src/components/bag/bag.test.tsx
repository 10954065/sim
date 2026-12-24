import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BAG_STORAGE_KEY } from "@/lib/bag-store";
import { BagButton } from "./bag-button";
import { BagDrawer } from "./bag-drawer";
import { BagProvider, isKnownItem, useBag } from "./bag-provider";

const blazer = { productSlug: "linen-blazer", colorwayId: "navy", size: "M" };
const tee = { productSlug: "everyday-tee", colorwayId: "sky", size: "L" };

function AddButton() {
  const { add } = useBag();
  return (
    <button type="button" onClick={() => add([blazer, tee])}>
      Add test items
    </button>
  );
}

function renderBag() {
  return render(
    <BagProvider>
      <BagButton />
      <AddButton />
      <BagDrawer />
    </BagProvider>,
  );
}

describe("bag", () => {
  it("adds items, opens the drawer and totals them", async () => {
    renderBag();
    await userEvent.click(screen.getByRole("button", { name: "Add test items" }));

    const drawer = screen.getByRole("dialog", { name: /bag/i });
    expect(within(drawer).getByText("Linen Blazer")).toBeInTheDocument();
    expect(within(drawer).getByText("Navy · M")).toBeInTheDocument();
    expect(within(drawer).getByText("$230")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open bag, 2 items" })).toBeInTheDocument();
  });

  it("changes quantities and removes lines", async () => {
    renderBag();
    await userEvent.click(screen.getByRole("button", { name: "Add test items" }));
    const drawer = screen.getByRole("dialog", { name: /bag/i });

    await userEvent.click(within(drawer).getByRole("button", { name: "Add one Linen Blazer" }));
    expect(within(drawer).getByText("$428")).toBeInTheDocument();

    await userEvent.click(within(drawer).getByRole("button", { name: "Remove one Linen Blazer" }));
    await userEvent.click(within(drawer).getAllByRole("button", { name: "Remove" })[0]);
    expect(within(drawer).queryByText("Linen Blazer")).not.toBeInTheDocument();
    // The tee's line price and the subtotal are now the same.
    expect(within(drawer).getAllByText("$32")).toHaveLength(2);
  });

  it("saves the bag and restores it on the next visit", async () => {
    const first = renderBag();
    await userEvent.click(screen.getByRole("button", { name: "Add test items" }));
    expect(JSON.parse(window.localStorage.getItem(BAG_STORAGE_KEY) ?? "[]")).toHaveLength(2);
    first.unmount();

    renderBag();
    expect(screen.getByRole("button", { name: "Open bag, 2 items" })).toBeInTheDocument();
  });

  it("closes with Escape and shows the empty state when there is nothing in it", async () => {
    render(
      <BagProvider>
        <BagButton />
        <BagDrawer />
      </BagProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open bag, 0 items" }));
    expect(screen.getByText("Your bag is empty.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Checkout opens soon" })).toBeDisabled();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps keyboard focus inside the open drawer", async () => {
    render(
      <BagProvider>
        <BagButton />
        <BagDrawer />
      </BagProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open bag, 0 items" }));
    const close = screen.getByRole("button", { name: "Close bag" });
    const browse = screen.getByRole("link", { name: "Browse the lineup" });
    expect(close).toHaveFocus();

    await userEvent.tab();
    expect(browse).toHaveFocus();
    await userEvent.tab();
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(browse).toHaveFocus();
  });

  it("rejects items the catalog does not have", () => {
    expect(isKnownItem(blazer)).toBe(true);
    expect(isKnownItem({ ...blazer, size: "XXL" })).toBe(false);
    expect(isKnownItem({ ...blazer, colorwayId: "plaid" })).toBe(false);
    expect(isKnownItem({ ...blazer, productSlug: "gone" })).toBe(false);
  });

  it("refuses to work outside the provider", () => {
    function Orphan() {
      useBag();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(/BagProvider/);
  });

  it("keeps focus inside the drawer after a line is removed", async () => {
    renderBag();
    await userEvent.click(screen.getByRole("button", { name: "Add test items" }));
    const drawer = screen.getByRole("dialog", { name: /bag/i });
    await userEvent.click(within(drawer).getAllByRole("button", { name: "Remove" })[0]);
    expect(drawer).toContainElement(document.activeElement as HTMLElement);
  });
});
