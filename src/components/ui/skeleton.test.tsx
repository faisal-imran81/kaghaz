import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Loading, Skeleton } from "./skeleton";

describe("Loading", () => {
  it("tells screen readers what is loading, once", () => {
    render(
      <Loading label="Loading your tasks">
        <Skeleton />
        <Skeleton />
      </Loading>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading your tasks");
  });

  it("hides the placeholder bars from screen readers", () => {
    const { container } = render(
      <Loading label="Loading your tasks">
        <Skeleton className="h-4" />
      </Loading>,
    );
    const bar = container.querySelector(".h-4");
    expect(bar?.closest("[aria-hidden='true']")).not.toBeNull();
  });
});
