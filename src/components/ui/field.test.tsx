import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field } from "./field";
import { Input } from "./input";
import { Textarea } from "./textarea";

describe("Field", () => {
  it("links the label to its input", () => {
    render(
      <Field label="Amount due" required>
        <Input />
      </Field>,
    );
    expect(screen.getByLabelText("Amount due")).toBeRequired();
  });

  it("marks fields that are not required as optional", () => {
    render(
      <Field label="Notes">
        <Textarea />
      </Field>,
    );
    expect(screen.getByLabelText("Notes (optional)")).not.toBeRequired();
  });

  it("reads the hint and the error with the input", () => {
    render(
      <Field label="Amount due" hint="In rupees" error="Use digits only">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText("Amount due (optional)");
    expect(input).toHaveAccessibleDescription("In rupees Use digits only");
    expect(input).toBeInvalid();
  });

  it("keeps the caller's own description alongside the field's", () => {
    render(
      <>
        <p id="extra">From the bill</p>
        <Field label="Reference" hint="14 digits">
          <Input aria-describedby="extra" />
        </Field>
      </>,
    );
    expect(screen.getByLabelText("Reference (optional)")).toHaveAccessibleDescription(
      "From the bill 14 digits",
    );
  });

  it("announces an error that appears later", () => {
    const { rerender } = render(
      <Field label="Amount">
        <Input />
      </Field>,
    );
    const liveRegion = document.querySelector("[aria-live='polite']");
    expect(liveRegion).toBeInTheDocument();
    expect(liveRegion).toBeEmptyDOMElement();

    rerender(
      <Field label="Amount" error="Use digits only">
        <Input />
      </Field>,
    );
    expect(liveRegion).toHaveTextContent("Use digits only");
  });
});
