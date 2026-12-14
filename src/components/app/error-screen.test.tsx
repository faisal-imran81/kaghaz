import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorScreen } from "./error-screen";

describe("ErrorScreen", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function setup(error: unknown) {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const retry = vi.fn();
    render(<ErrorScreen error={error} retry={retry} />);
    return retry;
  }

  it("says the data is safe and tries again on request", async () => {
    const retry = setup(new Error("boom"));
    expect(
      screen.getByRole("heading", { level: 1, name: "This page did not load" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your documents and tasks are safe/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("gives the server's reference so a report can be matched to the log", () => {
    setup(Object.assign(new Error("hidden"), { digest: "3141592653" }));
    expect(screen.getByText(/mention this reference: 3141592653/)).toBeInTheDocument();
  });

  it("never shows the error message itself", () => {
    setup(new Error("relation documents does not exist"));
    expect(screen.queryByText(/relation documents/)).not.toBeInTheDocument();
    expect(screen.queryByText(/reference/)).not.toBeInTheDocument();
  });

  it("copes with a thrown value that is not an Error", () => {
    setup("just a string");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
