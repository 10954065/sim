import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { SizeOption } from "@/data/catalog";
import { SizePicker } from "./size-picker";

const SIZES: readonly SizeOption[] = [
  { label: "S", fit: "Chest 52 cm" },
  { label: "M", fit: "Chest 55 cm" },
  { label: "L", fit: "Chest 58 cm" },
];

function Controlled({ initial = null }: { initial?: string | null }) {
  const [value, setValue] = useState<string | null>(initial);
  return <SizePicker sizes={SIZES} value={value} onChange={setValue} label="Size" />;
}

describe("SizePicker", () => {
  it("renders every size as an unchecked radio and asks for a choice", () => {
    render(<Controlled />);
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    for (const radio of radios) expect(radio).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("Pick a size to see its measurements.")).toBeInTheDocument();
  });

  it("selects a size on click and shows its measurements", async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByRole("radio", { name: "M" }));
    expect(screen.getByRole("radio", { name: "M" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Chest 55 cm")).toBeInTheDocument();
  });

  it("moves the selection with the arrow keys and wraps around", async () => {
    render(<Controlled initial="L" />);
    screen.getByRole("radio", { name: "L" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "S" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "S" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "L" })).toHaveAttribute("aria-checked", "true");
  });

  it("ignores keys that are not arrows", async () => {
    const onChange = vi.fn();
    render(<SizePicker sizes={SIZES} value="M" onChange={onChange} label="Size" />);
    screen.getByRole("radio", { name: "M" }).focus();
    await userEvent.keyboard("a");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("hides the measurements line in compact mode", () => {
    render(<SizePicker sizes={SIZES} value="M" onChange={() => {}} label="Size" isCompact />);
    expect(screen.queryByText("Chest 55 cm")).not.toBeInTheDocument();
  });
});
