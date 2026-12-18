import { describe, expect, it } from "vitest";
import { DONE_SHOWN, groupTasks, whenText, type TaskRow } from "./timeline";

const today = new Date("2026-12-14T10:00:00+05:00");

let next = 0;
const task = (overrides: Partial<TaskRow> = {}): TaskRow => ({
  id: `task-${++next}`,
  title: "Pay the bill",
  due_on: null,
  amount: null,
  done_at: null,
  source: "document",
  document_id: null,
  created_at: `2026-12-01T00:00:${String(next % 60).padStart(2, "0")}Z`,
  ...overrides,
});

describe("groupTasks", () => {
  it("leaves out a paper once its day has passed, but not one today", () => {
    const groups = groupTasks(
      [
        task({ title: "sat", source: "exam", due_on: "2026-12-12" }),
        task({ title: "now", source: "exam", due_on: "2026-12-14" }),
        task({
          title: "ticked",
          source: "exam",
          due_on: "2026-12-10",
          done_at: "2026-12-10T12:00:00Z",
        }),
      ],
      today,
    );
    expect(groups.map((g) => [g.key, g.tasks.map((t) => t.title)])).toEqual([
      ["today", ["now"]],
      ["done", ["ticked"]],
    ]);
  });

  it("puts each task where it belongs, in order, leaving out empty groups", () => {
    const groups = groupTasks(
      [
        task({ title: "later", due_on: "2027-01-10" }),
        task({ title: "late", due_on: "2026-12-10" }),
        task({ title: "today", due_on: "2026-12-14" }),
        task({ title: "week", due_on: "2026-12-21" }),
        task({ title: "undated" }),
        task({ title: "done", due_on: "2026-12-12", done_at: "2026-12-11T10:00:00Z" }),
      ],
      today,
    );
    expect(groups.map((g) => [g.key, g.tasks.map((t) => t.title)])).toEqual([
      ["late", ["late"]],
      ["today", ["today"]],
      ["week", ["week"]],
      ["later", ["later"]],
      ["undated", ["undated"]],
      ["done", ["done"]],
    ]);
  });

  it("sorts by date, the soonest first", () => {
    const [group] = groupTasks(
      [
        task({ title: "b", due_on: "2026-12-20" }),
        task({ title: "a", due_on: "2026-12-16" }),
      ],
      today,
    );
    expect(group!.tasks.map((t) => t.title)).toEqual(["a", "b"]);
  });

  it("shows only the most recently done tasks", () => {
    const done = Array.from({ length: DONE_SHOWN + 3 }, (_, i) =>
      task({
        title: `done ${i}`,
        done_at: `2026-12-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
      }),
    );
    const [group] = groupTasks(done, today);
    expect(group!.tasks).toHaveLength(DONE_SHOWN);
    expect(group!.total).toBe(DONE_SHOWN + 3);
    expect(group!.tasks[0]!.title).toBe(`done ${DONE_SHOWN + 2}`);
  });

  it("returns nothing for no tasks", () => {
    expect(groupTasks([], today)).toEqual([]);
  });
});

describe("whenText", () => {
  it("says how far off a date is, in plain words", () => {
    expect(whenText("2026-12-14", today)).toBe("Today");
    expect(whenText("2026-12-15", today)).toBe("Tomorrow");
    expect(whenText("2026-12-24", today)).toBe("In 10 days");
    expect(whenText("2026-12-13", today)).toBe("1 day late");
    expect(whenText("2026-12-11", today)).toBe("3 days late");
    expect(whenText("2026-02-30", today)).toBeNull();
  });
});
