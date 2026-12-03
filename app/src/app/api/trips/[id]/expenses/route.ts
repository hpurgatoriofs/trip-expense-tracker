// GET /api/trips/[id]/expenses (F4.AC15, F4.AC21, F4.AC27) and POST /api/trips/[id]/expenses
// (F4.AC1 to F4.AC11, F4.AC18, F4.AC21, F4.AC24). Thin: parses the request, calls an expense service
// and maps the result to a status code. The owner comes only from the session. The request body, the
// description and the amount are never logged.

import type { ExpenseRecord } from "@/ports/expense-store";
import { getExpenseDeps } from "@/lib/deps";
import { addExpense } from "@/services/add-expense";
import { listExpenses } from "@/services/list-expenses";

type RouteContext = { params: Promise<{ id: string }> };

const ROUTE_LIST = "GET /api/trips/[id]/expenses";
const ROUTE_ADD = "POST /api/trips/[id]/expenses";

type ErrorField = "description" | "amount" | "payerId" | "participantIds";

function errorResponse(code: string, status: number, field?: ErrorField): Response {
  const error: { code: string; field?: ErrorField } = { code };
  if (field) error.field = field;
  return Response.json({ error }, { status });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

// Returns the JSON object body, or null when the body is not a JSON object.
async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  return parsed as Record<string, unknown>;
}

// The field each validation code sits next to (F4 API table). person_not_on_trip has no field.
function fieldForCode(code: string): ErrorField | undefined {
  switch (code) {
    case "blank_description":
    case "description_too_long":
      return "description";
    case "invalid_amount":
    case "amount_comma":
    case "too_many_decimals":
    case "amount_too_large":
      return "amount";
    case "payer_required":
      return "payerId";
    case "participants_required":
      return "participantIds";
    default:
      return undefined;
  }
}

export async function GET(_request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getExpenseDeps();
  try {
    const { id } = await params;
    const result = await listExpenses(deps, { tripId: id });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      return errorResponse("internal", 500);
    }
    return Response.json({ expenses: result.expenses }, { status: 200 });
  } catch (error) {
    // The error name only: no description, no amount.
    deps.logger.error({ route: ROUTE_LIST, errorName: errorName(error) }, "expense request failed");
    return errorResponse("internal", 500);
  }
}

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const body = await readJsonObject(request);
  if (body === null) {
    return errorResponse("invalid_body", 400);
  }

  const deps = getExpenseDeps();
  try {
    const { id } = await params;
    // The amount is passed on as sent (a string, or a JSON number that the service refuses), so it
    // never passes through a float here.
    const result = await addExpense(deps, {
      tripId: id,
      description: body.description,
      amount: body.amount,
      payerId: body.payerId,
      participantIds: body.participantIds,
    });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      if (result.error === "internal") return errorResponse("internal", 500);
      return errorResponse(result.error, 400, fieldForCode(result.error));
    }
    return Response.json(
      { expense: toPublicExpense(result.expense, result.payerName) },
      { status: 201 },
    );
  } catch (error) {
    deps.logger.error({ route: ROUTE_ADD, errorName: errorName(error) }, "expense request failed");
    return errorResponse("internal", 500);
  }
}

// Shares are not returned (F4.R8). The object carries the fields the add response needs, with the
// payer's name from the service so the route does no people lookup.
function toPublicExpense(
  expense: ExpenseRecord,
  payerName: string,
): {
  id: string;
  description: string;
  amountCents: number;
  payerId: string;
  payerName: string;
  addedAt: string;
} {
  return {
    id: expense.id,
    description: expense.description,
    amountCents: expense.amountCents,
    payerId: expense.payerId,
    payerName,
    addedAt: expense.createdAt.toISOString(),
  };
}
