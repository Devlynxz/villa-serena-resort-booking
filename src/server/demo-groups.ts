import "server-only";
import { groupsToday } from "@/server/data/reports";
import { isDemo } from "@/server/demo";

/**
 * How busy the resort is, for the sign-in page, which anyone can open. Only a demo says so:
 * a real business shouldn't tell strangers whether anyone is there.
 */
export async function demoGroups(now: Date, timeZone: string): Promise<{ here: number; toArrive: number } | null> {
  return isDemo() ? groupsToday(now, timeZone) : null;
}
