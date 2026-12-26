// How many people a place holds. A package has its own guest limit; the place it's booked
// at can be smaller. `null` capacity means the owner set no limit.

type Place = { id: string; capacity: number | null };

export function fitsGuests(capacity: number | null, guests: number): boolean {
  return capacity === null || guests <= capacity;
}

/** The largest group a package can really take: its own limit, or its biggest place if smaller. */
export function groupLimit(maxGuests: number, capacities: readonly (number | null)[]): number {
  if (capacities.length === 0 || capacities.includes(null)) return maxGuests;
  return Math.min(maxGuests, Math.max(...(capacities as number[])));
}

/** The place to preselect for a group: the requested one if it fits, the only one there is, else "any". */
export function pickResource(resources: readonly Place[], requested: string | undefined, guests: number): string {
  if (resources.length === 1) return resources[0]!.id;
  const wanted = resources.find((r) => r.id === requested);
  return wanted && fitsGuests(wanted.capacity, guests) ? wanted.id : "any";
}
