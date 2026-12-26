// Values for the made-up guests in the sample bookings.

/** A group the package allows and the place can hold. */
export function sampleGuestCount(offering: { includedGuests: number; maxGuests: number }, capacity: number | undefined, extra: number): number {
  return Math.min(offering.maxGuests, capacity ?? Infinity, offering.includedGuests + extra);
}

/** Numbered from 1 in a block of zeros, so a sample number is plainly not somebody's phone. */
export function samplePhone(index: number): string {
  return `+63 900 000 ${String(index + 1).padStart(4, "0")}`;
}
