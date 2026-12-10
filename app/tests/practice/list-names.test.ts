import { describe, expect, it } from "vitest";
import { listNames } from "../../src/practice/names";

describe("listNames", () => {
  it("F99.AC4 no names and one name", () => {
    expect(listNames([])).toBe("");
    expect(listNames(["Sam"])).toBe("Sam");
  });

  it("F99.AC5 two names are joined with and", () => {
    expect(listNames(["Sam", "Jo"])).toBe("Sam and Jo");
  });

  it("F99.AC6 three names use commas then and, and the input is unchanged", () => {
    const names = ["Sam", "Alex", "Jo"];
    const before = [...names];
    expect(listNames(names)).toBe("Sam, Alex and Jo");
    expect(names).toEqual(before);
  });
});
