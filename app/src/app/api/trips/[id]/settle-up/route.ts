// GET /api/trips/[id]/settle-up (F6.AC1, F6.AC3, F6.AC5, F6.AC10 to F6.AC13). Thin: calls the
// get-settle-up service and maps the result to a status code. The owner comes only from the session.
// A trip owned by someone else and a missing trip get the same 404 response. No body, name or amount
// is logged.

import { getBalanceDeps } from "@/lib/deps";
import { getSettleUp, type SettleUpPayment } from "@/services/get-settle-up";

type RouteContext = { params: Promise<{ id: string }> };

const ROUTE_GET = "GET /api/trips/[id]/settle-up";

function errorResponse(code: string, status: number): Response {
  return Response.json({ error: { code } }, { status });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

// The createdAt instant goes out as UTC ISO text (project conventions: times stored in UTC).
function toPublicPayment(payment: SettleUpPayment) {
  return {
    id: payment.id,
    payerId: payment.payerId,
    payerName: payment.payerName,
    payeeId: payment.payeeId,
    payeeName: payment.payeeName,
    amountCents: payment.amountCents,
    createdAt: payment.createdAt.toISOString(),
  };
}

export async function GET(_request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getBalanceDeps();
  try {
    const { id } = await params;
    const result = await getSettleUp(deps, { tripId: id });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      return errorResponse("internal", 500);
    }
    return Response.json(
      {
        suggestions: result.suggestions,
        payments: result.payments.map(toPublicPayment),
      },
      { status: 200 },
    );
  } catch (error) {
    // The error name only: no balance, name or amount.
    deps.logger.error({ route: ROUTE_GET, errorName: errorName(error) }, "settle-up request failed");
    return errorResponse("internal", 500);
  }
}
