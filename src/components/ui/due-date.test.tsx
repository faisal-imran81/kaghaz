import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DueDate } from "./due-date";

describe("DueDate", () => {
  it("prints the date with a machine-readable value", () => {
    render(<DueDate date="2026-12-24" />);
    const time = screen.getByText("24 December 2026");
    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("datetime", "2026-12-24");
  });

  it("has a short form", () => {
    render(<DueDate date="2026-12-24" format="short" />);
    expect(screen.getByText("24 Dec")).toBeInTheDocument();
  });

  it("says so instead of crashing when the date cannot be read", () => {
    render(<DueDate date="24/13/2026" />);
    expect(screen.getByText("Date not readable")).toBeInTheDocument();
  });
});
