// GET /api/trips/[id]/people (F3.AC7, F3.AC13, F3.AC15) and POST /api/trips/[id]/people
// (F3.AC1 to F3.AC5, F3.AC13). Thin: parses the request, calls a people service and maps the result
// to a status code. The owner comes only from the session. The request body, the names and the
// people are never logged.

import type { PersonRecord } from "@/ports/person-store";
import { getPeopleDeps } from "@/lib/deps";
import { addPerson } from "@/services/add-person";
import { listPeople } from "@/services/list-people";

type RouteContext = { params: Promise<{ id: string }> };

const ROUTE_LIST = "GET /api/trips/[id]/people";
const ROUTE_ADD = "POST /api/trips/[id]/people";

function errorResponse(code: string, status: number, extra?: { field?: "name"; existingName?: string }): Response {
  const error: { code: string; field?: "name"; existingName?: string } = { code };
  if (extra?.field) error.field = extra.field;
  if (extra?.existingName !== undefined) error.existingName = extra.existingName;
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

function toPublicPerson(person: PersonRecord): { id: string; name: string; addedAt: string } {
  return { id: person.id, name: person.name, addedAt: person.addedAt.toISOString() };
}

export async function GET(_request: Request, { params }: RouteContext): Promise<Response> {
  const deps = getPeopleDeps();
  try {
    const { id } = await params;
    const result = await listPeople(deps, { tripId: id });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      return errorResponse("internal", 500);
    }
    return Response.json({ people: result.people.map(toPublicPerson) }, { status: 200 });
  } catch (error) {
    // The error name only: no name, no person data.
    deps.logger.error({ route: ROUTE_LIST, errorName: errorName(error) }, "people request failed");
    return errorResponse("internal", 500);
  }
}

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const body = await readJsonObject(request);
  if (body === null) {
    return errorResponse("invalid_body", 400);
  }

  const deps = getPeopleDeps();
  try {
    const { id } = await params;
    const result = await addPerson(deps, { tripId: id, name: body.name });
    if (!result.ok) {
      if (result.error === "not_logged_in") return errorResponse(result.error, 401);
      if (result.error === "not_found") return errorResponse(result.error, 404);
      if (result.error === "name_taken") {
        // existingName is the name as stored, so the message can show it (F3.R4, F3.AC5).
        return errorResponse(result.error, 409, { field: "name", existingName: result.existingName });
      }
      // blank_name or name_too_long
      return errorResponse(result.error, 400, { field: "name" });
    }
    return Response.json({ person: toPublicPerson(result.person) }, { status: 201 });
  } catch (error) {
    deps.logger.error({ route: ROUTE_ADD, errorName: errorName(error) }, "people request failed");
    return errorResponse("internal", 500);
  }
}
