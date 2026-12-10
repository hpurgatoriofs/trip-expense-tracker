import { and, asc, desc, eq, inArray, max } from "drizzle-orm";
import type { BalanceInput } from "../domain/balances";
import type { PaymentRecord } from "../ports/payment-reader";
import type {
  DeletePaymentResult,
  NewPayment,
  PaymentStore,
  RecordPaymentResult,
} from "../ports/payment-store";
import type { Db } from "./client";
import { expenseParticipants, expenses, payments, people, trips } from "./schema";

// Drizzle store for the payments table (F6). Every query uses Drizzle's parameterised builders;
// no SQL is built from strings. Every method first checks that the trip belongs to the owner
// through the trips table, so a store never returns or changes another owner's payments.
// recordIfCurrent reads the state and inserts in one immediate transaction, so no other write
// can land between the check and the insert. deleteForOwner runs in one transaction too.
// Errors are rethrown, not swallowed.
export function createPaymentStore(db: Db): PaymentStore {
  // True when the trip exists and belongs to the owner. Runs on the handle or inside a transaction.
  function ownsTrip(executor: Db, ownerId: string, tripId: string): boolean {
    const rows = executor
      .select({ id: trips.id })
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.ownerId, ownerId)))
      .limit(1)
      .all();
    return rows.length > 0;
  }

  function toRecord(row: typeof payments.$inferSelect): PaymentRecord {
    return {
      id: row.id,
      tripId: row.tripId,
      payerId: row.payerId,
      payeeId: row.payeeId,
      amountCents: row.amountCents,
      createdAt: new Date(row.createdAt),
    };
  }

  return {
    async listByTrip(ownerId: string, tripId: string): Promise<PaymentRecord[] | null> {
      if (!ownsTrip(db, ownerId, tripId)) return null;

      const rows = db
        .select()
        .from(payments)
        .where(eq(payments.tripId, tripId))
        .orderBy(desc(payments.position))
        .all();
      return rows.map(toRecord);
    },

    async recordIfCurrent(
      ownerId: string,
      tripId: string,
      payment: NewPayment,
      isCurrent: (state: BalanceInput) => boolean,
    ): Promise<RecordPaymentResult> {
      // The callback is synchronous: no await may appear inside an immediate transaction.
      return db.transaction(
        (tx): RecordPaymentResult => {
          if (!ownsTrip(tx, ownerId, tripId)) {
            return { ok: false, reason: "not_found" };
          }

          const personRows = tx
            .select({ id: people.id })
            .from(people)
            .where(eq(people.tripId, tripId))
            .orderBy(asc(people.position))
            .all();

          const expenseRows = tx
            .select()
            .from(expenses)
            .where(eq(expenses.tripId, tripId))
            .orderBy(asc(expenses.position))
            .all();

          const participantRows =
            expenseRows.length === 0
              ? []
              : tx
                  .select()
                  .from(expenseParticipants)
                  .where(
                    inArray(
                      expenseParticipants.expenseId,
                      expenseRows.map((row) => row.id),
                    ),
                  )
                  .all();

          const paymentRows = tx
            .select()
            .from(payments)
            .where(eq(payments.tripId, tripId))
            .orderBy(asc(payments.position))
            .all();

          const participantsByExpense = new Map<
            string,
            { personId: string; shareCents: number }[]
          >();
          for (const p of participantRows) {
            const list = participantsByExpense.get(p.expenseId) ?? [];
            list.push({ personId: p.personId, shareCents: p.shareCents });
            participantsByExpense.set(p.expenseId, list);
          }

          const state: BalanceInput = {
            people: personRows.map((row) => ({ id: row.id })),
            expenses: expenseRows.map((row) => ({
              amountCents: row.amountCents,
              payerId: row.payerId,
              participants: participantsByExpense.get(row.id) ?? [],
            })),
            payments: paymentRows.map((row) => ({
              payerId: row.payerId,
              payeeId: row.payeeId,
              amountCents: row.amountCents,
            })),
          };

          if (!isCurrent(state)) {
            return { ok: false, reason: "payment_changed" };
          }

          const maxRow = tx
            .select({ value: max(payments.position) })
            .from(payments)
            .where(eq(payments.tripId, tripId))
            .all()[0];
          const position = (maxRow?.value ?? 0) + 1;

          tx.insert(payments)
            .values({
              id: payment.id,
              tripId,
              payerId: payment.payerId,
              payeeId: payment.payeeId,
              position,
              amountCents: payment.amountCents,
              createdAt: payment.createdAt.toISOString(),
            })
            .run();

          return {
            ok: true,
            payment: {
              id: payment.id,
              tripId,
              payerId: payment.payerId,
              payeeId: payment.payeeId,
              amountCents: payment.amountCents,
              createdAt: payment.createdAt,
            },
          };
        },
        { behavior: "immediate" },
      );
    },

    async deleteForOwner(
      ownerId: string,
      tripId: string,
      paymentId: string,
    ): Promise<DeletePaymentResult> {
      return db.transaction((tx): DeletePaymentResult => {
        if (!ownsTrip(tx, ownerId, tripId)) {
          return { ok: false, reason: "not_found" };
        }

        const result = tx
          .delete(payments)
          .where(and(eq(payments.id, paymentId), eq(payments.tripId, tripId)))
          .run();
        if (result.changes === 0) {
          return { ok: false, reason: "not_found" };
        }
        return { ok: true };
      });
    },
  };
}
