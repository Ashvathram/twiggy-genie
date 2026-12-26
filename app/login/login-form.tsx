"use client";

import { useActionState } from "react";
import { logIn } from "@/app/actions";
import {
  Field,
  FieldError,
  sendWithoutClearing,
  SubmitButton,
} from "@/components/form";

export function LoginForm() {
  const [state, action, pending] = useActionState(logIn, {});

  return (
    <form
      action={action}
      onSubmit={sendWithoutClearing(action)}
      className="space-y-6 pt-6"
    >
      <Field label="Email" name="email">
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="ruled"
        />
      </Field>
      <Field label="Password" name="password">
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="ruled"
        />
      </Field>
      <FieldError errors={state.message ? [state.message] : []} />
      <SubmitButton pending={pending}>Log in</SubmitButton>
    </form>
  );
}
