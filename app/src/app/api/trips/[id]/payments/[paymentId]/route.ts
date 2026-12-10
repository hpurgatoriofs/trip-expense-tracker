// DELETE /api/trips/[id]/payments/[paymentId] (F6.AC8, F6.AC12). Thin: calls the delete-payment service
// and maps the result to a status code. The owner comes only from the session. A payment on another
// user's trip and a payment already deleted in another tab both get the same 404. No body, name or
// amount is logged.

import { getPaymentDeps } from "@/lib/deps";
import { deletePayment } from "@/services/delete-payment";

type RouteContext = { params: Promise<{ id: string; paymentId: string }> };

const ROUTE_DELETE = "DELETE /api/trips/[id]/payments/[paymentId]";

function errorResponse(code: string, status: number): Response {
  return Response.json({ error: { code } }, { status });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

export async function DELETE(_request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getPaymentDeps();
  try {
    const { id, paymentId } = await params;
    const result = await deletePayment(deps, { tripId: id, paymentId });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      return errorResponse("internal", 500);
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    // The error name only: no ids beyond the route, no amount.
    deps.logger.error({ route: ROUTE_DELETE, errorName: errorName(error) }, "payment request failed");
    return errorResponse("internal", 500);
  }
}
