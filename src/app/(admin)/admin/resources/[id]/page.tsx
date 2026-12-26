import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoField } from "@/components/admin/photo-field";
import { Card, CardBody, CardHeader } from "@/components/ui";
import { idSchema } from "@/lib/validation";
import { saveResourceAction } from "@/server/actions/admin/catalog";
import { removeResourcePhotoAction, uploadResourcePhotoAction } from "@/server/actions/admin/photos";
import { getResource } from "@/server/data/admin-catalog";
import { requireArea } from "@/server/session";
import { ResourceForm } from "../resource-form";

export const metadata: Metadata = { title: "Edit place or staff", robots: { index: false } };

export default async function EditResourcePage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea("resources");
  const { id } = await params;
  const resource = idSchema.safeParse(id).success ? await getResource(id) : null;
  if (!resource) notFound();
  return (
    <div className="max-w-3xl space-y-5">
      <Link href="/admin/resources" className="text-sm font-semibold text-ink-muted hover:text-ink">
        Places &amp; staff
      </Link>
      <h1 className="text-[2.125rem] md:text-[2.75rem]">{resource.name}</h1>
      <Card>
        <CardHeader
          title="Photo"
          description={resource.type === "STAFF" ? "A portrait or a shot of their work, shown when customers choose who to book." : "Shown on the website and when customers choose a place."}
        />
        <CardBody>
          <PhotoField
            url={resource.photos[0] ?? null}
            alt={resource.name}
            upload={uploadResourcePhotoAction.bind(null, resource.id)}
            remove={removeResourcePhotoAction.bind(null, resource.id)}
          />
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <ResourceForm action={saveResourceAction.bind(null, resource.id)} resource={resource} />
        </CardBody>
      </Card>
    </div>
  );
}
