"use server";

import { revalidatePath } from "next/cache";
import type { AdminArea } from "@/lib/permissions";
import { idSchema } from "@/lib/validation";
import { UploadError, uploadPhoto } from "../../blob";
import { setOfferingPhoto, setResourcePhoto } from "../../data/admin-catalog";
import { setHeroImageUrl } from "../../data/settings";
import { DEMO_LOCKED, isDemo } from "../../demo";
import { type FormState, guard, isSession } from "./form";

// Photo uploads for the landing hero (owner only), packages and places. Each one re-checks
// the caller's area. Uploads are off in demo mode: a public demo shouldn't accept files.

async function replacePhoto(
  area: AdminArea,
  formData: FormData,
  save: (url: string | null) => Promise<void>,
): Promise<FormState> {
  const session = await guard(area);
  if (!isSession(session)) return session;
  if (isDemo()) return { error: DEMO_LOCKED };
  const file = formData.get("photo");
  if (!(file instanceof File)) return { error: "Choose an image file.", fieldErrors: { photo: "Choose an image file." } };
  try {
    await save(await uploadPhoto(file));
  } catch (error) {
    if (error instanceof UploadError) return { error: error.message, fieldErrors: { photo: error.message } };
    console.error("[photo upload]", error);
    return { error: "The upload failed. Please try again." };
  }
  // Photos show on the landing page, in the booking flow and across the admin.
  revalidatePath("/", "layout");
  return { ok: true, message: "Photo updated." };
}

async function clearPhoto(area: AdminArea, save: (url: string | null) => Promise<void>): Promise<FormState> {
  const session = await guard(area);
  if (!isSession(session)) return session;
  if (isDemo()) return { error: DEMO_LOCKED };
  await save(null);
  revalidatePath("/", "layout");
  return { ok: true };
}

function checkedId(id: string): string | null {
  return idSchema.safeParse(id).success ? id : null;
}

export async function uploadHeroPhotoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  return replacePhoto("settings", formData, setHeroImageUrl);
}

export async function removeHeroPhotoAction(): Promise<FormState> {
  return clearPhoto("settings", setHeroImageUrl);
}

export async function uploadResourcePhotoAction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const rid = checkedId(id);
  if (!rid) return { error: "That place or staff member no longer exists." };
  return replacePhoto("resources", formData, (url) => setResourcePhoto(rid, url));
}

export async function removeResourcePhotoAction(id: string): Promise<FormState> {
  const rid = checkedId(id);
  if (!rid) return { error: "That place or staff member no longer exists." };
  return clearPhoto("resources", (url) => setResourcePhoto(rid, url));
}

export async function uploadOfferingPhotoAction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const oid = checkedId(id);
  if (!oid) return { error: "That package or service no longer exists." };
  return replacePhoto("offerings", formData, (url) => setOfferingPhoto(oid, url));
}

export async function removeOfferingPhotoAction(id: string): Promise<FormState> {
  const oid = checkedId(id);
  if (!oid) return { error: "That package or service no longer exists." };
  return clearPhoto("offerings", (url) => setOfferingPhoto(oid, url));
}
