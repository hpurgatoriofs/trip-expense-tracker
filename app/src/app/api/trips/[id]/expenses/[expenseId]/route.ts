// DELETE /api/trips/[id]/expenses/[expenseId] (F4.AC17, F4.AC21). Thin: calls the delete service and
// maps the result to a status code. A second delete of the same expense gets 404 (F4 edge case).
// The owner comes only from the session. No description or amount is logged.

import { getExpenseDeps } from "@/lib/deps";
import { deleteExpense } from "@/services/delete-expense";

type RouteContext = { params: Promise<{ id: string; expenseId: string }> };

const ROUTE_DELETE = "DELETE /api/trips/[id]/expenses/[expenseId]";

function errorResponse(code: string, status: number): Response {
  return Response.json({ error: { code } }, { status });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

export async function DELETE(_request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getExpenseDeps();
  try {
    const { id, expenseId } = await params;
    const result = await deleteExpense(deps, { tripId: id, expenseId });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      return errorResponse("not_found", 404);
    }
    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    deps.logger.error({ route: ROUTE_DELETE, errorName: errorName(error) }, "expense request failed");
    return errorResponse("internal", 500);
  }
}
