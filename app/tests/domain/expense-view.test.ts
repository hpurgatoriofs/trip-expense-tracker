import { describe, expect, it } from "vitest";
import {
  addFormDefaults,
  canAddExpense,
  deleteDialogChoice,
  expenseSectionState,
  sortNewestFirst,
  type ExpenseForView,
} from "../../src/domain/expense-view";

const expense = (id: string, createdAt: string, position: number) => ({
  id,
  createdAt,
  position,
});

describe("sortNewestFirst", () => {
  it("F4.AC15 sorts newest first", () => {
    const expenses = [
      expense("a", "2026-11-01T10:00:00.000Z", 1),
      expense("b", "2026-11-18T10:00:00.000Z", 2),
      expense("c", "2026-10-05T10:00:00.000Z", 3),
    ];
    expect(sortNewestFirst(expenses).map((e) => e.id)).toEqual(["b", "a", "c"]);
  });

  it("F4.AC15 on equal times the later save is listed first", () => {
    const same = "2026-11-18T10:00:00.000Z";
    const expenses = [expense("first", same, 1), expense("third", same, 3), expense("second", same, 2)];
    expect(sortNewestFirst(expenses).map((e) => e.id)).toEqual(["third", "second", "first"]);
  });

  it("F4.AC15 does not change the input array", () => {
    const expenses: ExpenseForView[] = [
      expense("a", "2026-11-01T10:00:00.000Z", 1),
      expense("b", "2026-11-18T10:00:00.000Z", 2),
    ];
    sortNewestFirst(expenses);
    expect(expenses.map((e) => e.position)).toEqual([1, 2]);
  });
});

describe("expenseSectionState", () => {
  it("F4.AC15 a loaded list gives the loaded state", () => {
    expect(
      expenseSectionState({
        status: "loaded",
        expenses: [expense("a", "2026-11-01T10:00:00.000Z", 1)],
        peopleCount: 2,
      }),
    ).toBe("loaded");
  });

  it("F4.AC15 a loading request gives the loading state", () => {
    expect(expenseSectionState("loading")).toBe("loading");
  });

  it("F4.AC27 a failed list request gives the failed state", () => {
    expect(expenseSectionState("failed")).toBe("failed");
  });

  it("F4.AC20 a trip with no people and no expenses gives the no-people empty state", () => {
    expect(expenseSectionState({ status: "loaded", expenses: [], peopleCount: 0 })).toBe(
      "empty_no_people",
    );
  });

  it("F4.AC20 a trip with people and no expenses gives the empty state", () => {
    expect(expenseSectionState({ status: "loaded", expenses: [], peopleCount: 2 })).toBe("empty");
  });
});

describe("canAddExpense", () => {
  it("F4.AC20 Add expense is not offered when the trip has no people", () => {
    expect(canAddExpense(0)).toBe(false);
  });

  it("F4.AC20 Add expense is offered when the trip has at least one person", () => {
    expect(canAddExpense(1)).toBe(true);
  });
});

describe("addFormDefaults", () => {
  it("F4.AC8 the form opens with no payer selected", () => {
    expect(addFormDefaults([{ id: "p1" }, { id: "p2" }]).payerId).toBeNull();
  });

  it("F4.AC9 the form opens with every person ticked", () => {
    expect(addFormDefaults([{ id: "p1" }, { id: "p2" }, { id: "p3" }]).participantIds).toEqual([
      "p1",
      "p2",
      "p3",
    ]);
  });
});

describe("deleteDialogChoice", () => {
  it("F4.AC16 cancel does not call delete", () => {
    expect(deleteDialogChoice("cancel")).toEqual({ callDelete: false });
  });

  it("F4.AC17 confirm calls delete", () => {
    expect(deleteDialogChoice("confirm")).toEqual({ callDelete: true });
  });
});
