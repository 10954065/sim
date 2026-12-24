import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BagDrawer } from "@/components/bag/bag-drawer";
import { BagProvider } from "@/components/bag/bag-provider";
import { LOOKS } from "@/data/catalog";
import { ModelLineup } from "./model-lineup";

const START = Math.floor(LOOKS.length / 2);

function renderLineup() {
  return render(
    <BagProvider>
      <ModelLineup />
      <BagDrawer />
    </BagProvider>,
  );
}

function stage() {
  return screen.getByRole("group", { name: /lineup of looks/i });
}

describe("ModelLineup", () => {
  it("starts with the middle look at the front", () => {
    renderLineup();
    expect(screen.getByRole("heading", { level: 2, name: LOOKS[START].name })).toBeInTheDocument();
    expect(screen.getByText(`0${START + 1} / 0${LOOKS.length}`)).toBeInTheDocument();
  });

  it("browses with the arrow buttons and the keyboard", async () => {
    renderLineup();
    await userEvent.click(screen.getByRole("button", { name: "Next look" }));
    expect(await screen.findByRole("heading", { level: 2, name: LOOKS[START + 1].name })).toBeInTheDocument();

    fireEvent.keyDown(stage(), { key: "ArrowLeft" });
    expect(await screen.findByRole("heading", { level: 2, name: LOOKS[START].name })).toBeInTheDocument();
    fireEvent.keyDown(stage(), { key: "ArrowLeft" });
    expect(await screen.findByRole("heading", { level: 2, name: LOOKS[START - 1].name })).toBeInTheDocument();
  });

  it("brings a side model forward on click, and opens the look when it is at the front", async () => {
    renderLineup();
    const neighbour = LOOKS[START + 1];
    await userEvent.click(screen.getByRole("button", { name: `Bring the ${neighbour.name} look to the front` }));
    expect(await screen.findByRole("heading", { level: 2, name: neighbour.name })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: `Shop the ${neighbour.name} look` }));
    expect(screen.getByRole("complementary", { name: neighbour.name })).toBeInTheDocument();
  });

  it("opens the look panel and adds the whole look once every size is chosen", async () => {
    renderLineup();
    await userEvent.click(screen.getByRole("button", { name: "Shop this look" }));
    const panel = screen.getByRole("complementary", { name: LOOKS[START].name });
    const addLook = within(panel).getByRole("button", { name: "Choose a size for each piece" });
    expect(addLook).toBeDisabled();

    for (const group of within(panel).getAllByRole("radiogroup")) {
      await userEvent.click(within(group).getAllByRole("radio")[1]);
    }
    await userEvent.click(within(panel).getByRole("button", { name: "Add the whole look" }));

    const drawer = screen.getByRole("dialog", { name: /bag/i });
    expect(within(drawer).getAllByRole("listitem")).toHaveLength(LOOKS[START].pieces.length);
  });

  it("adds a single piece from the look panel", async () => {
    renderLineup();
    await userEvent.click(screen.getByRole("button", { name: "Shop this look" }));
    const panel = screen.getByRole("complementary", { name: LOOKS[START].name });
    const [firstGroup] = within(panel).getAllByRole("radiogroup");
    await userEvent.click(within(firstGroup).getAllByRole("radio")[0]);
    const [addFirst] = within(panel).getAllByRole("button", { name: /^Add .* to bag$/ });
    await userEvent.click(addFirst);
    expect(within(screen.getByRole("dialog", { name: /bag/i })).getAllByRole("listitem")).toHaveLength(1);
  });

  it("opens with Enter and closes with Escape or the close button", async () => {
    renderLineup();
    stage().focus();
    fireEvent.keyDown(stage(), { key: "Enter" });
    expect(screen.getByRole("complementary")).toBeInTheDocument();

    fireEvent.keyDown(stage(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("complementary")).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "Shop this look" }));
    await userEvent.click(screen.getByRole("button", { name: "Close look" }));
    await waitFor(() => expect(screen.queryByRole("complementary")).not.toBeInTheDocument());
  });

  it("opens the look named in the URL hash", async () => {
    window.history.replaceState(null, "", `/#${LOOKS[1].id}`);
    renderLineup();
    expect(await screen.findByRole("complementary", { name: LOOKS[1].name })).toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });

  it("switches to the next look with the arrow keys while a look is open", async () => {
    renderLineup();
    await userEvent.click(screen.getByRole("button", { name: "Shop this look" }));
    fireEvent.keyDown(stage(), { key: "ArrowRight" });
    expect(await screen.findByRole("complementary", { name: LOOKS[START + 1].name })).toBeInTheDocument();
  });

  it("clears the look from the URL when it is closed", async () => {
    window.history.replaceState(null, "", `/#${LOOKS[2].id}`);
    renderLineup();
    await screen.findByRole("complementary", { name: LOOKS[2].name });
    await userEvent.click(screen.getByRole("button", { name: "Close look" }));
    expect(window.location.hash).toBe("");
  });
});
