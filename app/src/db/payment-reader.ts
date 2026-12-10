// Payment reader adapter (F5). Implements the read side of the PaymentReader port.
//
// Until F6 ships, this returns an empty list for a trip the owner has, so balances are built from
// expenses only. F6 replaces it with the real payment store. No payment is ever written here.
//
// Owner check: the trip is looked up through TripStore.findForOwner, which filters on owner_id. A
// missing trip and a trip owned by someone else both give null, so the caller sees the same result
// for both. This file builds no SQL.

import type { PaymentReader } from "../ports/payment-reader";
import type { TripStore } from "../ports/trip-store";

export function createPaymentReader(trips: TripStore): PaymentReader {
  return {
    async listByTrip(ownerId: string, tripId: string) {
      const trip = await trips.findForOwner(ownerId, tripId);
      if (trip === null) {
        return null;
      }
      // F6 replaces this with the real payment store. Until then the trip has no payments.
      return [];
    },
  };
}
