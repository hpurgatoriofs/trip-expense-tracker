// Reads the JSON object body of an expense POST (F4.AC21). The session is checked first, so a
// logged-out request gets not_logged_in whatever its body holds, and the body is parsed only for a
// logged-in user. Pure orchestration: the session and clock arrive as arguments.

import { requireUser, type RequireUserDeps } from "./require-user";

export type ReadExpenseBodyResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; error: "not_logged_in" | "invalid_body" };

export async function readExpenseBody(
  deps: RequireUserDeps,
  request: Request,
): Promise<ReadExpenseBodyResult> {
  const auth = await requireUser(deps);
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return { ok: false, error: "invalid_body" };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: "invalid_body" };
  }
  return { ok: true, body: parsed as Record<string, unknown> };
}
