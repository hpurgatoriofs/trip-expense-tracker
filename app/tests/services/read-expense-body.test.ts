import { describe, expect, it } from "vitest";
import { readExpenseBody } from "../../src/services/read-expense-body";
import { FakeSessionStore } from "../fakes/fake-session-store";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

function postWith(body: string): Request {
  return new Request("http://localhost/api/trips/trip-a/expenses", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("readExpenseBody", () => {
  it("F4.AC21 a logged-out request with a non-JSON body is refused as not_logged_in", async () => {
    const session = new FakeSessionStore();

    const result = await readExpenseBody({ session, now: () => FIXED_NOW }, postWith("not json {"));

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
  });

  it("F4.AC21 a logged-out request with a non-object JSON body is refused as not_logged_in", async () => {
    const session = new FakeSessionStore();

    for (const body of ["[1, 2]", "null", "\"text\"", "42"]) {
      const result = await readExpenseBody(
        { session, now: () => FIXED_NOW },
        postWith(body),
      );
      expect(result).toEqual({ ok: false, error: "not_logged_in" });
    }
  });

  it("F4.AC21 a logged-out request with a valid body is refused as not_logged_in", async () => {
    const session = new FakeSessionStore();

    const result = await readExpenseBody(
      { session, now: () => FIXED_NOW },
      postWith("{\"description\":\"Lunch\"}"),
    );

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
  });

  it("F4.AC21 a logged-in request with a non-JSON body is refused as invalid_body", async () => {
    const session = new FakeSessionStore();
    await session.start("user-1", LOGGED_IN_AT);

    const result = await readExpenseBody({ session, now: () => FIXED_NOW }, postWith("not json {"));

    expect(result).toEqual({ ok: false, error: "invalid_body" });
  });

  it("F4.AC21 a logged-in request with a JSON array body is refused as invalid_body", async () => {
    const session = new FakeSessionStore();
    await session.start("user-1", LOGGED_IN_AT);

    const result = await readExpenseBody({ session, now: () => FIXED_NOW }, postWith("[1, 2]"));

    expect(result).toEqual({ ok: false, error: "invalid_body" });
  });

  it("F4.AC21 a logged-in request with a JSON object body returns the object", async () => {
    const session = new FakeSessionStore();
    await session.start("user-1", LOGGED_IN_AT);

    const result = await readExpenseBody(
      { session, now: () => FIXED_NOW },
      postWith("{\"description\":\"Lunch\"}"),
    );

    expect(result).toEqual({ ok: true, body: { description: "Lunch" } });
  });
});
