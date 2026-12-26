"use client";

import { useActionState } from "react";
import { signUp } from "@/app/actions";
import { Field, sendWithoutClearing, SubmitButton } from "@/components/form";
import { ProfileFields } from "@/components/profile-fields";

export function SignupForm() {
  const [state, action, pending] = useActionState(signUp, {});
  const errors = state.errors ?? {};

  return (
    <form
      action={action}
      onSubmit={sendWithoutClearing(action)}
      noValidate
      className="space-y-9 pt-6"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Name" name="name" errors={errors.name}>
            <input id="name" name="name" autoComplete="name" className="ruled" />
          </Field>
        </div>
        <Field label="Email" name="email" errors={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            className="ruled"
          />
        </Field>
        <Field
          label="Password, 8 characters or more"
          name="password"
          errors={errors.password}
        >
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            className="ruled"
          />
        </Field>
      </div>
      <ProfileFields errors={errors} />
      <SubmitButton pending={pending}>Create account</SubmitButton>
    </form>
  );
}
