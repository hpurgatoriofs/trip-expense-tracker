// DELETE /api/trips/[id]/people/[personId] (F3.AC9, F3.AC10, F3.AC11, F3.AC13, F3.AC16). Thin: calls
// the remove service and maps the result to a status code. There is no PATCH and no name-change
// route (F3.AC14). The owner comes only from the session. No name is logged.

import { getPeopleDeps } from "@/lib/deps";
import { removePerson } from "@/services/remove-person";

type RouteContext = { params: Promise<{ id: string; personId: string }> };

const ROUTE_DELETE = "DELETE /api/trips/[id]/people/[personId]";

function errorResponse(code: string, status: number): Response {
  return Response.json({ error: { code } }, { status });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

export async function DELETE(_request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getPeopleDeps();
  try {
    const { id, personId } = await params;
    const result = await removePerson(deps, { tripId: id, personId });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      // in_use: the person stays (F3.R9).
      return errorResponse(result.error, 409);
    }
    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    deps.logger.error({ route: ROUTE_DELETE, errorName: errorName(error) }, "people request failed");
    return errorResponse("internal", 500);
  }
}
