import { describe, expect, it } from "vitest";
import {
  peopleSectionState,
  removeDialogChoice,
  sortOldestFirst,
} from "../../src/domain/people-view";

describe("sortOldestFirst", () => {
  it("F3.AC7 sorts people oldest first by position", () => {
    const people = [
      { id: "c", position: 3 },
      { id: "a", position: 1 },
      { id: "b", position: 2 },
    ];
    expect(sortOldestFirst(people).map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("F3.AC7 does not change the input array", () => {
    const people = [
      { id: "b", position: 2 },
      { id: "a", position: 1 },
    ];
    sortOldestFirst(people);
    expect(people.map((p) => p.id)).toEqual(["b", "a"]);
  });
});

describe("peopleSectionState", () => {
  it("F3.AC7 an empty list gives the empty state", () => {
    expect(peopleSectionState({ status: "loaded", people: [] })).toBe("empty");
  });

  it("F3.AC7 a non-empty list gives the loaded state", () => {
    expect(peopleSectionState({ status: "loaded", people: [{ id: "a" }] })).toBe("loaded");
  });

  it("F3.AC7 a list request in flight gives the loading state", () => {
    expect(peopleSectionState("loading")).toBe("loading");
  });

  it("F3.AC15 a failed list request gives the failed state", () => {
    expect(peopleSectionState("failed")).toBe("failed");
  });
});

describe("removeDialogChoice", () => {
  it("F3.AC8 cancel does not call remove", () => {
    expect(removeDialogChoice("cancel")).toEqual({ callRemove: false });
  });

  it("F3.AC9 confirm calls remove", () => {
    expect(removeDialogChoice("confirm")).toEqual({ callRemove: true });
  });
});
