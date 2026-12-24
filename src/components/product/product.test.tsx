import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BagDrawer } from "@/components/bag/bag-drawer";
import { BagProvider } from "@/components/bag/bag-provider";
import { PRODUCTS } from "@/data/catalog";
import { getProduct } from "@/lib/catalog";
import { ProductView } from "./product-view";

function renderProduct(slug: string) {
  const product = getProduct(slug)!;
  return render(
    <BagProvider>
      <ProductView
        product={product}
        position={{ position: 1, total: PRODUCTS.length }}
        previous={{ slug: "previous-piece", name: "Previous Piece" }}
        next={{ slug: "next-piece", name: "Next Piece" }}
        looks={[{ id: "look-01", name: "All Black" }]}
      />
      <BagDrawer />
    </BagProvider>,
  );
}

describe("ProductView", () => {
  it("asks for a size before adding to the bag", async () => {
    renderProduct("heavy-tee");
    const add = screen.getByRole("button", { name: "Choose a size" });
    expect(add).toBeDisabled();

    await userEvent.click(screen.getByRole("radio", { name: "M" }));
    expect(screen.getByRole("button", { name: "Add to bag" })).toBeEnabled();
  });

  it("shows the garment on its own and recolors it for each colorway", async () => {
    renderProduct("heavy-tee");
    expect(screen.getByRole("img", { name: "Heavyweight Tee in Black" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Olive" }));
    expect(screen.getByRole("img", { name: "Heavyweight Tee in Olive" })).toBeInTheDocument();
    expect(screen.getAllByTestId("garment-tint")[0]).toHaveStyle({ backgroundColor: "#5d5a3c" });
  });

  it("switches colors and adds the chosen color and size", async () => {
    renderProduct("heavy-tee");
    await userEvent.click(screen.getByRole("radio", { name: "Navy" }));
    expect(screen.getByText("Navy", { selector: "span" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "XL" }));
    await userEvent.click(screen.getByRole("button", { name: "Add to bag" }));

    const drawer = screen.getByRole("dialog", { name: /bag/i });
    expect(within(drawer).getByText("Navy · XL")).toBeInTheDocument();
  });

  it("links to its neighbours and to the looks it appears in", () => {
    renderProduct("heavy-tee");
    expect(screen.getByRole("link", { name: "Next piece: Next Piece" })).toHaveAttribute("href", "/product/next-piece");
    expect(screen.getByRole("link", { name: "All Black" })).toHaveAttribute("href", "/#look-01");
  });

  it("hides the color dots for single-color products", () => {
    renderProduct("fleece-hoodie");
    expect(screen.queryByRole("radiogroup", { name: "Color" })).not.toBeInTheDocument();
  });
});
