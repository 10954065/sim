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
      />
      <BagDrawer />
    </BagProvider>,
  );
}

describe("ProductView", () => {
  it("says which rail and section the piece hangs in, linking back to the rail", () => {
    renderProduct("light-wash-jean");
    const rail = screen.getByRole("link", { name: "Trousers & skirts" });
    expect(rail).toHaveAttribute("href", "/shop#rail-bottoms");
    expect(rail.parentElement).toHaveTextContent(/Trousers & skirts\s*\/\s*Jeans/);
  });

  it("asks for a size before adding to the bag", async () => {
    renderProduct("everyday-tee");
    const add = screen.getByRole("button", { name: "Choose a size" });
    expect(add).toBeDisabled();

    await userEvent.click(screen.getByRole("radio", { name: "M" }));
    expect(screen.getByRole("button", { name: "Add to bag" })).toBeEnabled();
  });

  it("shows the garment on its own and recolors it for each colorway", async () => {
    renderProduct("everyday-tee");
    expect(screen.getByRole("img", { name: "Everyday Tee in White, front" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Sky" }));
    expect(await screen.findByRole("img", { name: "Everyday Tee in Sky, front" })).toBeInTheDocument();
    expect(screen.getAllByTestId("garment-tint")[0]).toHaveStyle({ backgroundColor: "#a9c2dc" });
  });

  it("switches colors and adds the chosen color and size", async () => {
    renderProduct("everyday-tee");
    await userEvent.click(screen.getByRole("radio", { name: "Sage" }));
    expect(screen.getByText("Sage", { selector: "span" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "XL" }));
    await userEvent.click(screen.getByRole("button", { name: "Add to bag" }));

    const drawer = screen.getByRole("dialog", { name: /bag/i });
    expect(within(drawer).getByText("Sage · XL")).toBeInTheDocument();
  });

  it("links to its neighbours", () => {
    renderProduct("everyday-tee");
    expect(screen.getByRole("link", { name: "Next piece: Next Piece" })).toHaveAttribute("href", "/product/next-piece");
    expect(screen.getByRole("link", { name: "Previous piece: Previous Piece" })).toHaveAttribute(
      "href",
      "/product/previous-piece",
    );
  });

  it("turns the garment around to show its back", async () => {
    renderProduct("everyday-tee");
    await userEvent.click(screen.getByRole("radio", { name: "back" }));
    expect(await screen.findByRole("img", { name: "Everyday Tee in White, back" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "front" }));
    expect(await screen.findByRole("img", { name: "Everyday Tee in White, front" })).toBeInTheDocument();
  });

  it("offers no turn for pieces photographed from the front only", () => {
    renderProduct("ripped-denim-short");
    expect(screen.queryByRole("radiogroup", { name: "View" })).not.toBeInTheDocument();
    expect(screen.getByText("Drag to swing it on the hanger")).toBeInTheDocument();
  });

  it("hides the color dots for single-color products", () => {
    renderProduct("boxy-black-tee");
    expect(screen.queryByRole("radiogroup", { name: "Color" })).not.toBeInTheDocument();
  });
});
