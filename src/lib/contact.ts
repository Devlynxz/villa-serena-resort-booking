/** The owner's own map link, else a Google Maps search for the address. */
export function mapLink(address: string, mapUrl: string | null): string {
  return mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
