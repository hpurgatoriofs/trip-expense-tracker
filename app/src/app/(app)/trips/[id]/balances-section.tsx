"use client";

// Balances section on the trip page (F5.AC1, F5.AC5, F5.AC6, F5.AC7, F5.AC8, F5.AC9, F5.AC10, F5.AC11).
// Fetches GET /api/trips/<id>/balances and shows the state chosen by balanceSectionState(). Each row is
// one text unit from balanceRow(). The section has no controls. It refetches whenever the version prop
// changes, so the trip page bumps it after each expense or person change. A response for an older
// request is ignored. A 401 sends the user to the login page with the trip as the return target (F1.R9).

import { useEffect, useRef, useState } from "react";
import {
  BALANCES_EMPTY_MESSAGE,
  BALANCES_FAILED_MESSAGE,
  BALANCES_HEADING,
  BALANCES_LOADING_MESSAGE,
} from "@/domain/balance-messages";
import {
  balanceRow,
  balanceSectionState,
  type BalanceForView,
  type BalanceSectionRequest,
} from "@/domain/balance-view";

export type BalanceListRow = BalanceForView & { id: string };

type ListState = BalanceSectionRequest<BalanceListRow>;

function isBalanceListRow(value: unknown): value is BalanceListRow {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<keyof BalanceListRow, unknown>>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.balanceCents === "number" &&
    Number.isInteger(candidate.balanceCents)
  );
}

function redirectToLogin(tripId: string): void {
  window.location.assign(`/login?next=/trips/${encodeURIComponent(tripId)}`);
}

async function fetchBalances(tripId: string): Promise<ListState | "login"> {
  let response: Response;
  try {
    response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/balances`, { cache: "no-store" });
  } catch {
    return "failed";
  }
  if (response.status === 401) {
    return "login";
  }
  if (!response.ok) {
    return "failed";
  }
  try {
    const body = (await response.json()) as { balances?: unknown };
    if (!Array.isArray(body.balances) || !body.balances.every(isBalanceListRow)) {
      return "failed";
    }
    return { status: "loaded", balances: body.balances };
  } catch {
    return "failed";
  }
}

export function BalancesSection({ tripId, version }: { tripId: string; version: number }) {
  const [request, setRequest] = useState<ListState>("loading");
  // Counts requests so that only the latest response is shown.
  const latestRef = useRef(0);

  useEffect(() => {
    const requestId = ++latestRef.current;
    setRequest("loading");
    void (async () => {
      const outcome = await fetchBalances(tripId);
      if (requestId !== latestRef.current) {
        return;
      }
      if (outcome === "login") {
        redirectToLogin(tripId);
        return;
      }
      setRequest(outcome);
    })();
  }, [tripId, version]);

  const state = balanceSectionState(request);

  return (
    <section aria-labelledby="balances-heading">
      <h2 id="balances-heading">{BALANCES_HEADING}</h2>

      {state === "loading" ? <p role="status">{BALANCES_LOADING_MESSAGE}</p> : null}

      {state === "failed" ? <p role="alert">{BALANCES_FAILED_MESSAGE}</p> : null}

      {state === "empty" ? <p>{BALANCES_EMPTY_MESSAGE}</p> : null}

      {state === "loaded" && typeof request === "object" ? (
        <ul>
          {request.balances.map((balance) => (
            <li key={balance.id}>{balanceRow(balance).text}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
