// POST /api/trips/[id]/payments (F6.AC4, F6.AC6, F6.AC7, F6.AC12, F6.AC15). Thin: checks the session,
// parses the JSON body, calls the record-payment service and maps the result to a status code. The
// owner comes only from the session. The body, the names and the amount are never logged.

import { getPaymentDeps } from "@/lib/deps";
import { recordPayment } from "@/services/record-payment";
import { requireUser } from "@/services/require-user";
import type { PaymentRecord } from "@/ports/payment-reader";

type RouteContext = { params: Promise<{ id: string }> };

const ROUTE_POST = "POST /api/trips/[id]/payments";

function errorResponse(code: string, status: number): Response {
  return Response.json({ error: { code } }, { status });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

// The row goes out with ids, the amount in whole cents and the instant as UTC ISO text.
function toPublicPayment(payment: PaymentRecord) {
  return {
    id: payment.id,
    payerId: payment.payerId,
    payeeId: payment.payeeId,
    amountCents: payment.amountCents,
    createdAt: payment.createdAt.toISOString(),
  };
}

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getPaymentDeps();
  try {
    // The session is checked before the body is read, so a logged-out request gets 401 whatever
    // its body holds.
    const auth = await requireUser({ session: deps.session, now: deps.now });
    if (!auth.ok) return errorResponse("not_logged_in", 401);

    let parsed: unknown;
    try {
      parsed = await request.json();
    } catch {
      return errorResponse("invalid_body", 400);
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return errorResponse("invalid_body", 400);
    }
    const body = parsed as Record<string, unknown>;

    const { id } = await params;
    // The fields are passed on unchanged: the service checks their shape (F6.R6). The amount is not
    // converted here, so it never passes through a float.
    const result = await recordPayment(deps, {
      tripId: id,
      payerId: body.payerId,
      payeeId: body.payeeId,
      amountCents: body.amountCents,
    });
    if (!result.ok) {
      if (result.error === "internal") return errorResponse("internal", 500);
      return errorResponse(result.error, statusFor(result.error));
    }
    return Response.json({ payment: toPublicPayment(result.payment) }, { status: 201 });
  } catch (error) {
    deps.logger.error({ route: ROUTE_POST, errorName: errorName(error) }, "payment request failed");
    return errorResponse("internal", 500);
  }
}

function statusFor(code: "not_logged_in" | "invalid_payment" | "not_found" | "payment_changed"): number {
  switch (code) {
    case "not_logged_in":
      return 401;
    case "invalid_payment":
      return 400;
    case "not_found":
      return 404;
    case "payment_changed":
      return 409;
  }
}
