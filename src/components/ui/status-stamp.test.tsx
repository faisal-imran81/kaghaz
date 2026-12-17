import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusStamp, type Status } from "./status-stamp";

describe("StatusStamp", () => {
  it.each<[Status, string]>([
    ["verified", "Found on page"],
    ["review", "Check this"],
    ["unknown", "Not found"],
    ["overdue", "Overdue"],
    ["wrong", "Looks wrong"],
  ])("labels %s in words, not only colour", (status, label) => {
    render(<StatusStamp status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("hides its icon from screen readers", () => {
    const { container } = render(<StatusStamp status="verified" />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("accepts its own wording", () => {
    render(<StatusStamp status="unknown">Not on the page</StatusStamp>);
    expect(screen.getByText("Not on the page")).toBeInTheDocument();
  });
});
