import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LOOKS } from "@/data/catalog";
import { ModelLineup } from "./model-lineup";

const START = Math.floor(LOOKS.length / 2);

function renderLineup() {
  return render(<ModelLineup />);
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

    await userEvent.click(screen.getByRole("button", { name: `See the ${neighbour.name} look` }));
    expect(screen.getByRole("complementary", { name: neighbour.name })).toBeInTheDocument();
  });

  it("opens a lookbook card with the look's note and credit, and sends shoppers to the rails", async () => {
    renderLineup();
    const look = LOOKS[START];
    expect(screen.getByText(look.note)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "See the look" }));

    const panel = screen.getByRole("complementary", { name: look.name });
    expect(within(panel).getByText(look.note)).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: look.photo.credit.photographer })).toHaveAttribute(
      "href",
      look.photo.credit.profileUrl,
    );
    expect(within(panel).getByRole("link", { name: "Browse the rails" })).toHaveAttribute("href", "/shop");
    // A lookbook only: nothing in it is for sale.
    expect(within(panel).queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: /add/i })).not.toBeInTheDocument();
  });

  it("opens with Enter and closes with Escape or the close button", async () => {
    renderLineup();
    stage().focus();
    fireEvent.keyDown(stage(), { key: "Enter" });
    expect(screen.getByRole("complementary")).toBeInTheDocument();

    fireEvent.keyDown(stage(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("complementary")).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "See the look" }));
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
    await userEvent.click(screen.getByRole("button", { name: "See the look" }));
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
