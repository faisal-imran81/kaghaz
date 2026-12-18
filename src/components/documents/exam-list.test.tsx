import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { clockTime, ExamList } from "./exam-list";

const paper = (subject: string, date: string, startTime: string | null = null) => ({
  subject,
  date,
  startTime,
  page: 1,
  line: 1,
  quote: "",
});

describe("clockTime", () => {
  it("writes a 24-hour time the way people say it", () => {
    expect(clockTime("09:00")).toBe("9:00 AM");
    expect(clockTime("14:30")).toBe("2:30 PM");
    expect(clockTime("00:15")).toBe("12:15 AM");
    expect(clockTime("12:00")).toBe("12:00 PM");
  });
});

describe("ExamList", () => {
  it("lists each paper with its day, time and how far off it is", () => {
    render(
      <ExamList
        confirmed
        today={new Date("2027-01-11T10:00:00+05:00")}
        exams={[
          paper("CS-201 Data Structures", "2027-01-12", "09:00"),
          paper("ENG-205 Writing", "2027-01-16"),
          paper("PHY-101", "2027-01-10"),
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("CS-201 Data Structures");
    expect(items[0]).toHaveTextContent("Starts 9:00 AM");
    expect(items[0]).toHaveTextContent("Tomorrow");
    expect(items[1]).toHaveTextContent("In 5 days");
    expect(items[2]).toHaveTextContent("Done");
    expect(screen.getByText(/Each paper is on your timeline/)).toBeInTheDocument();
  });

  it("shows nothing for a sheet with no papers", () => {
    const { container } = render(<ExamList confirmed={false} exams={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
