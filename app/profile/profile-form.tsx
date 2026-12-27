"use client";

import { useActionState } from "react";
import { saveProfile } from "@/app/actions";
import { Field, sendWithoutClearing, SubmitButton } from "@/components/form";
import { ProfileFields } from "@/components/profile-fields";
import type { Profile } from "@/lib/profile";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(saveProfile, {});
  const errors = state.errors ?? {};

  return (
    <form
      action={action}
      onSubmit={sendWithoutClearing(action)}
      noValidate
      className="space-y-9 pt-6"
    >
      <Field label="Name" name="name" errors={errors.name}>
        <input
          id="name"
          name="name"
          defaultValue={profile.name}
          autoComplete="name"
          className="box"
        />
      </Field>
      <ProfileFields profile={profile} errors={errors} />
      <div className="flex items-center gap-6">
        <SubmitButton pending={pending}>Save changes</SubmitButton>
        <p role="status">
          {state.saved && !pending && (
            <span className="inline-block -rotate-6 border-2 border-warning px-3 py-0.5 font-display text-lg font-bold text-warning">
              Saved
            </span>
          )}
        </p>
      </div>
    </form>
  );
}
