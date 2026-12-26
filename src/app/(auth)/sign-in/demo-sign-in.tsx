"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { type DemoState, demoSignInAction } from "@/server/actions/demo";

export function DemoSignIn() {
  const [ownerState, asOwner, ownerPending] = useActionState<DemoState>(demoSignInAction.bind(null, "ADMIN"), {});
  const [staffState, asStaff, staffPending] = useActionState<DemoState>(demoSignInAction.bind(null, "STAFF"), {});
  const error = ownerState.error ?? staffState.error;

  return (
    <div className="space-y-3 rounded-control bg-sun-soft p-4">
      <p>
        <b className="block">This is a demo</b>
        Look around without an account.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <form action={asOwner}>
          <Button type="submit" size="sm" className="w-full" loading={ownerPending} disabled={staffPending}>
            Try it as the owner
          </Button>
        </form>
        <form action={asStaff}>
          <Button type="submit" size="sm" variant="secondary" className="w-full" loading={staffPending} disabled={ownerPending}>
            Try it as staff
          </Button>
        </form>
      </div>
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
