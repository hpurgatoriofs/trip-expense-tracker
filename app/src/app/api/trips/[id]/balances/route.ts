// GET /api/trips/[id]/balances (F5.AC1, F5.AC7, F5.AC11). Thin: calls the get-balances service and
// maps the result to a status code. The owner comes only from the session. A trip owned by someone
// else and a missing trip get the same 404 response. No body, name or amount is logged.

import { getBalanceDeps } from "@/lib/deps";
import { getBalances } from "@/services/get-balances";

type RouteContext = { params: Promise<{ id: string }> };

const ROUTE_GET = "GET /api/trips/[id]/balances";

function errorResponse(code: string, status: number): Response {
  return Response.json({ error: { code } }, { status });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

export async function GET(_request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getBalanceDeps();
  try {
    const { id } = await params;
    const result = await getBalances(deps, { tripId: id });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      return errorResponse("internal", 500);
    }
    return Response.json({ balances: result.balances }, { status: 200 });
  } catch (error) {
    // The error name only: no balance, name or amount.
    deps.logger.error({ route: ROUTE_GET, errorName: errorName(error) }, "balances request failed");
    return errorResponse("internal", 500);
  }
}
