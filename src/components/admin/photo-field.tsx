import { ActionButton } from "@/components/admin/action-button";
import { ActionForm } from "@/components/admin/action-form";
import { Icon } from "@/components/ui";
import { isPhotoUrl } from "@/lib/photos";
import type { FormState } from "@/server/actions/admin/form";
import { blobEnabled } from "@/server/blob";
import { isDemo } from "@/server/demo";

/**
 * Current photo + replace/remove, for the landing hero, a package or a place. The preview uses
 * the same crop the public site does, so the owner sees what customers will see.
 */
export function PhotoField({
  url,
  alt,
  upload,
  remove,
  aspect = "aspect-[4/3]",
  hint,
}: {
  url: string | null;
  alt: string;
  upload: (prev: FormState, formData: FormData) => Promise<FormState>;
  remove: () => Promise<FormState>;
  aspect?: string;
  hint?: string;
}) {
  const shown = isPhotoUrl(url) ? url : null;
  const locked = isDemo();
  return (
    <div className="grid gap-5 sm:grid-cols-[minmax(0,15rem)_1fr] sm:items-start">
      <div className={`${aspect} overflow-hidden rounded-card border border-line bg-surface-muted`}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- owner-uploaded photo of unknown size
          <img src={shown} alt={alt} className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-sm text-ink-muted">
            <Icon name="photo" className="size-7" />
            No photo yet
          </div>
        )}
      </div>
      <div className="space-y-4">
        {hint && <p className="text-sm text-ink-muted">{hint}</p>}
        {locked ? (
          <p className="text-sm text-ink-muted">Photo uploads are turned off in the demo.</p>
        ) : blobEnabled() ? (
          <ActionForm action={upload} submitLabel={shown ? "Replace photo" : "Upload photo"} submitVariant="secondary" resetOnSuccess>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Image file</span>
              <input
                type="file"
                name="photo"
                accept="image/png,image/jpeg,image/webp"
                required
                className="block w-full text-sm file:mr-3 file:h-10 file:rounded-control file:border file:border-line-strong file:bg-surface file:px-3 file:font-semibold"
              />
              <span className="block text-sm text-ink-muted">PNG, JPEG or WebP, up to 4 MB. Landscape photos crop best.</span>
            </label>
          </ActionForm>
        ) : (
          <p className="text-sm text-ink-muted">To upload photos, connect a Vercel Blob store to this project (Storage → Blob). It sets BLOB_READ_WRITE_TOKEN.</p>
        )}
        {url && !locked && <ActionButton action={remove} label="Remove photo" />}
      </div>
    </div>
  );
}
